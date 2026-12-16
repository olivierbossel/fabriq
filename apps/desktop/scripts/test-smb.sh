#!/bin/sh
# Runs the SMB tests of the connected folders against a real Samba server in Docker, then removes it.
# Shares: "atelier" (user anna, password secret) and "public" (guests). `--keep` leaves the server running for a try in
# the app: server localhost:1445.
set -e
cd "$(dirname "$0")/../src-tauri"
NAME=timbr-smb-test
docker rm -f "$NAME" >/dev/null 2>&1 || true
[ "$1" = "--keep" ] || trap 'docker rm -f "$NAME" >/dev/null 2>&1' EXIT
docker run -d --name "$NAME" -p 127.0.0.1:1445:445 alpine:3.22 sh -c '
  set -e
  if [ ! -f /ready ]; then
    apk add --no-cache samba >/dev/null
    adduser -D -H anna
    printf "secret\nsecret\n" | smbpasswd -a -s anna
    mkdir -p /srv/atelier /srv/public && chown anna /srv/atelier && chmod 777 /srv/public
    cat > /etc/samba/smb.conf <<CONF
[global]
  server role = standalone server
  map to guest = Bad User
  server min protocol = SMB2
  log level = 1
[atelier]
  path = /srv/atelier
  valid users = anna
  read only = no
[public]
  path = /srv/public
  guest ok = yes
  read only = no
CONF
    touch /ready
  fi
  exec smbd --foreground --no-process-group --debug-stdout' >/dev/null
i=0
until docker logs "$NAME" 2>&1 | grep -qi "smbd version" && sleep 1; do
  i=$((i + 1)); [ $i -lt 90 ] || { docker logs "$NAME"; exit 1; }
  sleep 1
done
TIMBR_SMB_TEST=localhost:1445 TIMBR_SMB_CONTAINER="$NAME" cargo test --lib smb_ -- --ignored --test-threads=1
