#!/bin/sh
# Back-up van de databank. De site mist een halve minuut haar databank.
# Cron: 30 4 * * * /opt/app-gtb-website/scripts/backup.sh
set -eu
umask 077
cd "$(dirname "$0")/.."
mkdir -p backups
trap 'docker compose start triplestore' EXIT
docker compose stop triplestore
tar -czf "backups/db-$(date +%F).tar.gz" data/db
find backups -name 'db-*.tar.gz' -mtime +14 -delete
