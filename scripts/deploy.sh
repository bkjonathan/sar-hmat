#!/bin/sh
set -eu

# Match the Firebase CLI target, including an explicit staging project or dry run.
project=production
expect_project=false
migration_mode=--apply
for argument in "$@"; do
  if "$expect_project"; then
    project=$argument
    expect_project=false
  else
    case "$argument" in
      --project|-P) expect_project=true ;;
      --project=*) project=${argument#--project=} ;;
      --dry-run) migration_mode=--dry-run ;;
    esac
  fi
done
project_id=$(node -e 'const fs = require("node:fs"); const id = process.argv[1]; console.log(JSON.parse(fs.readFileSync(".firebaserc", "utf8")).projects[id] ?? id)' "$project")

npm ci --prefix functions
NEXT_PUBLIC_FIREBASE_EMULATORS=false npm run build

firebase deploy --only functions:singapore,firestore:rules,firestore:indexes --project production --non-interactive "$@"
node functions/migrate-journal.js "$project_id" "$migration_mode"
firebase deploy --only hosting --project production --non-interactive "$@"
