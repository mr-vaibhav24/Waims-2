#!/usr/bin/env bash
# ==============================================================================
# WAIMS 2.0 Database Restore & Disaster Recovery Script
# Subtask P0-T09-S4: Encrypted restore drill & recovery validation
# ==============================================================================

set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <path-to-encrypted-backup.enc> [target-db-name]"
  exit 1
fi

ENC_FILE="$1"
TARGET_DB="${2:-${POSTGRES_DB:-waims_prod}}"
DB_USER="${POSTGRES_USER:-waims_admin}"
ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY:-waims-production-backup-key-change-me}"
RESTORE_TMP="/tmp/restore_$$.sql.gz"

if [ ! -f "$ENC_FILE" ]; then
  echo "Error: Backup file '$ENC_FILE' not found!"
  exit 1
fi

echo "--> [1/3] Decrypting AES-256 backup archive..."
openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 \
  -in "$ENC_FILE" \
  -out "$RESTORE_TMP" \
  -pass pass:"$ENCRYPTION_KEY"

echo "--> [2/3] Restoring database into '${TARGET_DB}'..."
gunzip -c "$RESTORE_TMP" | docker exec -i waims_postgres psql -U "$DB_USER" -d "$TARGET_DB"

rm -f "$RESTORE_TMP"

echo "--> [3/3] Validating database restore integrity..."
docker exec -i waims_postgres psql -U "$DB_USER" -d "$TARGET_DB" -c "SELECT count(*) AS total_books FROM books;"

echo "Database restoration completed successfully!"

