#!/bin/sh
set -eu
umask 022
interface=${SURICATA_INTERFACE:-eth0}
if [ ! -e "/sys/class/net/$interface" ]; then
    echo "Suricata: interface $interface is missing from the backend network namespace" >&2
    exit 1
fi
# Preserve existing EVE data; Suricata opens its regular EVE output in append mode.
# No image init helper: only NET_RAW is needed, with no privilege/user switching.
exec suricata -c /etc/suricata/suricata.yaml \
    --af-packet="$interface" --pidfile /run/suricata.pid
