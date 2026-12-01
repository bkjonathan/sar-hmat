#!/bin/sh
set -eu

npm ci --prefix functions
NEXT_PUBLIC_FIREBASE_EMULATORS=false npm run build

firebase deploy --only functions:singapore,firestore:rules --project production --non-interactive "$@"
firebase deploy --only hosting --project production --non-interactive "$@"
