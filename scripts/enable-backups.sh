#!/bin/sh
set -eu

# One-time production data protection. Run once per project after `firebase login`.
#  - Point-in-time recovery: restore any minute of the last 7 days.
#  - Delete protection: the database itself cannot be deleted by accident.
#  - Daily backups kept 14 days (the privacy policy promises backups expire within 14 days).
# A database allows one daily schedule, so a second run reports that it already exists.
project=${1:-production}

npx firebase firestore:databases:update "(default)" \
  --point-in-time-recovery ENABLED \
  --delete-protection ENABLED \
  --project "$project"
npx firebase firestore:backups:schedules:create \
  --database "(default)" \
  --recurrence DAILY \
  --retention 14d \
  --project "$project"
npx firebase firestore:backups:schedules:list --database "(default)" --project "$project"
