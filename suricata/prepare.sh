#!/bin/sh
# Run once before first startup, or to repair permissions on an existing volume.
set -eu
cd "$(dirname "$0")/.."
image=$(docker compose config --format json | python3 -c \
    'import json, sys; print(json.load(sys.stdin)["services"]["suricata"]["image"])')
docker volume create cybraid_suricata_eve
# Only this short-lived, network-isolated initializer needs ownership capabilities.
# Do not copy image log files into the volume or truncate any existing EVE data.
docker run --rm --network none --read-only --user 0:0 \
    --cap-drop ALL --cap-add CHOWN --cap-add FOWNER \
    --security-opt no-new-privileges:true \
    --mount type=volume,src=cybraid_suricata_eve,dst=/eve,volume-nocopy \
    --entrypoint /bin/sh "$image" -c '
        chown 0:0 /eve
        chmod 0755 /eve
        if [ -e /eve/eve.json ]; then
            chown 0:0 /eve/eve.json
            chmod 0644 /eve/eve.json
        fi
    '
