# Suricata implementation report

## Architecture and inspected topology

Inspection on 10 December 2026 found Linux Docker Engine 29.10.1 and Compose 5.8.1. Git was clean before implementation. The demo and CybrAID containers were stopped. Contrary to the initial shared-network description, Docker inspection showed two separate bridges:

| Environment | Docker network | Subnet | Host bridge |
|---|---|---|---|
| This demo | `student-task-manager_default` | `172.19.0.0/16` | `br-4197d4b39ea6` |
| Separate CybrAID project | `cybraid_cybraid` | `172.20.0.0/16` | `br-3b0d70c4ca6a` |

The networks and existing service configurations were preserved. No CybrAID services were started, recreated, edited or duplicated. Only this demo's existing MongoDB, backend and frontend were started for testing, alongside the new sensor. Existing monitoring services were left stopped.

```text
Browser / test client -> localhost:5173 -> frontend Nginx
                                              |
                                Docker bridge / backend veth
                                              |
                                   backend eth0 :5001 <-> MongoDB :27017
                                              |
                               passive AF_PACKET packet socket
                               Suricata shares backend net namespace
                                              |
                  cybraid_suricata_eve:/var/log/suricata/eve.json
                                              |
                     separate CybrAID reader mounts volume read-only
```

The actual capture interface is **`eth0` inside the backend network namespace**, selected by `network_mode: service:backend` and `--af-packet=eth0`. During testing backend and sensor both reported network namespace `net:[4026533512]`. Backend `eth0` had ifindex 2, host peer ifindex 36 (`veth5f176a8`) on the demo bridge. Frontend was `172.19.0.4`, backend `172.19.0.3`, MongoDB `172.19.0.2`. These addresses and IDs are observations, not configuration dependencies.

An ordinary sensor attached to the same bridge cannot see arbitrary switched unicast traffic. This sensor instead opens its packet socket on the monitored endpoint's own interface, receiving backend ingress and egress, including frontend/backend and backend/database traffic. The backend's local loopback health check is outside `eth0` capture.

| Capture option evaluated | Decision |
|---|---|
| Host bridge or host veth capture with AF_PACKET | Can provide broader coverage with suitable bridge promiscuity or per-port capture, but requires host network access and interface discovery/lifecycle handling. Not selected. |
| Backend namespace with AF_PACKET | Selected: narrow access, no host network, IPAM changes, routing changes or promiscuous mode; verified against actual component traffic. |
| Dedicated monitoring gateway | Requires rerouting application traffic and introduces a forwarding dependency. Not needed for backend coverage. |
| Host traffic mirroring (`tc`/SPAN) | Supports broader passive coverage, but adds host rules, administration privileges and interface lifecycle maintenance. Not needed here. |

## Configuration and privilege model

- Image: `jasonish/suricata:8.0.8`, pinned additionally to digest `sha256:d5a3a1785299ab40918d465e54fedf8e3afeeedba76bb64b0cc74dbc20bda2c3`. The installed binary reported `8.0.8 RELEASE`.
- `suricata.yaml`: passive IDS, one AF_PACKET worker, mmap/TPACKET_V3, promiscuity disabled, no inline forwarding/blocking. `HOME_NET: any` avoids assuming a Docker subnet; the namespace defines the boundary. HTTP rule port is the existing backend port 5001.
- Only EVE `alert` and `stats` events are enabled. Ten-second statistics support visibility/drop checks. Packet/payload dumping and general HTTP/flow logging are disabled. HTTP metadata accompanies matching alerts.
- Runtime capabilities: drop **ALL**, add only **NET_RAW**. Verified effective capability mask `0x2000`. UID/GID `0:0` avoids privilege-switching capabilities; root filesystem is read-only, with temporary `/run` and `/tmp`. `no-new-privileges` is enabled. No privileged mode, host networking or Docker socket mount.
- `start.sh` sets umask `022`, validates the interface, and directly executes Suricata, bypassing the image's privilege-changing initialization helper.
- `prepare.sh` idempotently creates the external volume and initializes ownership without removing/truncating data. Its short-lived container has no network and only `CHOWN`/`FOWNER`; these capabilities are absent from the sensor. `nocopy` prevents image-owned log files from populating the shared volume.
- Repository-owned classification, reference and threshold files avoid relying on unreadable image-owned configuration after dropping `DAC_OVERRIDE`.

Local rules:

| SID | Trigger | Meaning |
|---|---|---|
| `1000001` | Established HTTP request to port 5001 whose normalized URI contains `CYBRAID-IDS-TEST` | Deterministic controlled test, severity 3; marker alone is not evidence of an attack. |
| `1000002` | 12 SYN packets from a source within 10 seconds | Possible scan/burst, severity 3; threshold suppresses repeated alerts within the window. Counts packets/retries, not distinct ports. |

## EVE and the shared-volume contract

| Item | Contract |
|---|---|
| Docker volume name | **`cybraid_suricata_eve`**, external in this Compose project |
| Producer mount | `/var/log/suricata` (read/write) |
| Producer file | **`/var/log/suricata/eve.json`** |
| Format | UTF-8 newline-delimited JSON, one EVE object per completed line |
| Directory | UID/GID `0:0`, mode `0755` |
| File | UID/GID `0:0`, mode `0644`; verified readable by UID/GID `65534:65534` |
| Persistence | EVE appends across restarts; external volume survives Compose teardown, including `down -v` |

Alerts include `timestamp` (with timezone offset), `event_type: alert`, `flow_id`, `in_iface`, source/destination addresses and ports, protocol, and `alert` fields (`signature_id`, `signature`, `rev`, `category`, `severity`, `action`). HTTP alerts additionally contain method, URL and available response metadata. Action `allowed` means this passive IDS did not block the traffic. Scan alerts need not contain HTTP metadata. Statistics have `event_type: stats`; consumers should filter for `alert` and tolerate additional fields.

The following is an **integration example for the existing reader service in the separate project**, not a service added here:

```yaml
services:
  YOUR_EXISTING_READER_SERVICE:
    volumes:
      - type: volume
        source: cybraid_suricata_eve
        target: /var/log/suricata
        read_only: true
        volume:
          nocopy: true

volumes:
  cybraid_suricata_eve:
    external: true
    name: cybraid_suricata_eve
```

Read `/var/log/suricata/eve.json` there. Both projects must use the same Docker daemon; network membership is irrelevant to volume sharing. A reader can run without root. Keep a durable file offset, wait for complete newline-terminated records, and handle restart/rotation without reprocessing every historical alert. No consumer implementation or incident-management changes are included here. Runtime EVE/PCAP files are not stored in Git.

## Start, stop and inspect

Run from this repository root with Docker access and Python 3. First startup (also safe when the volume already exists):

```bash
sh suricata/prepare.sh
docker compose config --quiet
# Existing local demo images were used during this implementation:
docker compose up -d --no-build backend frontend suricata
# For a fresh checkout requiring application builds, use instead:
# docker compose up -d --build backend frontend suricata
docker compose ps
docker compose logs --tail=30 suricata
```

Validate config/rules once the backend is running:

```bash
docker compose run --rm --no-deps --entrypoint suricata suricata \
  -T -c /etc/suricata/suricata.yaml -l /tmp
```

Sensor operations and EVE inspection:

```bash
docker compose stop suricata
docker compose up -d --no-deps suricata
docker compose restart suricata
docker volume inspect cybraid_suricata_eve
docker compose exec -T suricata ls -ln /var/log/suricata/eve.json
docker compose exec -T suricata tail -n 5 /var/log/suricata/eve.json
docker compose exec -T backend readlink /proc/self/ns/net
docker compose exec -T suricata readlink /proc/self/ns/net
```

After editing YAML or rules, restart Suricata. After **recreating the backend**, recreate the sensor to attach to its current network namespace:

```bash
docker compose up -d --no-deps --force-recreate suricata
```

Do not use `docker volume rm cybraid_suricata_eve` or prune this volume. Normal sensor stop/restart/recreation preserves it. To repair permissions on a pre-existing volume, stop Suricata, rerun `sh suricata/prepare.sh`, and start it again.

## Reproduce detection and inspect results

```bash
python3 suricata/test_live.py
```

The verifier waits for sensor health, sends a marker-free control request and a uniquely marked request **from the running frontend to the running backend**, checks the healthy application responses, then asserts a fresh SID `1000001` with matching IPs/interface/URI. It reads EVE using a separate container as UID 65534, with no network/capabilities and a read-only volume. After an 11-second threshold reset, it shares the frontend namespace with a temporary unprivileged test process and makes 20 TCP connect probes to backend ports `52000–52019`. It requires a fresh SID `1000002` matching those endpoints/ports. It exits nonzero on failure and prints the observed JSON evidence. The scanner uses the same pinned image's Python; no extra application service is created.

A manual request through the published frontend also works:

```bash
curl --fail --max-time 5 \
  'http://127.0.0.1:5173/api/health?ids=CYBRAID-IDS-TEST-MANUAL'
docker compose exec -T suricata sh -c \
  'tail -n 30 /var/log/suricata/eve.json | grep CYBRAID-IDS-TEST-MANUAL'
```

Allow a few seconds for the HTTP transaction alert to appear. Application success alone is not IDS verification: confirm the fresh marker in EVE.

## Actual results and limitations

Live validation completed on **10 December 2026**, including HTTP detection at approximately **22:05 Asia/Colombo** (16:35 UTC):

| Check | Observed result |
|---|---|
| Compose and Suricata `-T` | Passed; 2 rules loaded, 0 failed/skipped |
| Frontend -> backend HTTP | Application returned `{"status":"ok","db":"up"}`; fresh marker alert SID `1000001` on `eth0`, `172.19.0.4` -> `172.19.0.3:5001`, HTTP 200 |
| Marker-free control | Healthy application response; no marker-rule alert |
| Controlled TCP scan | All 20 high ports returned connection refused; SID `1000002` at port 52011, matching the 12th SYN |
| Published frontend proxy path | HTTP 200 and a separate marker alert through localhost:5173 -> Nginx -> backend |
| Independent volume read | Both alerts parsed by UID 65534 with a read-only mount; actual file ownership `0:0`, mode `0644` |
| Packet capture health | Pre-restart statistics: 85 kernel packets, 0 kernel drops, 0 capture errors |
| Persistence | Same EVE inode and all previous HTTP alert URIs survived sensor restart; no truncation |
| Separate CybrAID application | Containers remained stopped and unchanged |

These were **live packet tests**, not offline PCAP replay. No offline replay was performed. EVE `pkt_src: wire/pcap` is Suricata's packet-source label and does not itself imply offline replay; the configured AF_PACKET mode, fresh requests, endpoints and matching markers establish the live test.

Coverage is limited to backend `eth0`. Frontend-only static traffic, unrelated container traffic, loopback, and other interfaces are outside scope. Backend/database traffic crosses the captured interface, but the two supplied rules do not detect MongoDB-specific attacks. If additional backend interfaces are added, inspect them and extend capture deliberately; `SURICATA_INTERFACE` can select one alternative interface. TLS-encrypted URIs cannot match the HTTP marker without a plaintext segment.

Interface offloads are deliberately left unchanged (`capture.disable-offloading: false`); veth checksum validation is disabled in the passive sensor. Suricata warns that SG/TSO/GSO remain enabled. The small HTTP/scan tests succeeded with zero observed drops, but large/offloaded traffic and sustained throughput were not validated. This is a demonstrated demo IDS, not proof of complete packet fidelity under load. No host offload/firewall settings were changed.

The SYN rule is a noisy demonstration heuristic and can alert on legitimate connection bursts; it misses slow scans. No external threat ruleset is installed. The health check proves process/file presence, not continued packet visibility; use EVE counters and the live test. Attaching to an already-running backend may miss the beginning of existing long-lived flows. No automatic log rotation/retention is configured: EVE grows until managed externally, and a future rotation policy must preserve the reader's cursor/reopen behavior.

References: [Suricata stable release](https://suricata.io/download/), [8.0.8 configuration reference](https://docs.suricata.io/en/suricata-8.0.8/configuration/suricata-yaml.html), [image source and version tags](https://github.com/jasonish/docker-suricata).
