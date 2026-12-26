#!/bin/sh
# Runs inside the database container. One backup each night at 01:00, kept for 14 days.
while true; do
  now=$(date +%s)
  next=$(date -d "$(date +%Y-%m-%d) 01:00:00" +%s)
  [ "$next" -le "$now" ] && next=$((next + 86400))
  sleep $((next - now))
  file="/backups/ppdk-$(date +%Y-%m-%d).sql.gz"
  if pg_dump -U ppdk ppdk > /tmp/backup.sql; then
    gzip -c /tmp/backup.sql > "$file"
    find /backups -name 'ppdk-*.sql.gz' -mtime +14 -delete
  else
    echo "Backup failed on $(date)" >&2
  fi
  rm -f /tmp/backup.sql
done
