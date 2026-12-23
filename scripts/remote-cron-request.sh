#!/usr/bin/env bash
#
# Ruft einen Cron-Endpunkt der deployten App auf, der in eine Remote-D1 schreibt.
# Verlangt vorher die Bestätigung aus confirm-remote-db.sh und fragt den
# NUXT_CRON_TOKEN verdeckt ab, damit er nicht in der Shell-Umgebung liegen muss.
#
# Nutzung: bash scripts/remote-cron-request.sh <datenbankname> "<was passiert>" <url>

set -euo pipefail

DB_NAME="${1:?Datenbankname fehlt}"
ACTION="${2:?Beschreibung fehlt}"
URL="${3:?URL fehlt}"

bash "$(dirname "$0")/confirm-remote-db.sh" "$DB_NAME" "$ACTION"

read -r -s -p "NUXT_CRON_TOKEN dieser Umgebung: " TOKEN
echo
if [ -z "$TOKEN" ]; then
  echo "ABBRUCH: Kein Token eingegeben." >&2
  exit 1
fi

# Header über einen Dateideskriptor, damit der Token nicht in der Prozessliste steht.
curl -sS --fail-with-body -X POST "$URL" -H @<(printf 'Authorization: Bearer %s\n' "$TOKEN")
echo
