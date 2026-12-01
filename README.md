# SarHmat · စားမှတ်

A Burmese-first food diary for iPhone and Mac. Log meals, review kcal and protein, maintain personal serving conversions, and reuse saved meals and recipes. The initial protein target is 130 g/day. Firebase Auth and Cloud Firestore keep the diary private and sync acknowledged changes between signed-in devices.

## Run locally

Use Node.js 24, npm, and Java 21 or newer for the Firestore emulator.

```sh
npm ci
npm run emulators
```

In another terminal, start Next.js and open `http://127.0.0.1:3000`. Create an email/password account in the app. The demo project stores data in the emulator process.

```sh
NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run dev -- --hostname 127.0.0.1
```

For the installable app, stop the dev emulators, build, and run the Firebase Hosting preview. Open `http://127.0.0.1:5052`, sign in online, and mark a personal device as trusted. Settings shows separate readiness for the app shell and this account’s diary.

```sh
NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run build
npm start
```

The export is in `out/`. Hash links open the correct view with a single static entry point. Examples include `/#foods`, `/#history/2026-11-30` and `/#calculations/rice-cooked`. The service worker precaches the app, local Myanmar fonts, logo, and bundled catalogue. Firestore stores private records separately on trusted devices. A new worker takes over after all old tabs close, so an open draft can be finished before updating.

## Verify

```sh
npm run lint
npx tsc --noEmit
npm test
npx playwright install chromium webkit
NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run build
npx firebase emulators:exec --only auth,firestore,hosting --project demo-sarhmat 'npm run test:rules && npm run test:e2e'
```

The unit tests cover the breakfast, rice, recipe and half-bottle fixtures, including Burmese decimals and the distinction between unknown and zero. The emulator suite checks account ownership, both allowed and rejected writes, and atomic batch rejection. Playwright exercises cold offline launch, offline settings and recipes, dated history across time zones, reverse reconnect order, same-entry edits, queued deletion, sign-out and account switching. Chromium and WebKit cover 375, 390, and 1280 px, large text, a constrained viewport, Burmese fonts, and keyboard focus. A local two-version Chromium check also verified that the new service worker waits for open tabs and removes the old cache on activation. Physical iPhone installation, the native keyboard, VoiceOver, and Safari’s Add to Dock remain manual checks.

## Catalogue and calculation revisions

The starter foods in [src/domain/catalogue.ts](src/domain/catalogue.ts) use USDA FoodData Central SR Legacy records. Each seed includes a record ID, preparation, source link, reference basis and revision. Keep the food ID stable across corrections and change its revision when the reference values or equivalents change. Use a new ID for a distinct preparation or product. Add household portions only when the source supports the equivalence. The released rice uses the USDA 158 g cup. The test fixture uses 160 g and the personal override test changes it to 180 g. [USDA FoodData Central](https://fdc.nal.usda.gov/)

Each diary entry stores its original food name, provenance, revision, reference basis, serving conversion and unrounded nutrients. Changing a label, portion, or recipe affects future logs. Editing the amount in an old entry uses its captured basis. The editor previews an explicit update to current values when available. Display precision affects rendering. A dated target applies until a newer target takes effect. Saved meals and recipe templates support up to six items. Saved meal copies resolve current food values before logging.

Firestore stores each independently editable record beneath its account UID. A batch saves all items in a logged meal atomically. Distinct entries retain their own IDs. On the same record, the last write accepted by Firestore wins, including a deletion. The diary date is stored as a local calendar date independently of creation and modification timestamps. The status shows when a change is visible in the local cache and when the server acknowledges it. On a trusted device, a queued change can be recovered after reopening the app even if Firestore rejects it on reconnect. Recovery uses browser storage and coordination between tabs. The app reports when recovery storage is unavailable. Shared-device sessions use an in-memory diary cache. Sign-out waits for queued writes and attempts to clear the persistent cache when enabled.

## Build for Firebase Hosting

The Firebase CLI alias `production` points to `sarhmat-623c8`. Copy `.env.example` to `.env.local` on each build machine and fill in the web API key, project ID and app ID from the project's Firebase web app. The auth domain defaults to `sarhmat-623c8.firebaseapp.com` for this project. Keep the emulator flag set to `false` in the production build. Next.js embeds these public web config values at build time. The app requires Email/Password Authentication and the default Cloud Firestore database.

Build with `npm run build`. After the owner authorizes the live release, deploy the repository's Firestore rules and Hosting export to the named project. Firebase Hosting provides HTTPS.

```sh
npx firebase deploy --only firestore:rules,hosting --project production
```

## Future food suggestions

The food search and logger boundary can later accept proposed food IDs and quantities from an opt-in backend. The user confirms matches and uncertain portions before logging. The manual offline flow and the deterministic nutrition calculation remain the same.
