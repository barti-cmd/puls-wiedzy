#!/bin/sh
# Kopia bazy (uruchamiaj codziennie z crona na serwerze): 0 3 * * * cd /opt/pulswiedzy && ./backup.sh
# Trzyma 14 ostatnich kopii w katalogu backups/. Kopiuj je też poza serwer (np. na swój dysk).
set -e
mkdir -p backups
docker compose exec -T db pg_dump -U pulswiedzy -Fc pulswiedzy > "backups/pulswiedzy-$(date +%F).dump"
ls -1t backups/*.dump | tail -n +15 | xargs -r rm --
