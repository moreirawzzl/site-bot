#!/usr/bin/env bash
# Run on a trusted backup host. Requires pg_dump and age. Never place decryption keys on this host.
set -Eeuo pipefail
umask 077
: "${DATABASE_URL:?Configure a database backup credential}"
: "${BACKUP_DIR:?Configure a durable private backup directory}"
: "${BACKUP_AGE_RECIPIENT:?Configure the age public recipient key}"
command -v pg_dump >/dev/null
command -v age >/dev/null
mkdir -p -- "$BACKUP_DIR"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
temp="$(mktemp "$BACKUP_DIR/.paneleiro-$stamp.XXXXXX")"
trap 'rm -f -- "$temp"' EXIT
# Stream the archive directly into authenticated encryption; never write a plaintext dump.
# PostgreSQL connection parameters must enforce TLS with certificate verification.
PGDATABASE="$DATABASE_URL" pg_dump --format=custom --no-owner --no-acl --no-password | age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" > "$temp"
test -s "$temp"
mv -- "$temp" "$BACKUP_DIR/paneleiro-$stamp.dump.age"
echo "Encrypted database backup created ($stamp)"
