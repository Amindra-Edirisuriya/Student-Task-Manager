#!/usr/bin/env python3
"""Exercise real demo traffic and assert fresh EVE alerts via a read-only reader.

Requires Python 3, Docker access and running backend/frontend/Suricata services.
No offline replay, synthetic EVE records, application writes or third-party targets.
"""
import datetime
import json
from pathlib import Path
import subprocess
import sys
import time
import uuid

ROOT = Path(__file__).resolve().parent.parent


def docker(*args):
    return subprocess.check_output(["docker", *args], cwd=ROOT, text=True).strip()


def compose(*args):
    return docker("compose", *args)


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


# This code executes in an unprivileged container with only the EVE volume mounted.
READ_EVE = r'''
import datetime, json, os, stat, sys
start, token = float(sys.argv[1]), sys.argv[2]
alerts, stats = [], None
path = "/eve/eve.json"
with open(path) as records:
    for line in records:
        if not line.endswith("\n"):
            continue  # Writer may currently be appending the final record.
        event = json.loads(line)
        if event.get("event_type") == "stats":
            stats = event
        if event.get("event_type") != "alert":
            continue
        when = datetime.datetime.strptime(event["timestamp"], "%Y-%m-%dT%H:%M:%S.%f%z").timestamp()
        if when >= start:
            sid = event["alert"]["signature_id"]
            if sid in (1000001, 1000002):
                alerts.append(event)
info = os.stat(path)
print(json.dumps({"alerts": alerts, "stats": stats,
    "permissions": oct(stat.S_IMODE(info.st_mode)),
    "owner": [info.st_uid, info.st_gid], "reader_uid": os.getuid()}))
'''

SCAN = r'''
import json, socket, sys
target = sys.argv[1]
results = {}
for port in range(52000, 52020):
    with socket.socket() as probe:
        probe.settimeout(0.25)
        results[port] = probe.connect_ex((target, port))
print(json.dumps({"target": target, "ports": "52000-52019", "connect_results": results}))
'''


def main():
    config = json.loads(compose("config", "--format", "json"))
    image = config["services"]["suricata"]["image"]
    ids = {name: compose("ps", "-q", name) for name in ("backend", "frontend", "suricata")}
    require(all(ids.values()), "Start backend, frontend and Suricata before testing")
    for _ in range(30):
        state = json.loads(docker("inspect", ids["suricata"]))[0]["State"]
        if state.get("Health", {}).get("Status") == "healthy":
            break
        time.sleep(1)
    else:
        raise RuntimeError("Sensor did not become healthy; inspect docker compose logs suricata")

    containers = json.loads(docker("inspect", ids["backend"], ids["frontend"]))
    networks = [c["NetworkSettings"]["Networks"] for c in containers]
    common = sorted(set(networks[0]) & set(networks[1]))
    require(common, "Frontend and backend do not share a network")
    network = common[0]
    backend_ip, frontend_ip = [n[network]["IPAddress"] for n in networks]
    require(backend_ip and frontend_ip, "Demo container IP addresses are missing")

    token = "CYBRAID-IDS-TEST-" + uuid.uuid4().hex
    started = time.time()
    # First a marker-free request, then a marked request between demo components.
    for path in ("/api/health?control=" + token.removeprefix("CYBRAID-IDS-TEST-"),
                 "/api/health?ids=" + token):
        response = compose("exec", "-T", "frontend", "wget", "-qO-", "-T", "5",
                           "http://backend:5001" + path)
        require(json.loads(response) == {"status": "ok", "db": "up"},
                "Demo backend did not return a healthy application response")
    print("PASS: frontend -> backend health requests reached the live demo application", flush=True)

    def read_eve():
        return json.loads(docker(
            "run", "--rm", "--network", "none", "--read-only", "--user", "65534:65534",
            "--cap-drop", "ALL", "--security-opt", "no-new-privileges:true",
            "--mount", "type=volume,src=cybraid_suricata_eve,dst=/eve,readonly,volume-nocopy",
            "--entrypoint", "python3", image, "-c", READ_EVE, str(started), token))

    def wait_for_alert(sid):
        for _ in range(20):
            evidence = read_eve()
            matches = [e for e in evidence["alerts"] if e["alert"]["signature_id"] == sid]
            if matches:
                return evidence, matches
            time.sleep(1)
        raise RuntimeError(f"No fresh EVE alert for SID {sid}; live detection failed")

    evidence, http_alerts = wait_for_alert(1000001)
    require(any(token in e.get("http", {}).get("url", "")
                and e["src_ip"] == frontend_ip and e["dest_ip"] == backend_ip
                and e["dest_port"] == 5001 and e.get("in_iface") == "eth0"
                for e in http_alerts), "HTTP alert does not match the expected live packet path")
    require(not any("control=" in e.get("http", {}).get("url", "") for e in http_alerts),
            "Marker-free control request unexpectedly triggered the marker rule")
    require(evidence["permissions"] == "0o644" and evidence["owner"] == [0, 0]
            and evidence["reader_uid"] == 65534, "EVE permissions violate the shared-volume contract")
    print("PASS: fresh SID 1000001 on backend eth0; EVE readable as UID 65534 from read-only volume", flush=True)

    # Let any previous test's threshold window expire for reproducible repeated runs.
    time.sleep(11)
    scan_started = time.time()
    scan = json.loads(docker(
        "run", "--rm", "--network", "container:" + ids["frontend"], "--read-only",
        "--user", "65534:65534", "--cap-drop", "ALL", "--security-opt", "no-new-privileges:true",
        "--entrypoint", "python3", image, "-c", SCAN, backend_ip))
    evidence, scan_alerts = wait_for_alert(1000002)
    require(any(e["src_ip"] == frontend_ip and e["dest_ip"] == backend_ip
                and 52000 <= e["dest_port"] < 52020
                and datetime.datetime.strptime(e["timestamp"], "%Y-%m-%dT%H:%M:%S.%f%z").timestamp() >= scan_started
                for e in scan_alerts), "Scan alert does not match this controlled scan")
    print("PASS: 20 live TCP connect probes to demo backend ports 52000-52019; SID 1000002", flush=True)
    # Keep console evidence concise; the complete EVE records stay in the volume.
    if evidence["stats"]:
        last = evidence["stats"]
        counters = last["stats"]
        evidence["stats"] = {"timestamp": last["timestamp"],
                             "capture": counters.get("capture"),
                             "decoder_pkts": counters.get("decoder", {}).get("pkts"),
                             "detect": counters.get("detect")}
    print(json.dumps({"test": "LIVE traffic (no PCAP replay)", "token": token,
                      "network": network, "frontend_ip": frontend_ip, "backend_ip": backend_ip,
                      "scan": scan, "evidence": evidence}, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (subprocess.CalledProcessError, RuntimeError, ValueError, KeyError) as error:
        print(f"FAIL: {error}", file=sys.stderr)
        sys.exit(1)
