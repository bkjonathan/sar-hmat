# SarHmat · စားမှတ်

A Burmese-first food diary for iPhone and Mac. Log meals, review kcal and protein, maintain personal serving conversions, and reuse saved meals and recipes. The initial protein target is 130 g/day. Firebase Auth and Cloud Firestore keep the diary private and sync acknowledged changes between signed-in devices.

## Run locally

Use Node.js 24, npm, and Java 21 or newer for the Firestore emulator.

```sh
npm ci
npm ci --prefix functions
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
npx firebase emulators:exec --only auth,firestore,functions,hosting --project demo-sarhmat 'npm run test:rules && GCLOUD_PROJECT=demo-sarhmat npm test --prefix functions && npm run test:e2e'
```

The unit tests cover the breakfast, rice, recipe and half-bottle fixtures, including Burmese decimals and the distinction between unknown and zero. The emulator suite checks account ownership, both allowed and rejected writes, and atomic batch rejection. Playwright exercises cold offline launch, offline settings and recipes, dated history across time zones, reverse reconnect order, same-entry edits, queued deletion, sign-out and account switching. Chromium and WebKit cover 375, 390, and 1280 px, large text, a constrained viewport, Burmese fonts, and keyboard focus. A local two-version Chromium check also verified that the new service worker waits for open tabs and removes the old cache on activation. Physical iPhone installation, the native keyboard, VoiceOver, and Safari’s Add to Dock remain manual checks.

## Catalogue and calculation revisions

The starter foods in [src/domain/catalogue.ts](src/domain/catalogue.ts) use USDA FoodData Central SR Legacy records. Each seed includes a record ID, preparation, source link, reference basis and revision. Keep the food ID stable across corrections and change its revision when the reference values or equivalents change. Use a new ID for a distinct preparation or product. Add household portions only when the source supports the equivalence. The released rice uses the USDA 158 g cup. The test fixture uses 160 g and the personal override test changes it to 180 g. [USDA FoodData Central](https://fdc.nal.usda.gov/)

Each diary entry stores its original food name, provenance, revision, reference basis, serving conversion and calculated nutrients. Changing a label, portion, or recipe affects future logs. Editing the amount in an old entry uses its captured basis. The editor previews an explicit update to current values when available. Display precision affects rendering. A dated target applies until a newer target takes effect. Saved meals and recipe templates support up to 30 items. Saved meal copies resolve current food values before logging.

Firestore stores each independently editable record beneath its account UID. A batch saves all items in a logged meal atomically. Distinct entries retain their own IDs. Each edit carries the revision and write ID the device saw. Firestore rejects an edit or deletion based on an older version. The diary date is stored as a local calendar date independently of creation and modification timestamps. The status shows when a change is visible in the local cache and when the server acknowledges it. On a trusted device, a queued change can be recovered after reopening the app even if Firestore rejects it on reconnect. Recovery uses browser storage and coordination between tabs. The app reports when recovery storage is unavailable. Shared-device sessions use an in-memory diary cache. Sign-out waits for queued writes and attempts to clear the persistent cache when enabled.

The catalogue stays in `users/{uid}/journal`. Diary records live in `users/{uid}/entries/{id}`. Today and History subscribe to the 30 calendar days ending on the selected date. Server triggers timestamp recovery receipts and give receipts and tombstones a 30-day expiration. The field policies are in `firestore.indexes.json`. Firestore removes expired documents asynchronously.

### Existing-account cutover

Before the first v2 deployment, sync pending edits from trusted devices while the old rules still accept them. Create a Firestore backup and use `node functions/migrate-journal.js PROJECT_ID --dry-run` to count legacy records. The release deploys the new rules and functions before running the idempotent migration. It moves legacy entries and grants transactionally, preserves newer destination records, and backfills version and expiration fields. After migration, repeat the dry run to confirm zero pending records and reload the app on existing devices. For a large database, allow a maintenance window for this pass. Keep the backup until a fresh device has verified an older diary day. On a previously trusted browser, sync pending edits, close other app tabs, then sign out to clear locally cached legacy grant records. Settings obtains the current ChatGPT and Claude connection status from the server.

## Deploy to Firebase

The Firebase CLI alias `production` points to `sarhmat-623c8`. Copy `.env.example` to `.env.local` on each build machine and fill in the web API key, project ID and app ID from the project's Firebase web app. The auth domain defaults to `sarhmat-623c8.firebaseapp.com` for this project. Keep the emulator flag set to `false` in the production build. Next.js embeds these public web config values at build time. The app requires Email/Password Authentication and the default Cloud Firestore database.

After signing in with `npx firebase login`, run the production deployment command. It installs the Cloud Functions dependencies, creates the production export, deploys Cloud Functions and Firestore rules, migrates existing data with the Admin SDK, then publishes Firebase Hosting. The migration uses Application Default Credentials with Firestore access.

```sh
npm run deploy
```

The Gemini callables run in Singapore (`asia-southeast1`). If Firebase reports that the functions deployed and Artifact Registry needs a cleanup policy, set that policy in Singapore and rerun the deploy.

```sh
npx firebase functions:artifacts:setpolicy --location asia-southeast1 --days 30 --project production
```

## USDA food search

In **+ New → Ingredient**, select **Food composition database**, search USDA FoodData Central in English, and choose a result to fill the per-100-g values and source. The callable uses the server secret `USDA_API_KEY`. Set it with `npx firebase functions:secrets:set USDA_API_KEY --project production` before deployment. For emulator testing, add the key to `functions/.secret.local`. [FoodData Central API guide](https://fdc.nal.usda.gov/api-guide/)

## AI food suggestions

In **Log food → Add a new food**, enter a food name in Burmese or English and choose **Fill with AI**. Review the estimated values and edit the fields before saving. Only the typed food name goes to Gemini. Foods can still be entered manually offline.

In **+ New → AI from text**, paste the recipe with ingredient amounts, including oil and sauces, the preparation method, and the finished weight or volume if available. Gemini receives the recipe text and selected language. The server calculates each ingredient’s contribution from its edible weight and nutrients per 100 g, sums the batch, and divides by the finished yield. Review the ingredients and the estimated calories and protein per 100 g or 100 ml, check the notes about oil and yield, and save the food item to use in the diary.

For local AI testing, create `functions/.secret.local` with `GEMINI_API_KEY` set to a [Google AI Studio key](https://aistudio.google.com/apikey). Stop the existing emulators and start Auth, Firestore, and Functions together. Add `hosting` to the `--only` list to serve the static build on port 5052.

```sh
npm ci --prefix functions
npx firebase emulators:start --only auth,firestore,functions --project demo-sarhmat
```

The callables require Firebase sign-in and use `@google/genai` with Gemini 3.5 Flash-Lite. The production project needs the Blaze plan and an enabled version of the Gemini server secret. Use this command to set or rotate the secret, then run `npm run deploy`. [Firebase callable functions](https://firebase.google.com/docs/functions/callable) [Firebase secret parameters](https://firebase.google.com/docs/functions/config-env#secret_parameters) [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite)

```sh
npx firebase functions:secrets:set GEMINI_API_KEY --project production
```

## Weekly menus

Save your planning time zone in **Settings**, then open **Menu** (`/#week`). Pick a slot to enter a dish, choose a saved meal or set a recipe portion. You can clear a slot or swap it with another slot in that week. **Log this meal** opens the diary editor for the planned date and meal. The diary updates when you save the entry.

The menu view listens for changes from other devices and chat clients. Editing requires a connection. If someone saves a change while your editor is open, close it, review the current week and reapply your edit. On a trusted device you can reopen a previously saved week offline.

### Connecting a chat client

The Firebase HTTPS function serves MCP at `/mcp` and provides OAuth authorization-code sign-in with S256 PKCE. Use the Firebase Hosting origin for the connector. The app's `/#today` address opens the diary. Each chat client has its own registration and account grant. Real ChatGPT and Claude accounts still require a live compatibility check.

1. In the chat client's connector settings, begin a custom OAuth connection. Copy its exact callback URI. Use manual registration with client ID `chatgpt` or `claude`, public-client authentication and PKCE. The server accepts the exact registered URI for that client. The client must support this registration method. [ChatGPT authentication](https://developers.openai.com/plugins/build/auth) · [Claude custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
2. Set `MENU_PUBLIC_ORIGIN` in the Functions environment to the approved Hosting origin. Set `MENU_CHATGPT_CALLBACK` and/or `MENU_CLAUDE_CALLBACK` to the URI copied in step 1. Use HTTPS for deployment. A loopback HTTP origin is supported in the Functions emulator. Configuration takes effect when the function restarts or is redeployed.
3. Connector reads are available once configured. To enable saves for a pilot, set `MENU_MCP_WRITES=true`. Turning it off removes the write tool for all grants. The app's menu editor uses its own Firebase-authenticated write path. Firestore rules, Hosting rewrites, the static build and the Functions code must be released together.
4. Enter `<hosting-origin>/mcp` in the chat. Sign in to Sar Hmat, check the email address and permissions, then choose **Allow access** or **Allow read access only**. To remove a grant, use **Settings → Menu settings → Disconnect ChatGPT/Claude**. To add write access later, reconnect and approve the updated permissions.
5. Try “ဒီအပတ် ဗုဒ္ဓဟူးနေ့ကနေ တနင်္ဂနွေနေ့အထိ နေ့လယ်စာ စီစဉ်ပေးပါ။” Review the dates and portions before asking the assistant to save. Then ask the other connected client to read that week. Other examples include “Leave Friday dinner open” and “Swap Saturday lunch with Sunday dinner.”

For local connector UI tests, set the following in `functions/.env.local` and start the Auth, Firestore, Functions and Hosting emulators. The browser test intercepts the example callback locally. Use these callback values only for that test.

```dotenv
MENU_PUBLIC_ORIGIN=http://127.0.0.1:5052
MENU_CHATGPT_CALLBACK=https://chat.example.test/callback
MENU_CLAUDE_CALLBACK=https://second.example.test/callback
MENU_MCP_WRITES=true
```

With the emulator build served locally, run `SARHMAT_TEST_MENU_OAUTH=true npm run test:e2e` to include the browser consent test. Backend tests run the same SDK and Firestore transaction through two local clients and exercise PKCE, grant revocation and read-only access.

**Storage and expiry.** The server stores grants in `oauthGrants`. Settings fetches two connection-status booleans from the authenticated callable. The server enforces expiration at use time. The deployed Firestore policies expire grants, authorization requests and hashed tokens. Grants last 30 days and reconnecting replaces the current grant. Once pending edits have synced, close other tabs and sign out or clear site data on devices that cached legacy grant records.

**Account controls.** The sign-in form and Settings support email password reset. Settings exports all diary dates, catalogue records, menus, planning settings, account details and connection status as JSON or CSV. CSV includes selected columns and the full record JSON for nested data. Account deletion requires a fresh password confirmation. A Firestore-triggered worker removes the user tree, OAuth grants, tokens and Auth user. The worker’s runtime service account needs Firestore read/write and Firebase Authentication user management permissions. A temporary server-only deletion marker rejects pending writes and late receipt events until its TTL elapses.
