# SarHmat · စားမှတ်

A Burmese-first food diary for iPhone and Mac. Log meals, review kcal and protein, maintain personal serving conversions, and reuse saved meals and recipes. The initial protein target is 130 g/day. Firebase Auth and Cloud Firestore keep the diary private and sync acknowledged changes between signed-in devices.

## Run locally

Use Node.js 24, npm, and Java 21 or newer for the Firestore emulator.

```sh
npm ci
npm ci --prefix functions
npm run emulators
```

In another terminal, start Next.js and open `http://127.0.0.1:3000`. Create an email/password account in the app, or use **Continue with Google**: the Auth emulator shows a test account picker in the popup. The demo project stores data in the emulator process.

```sh
NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run dev -- --hostname 127.0.0.1
```

For the installable app, stop the dev emulators, build, and run the Firebase Hosting preview. Open `http://127.0.0.1:5052`, sign in online, and mark a personal device as trusted. Settings shows separate readiness for the app shell and this account’s diary.

```sh
NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run build
npm start
```

The export is in `out/`. Hash links open the correct view with a single static entry point. Examples include `/#foods`, `/#history/2026-11-30` and `/#calculations/rice-cooked`. The service worker precaches the app, local Myanmar fonts, logo, and bundled catalogue. Firestore stores private records separately on trusted devices. A new worker waits until all old tabs close, so an open draft is never lost. When one is waiting, the app shows **Update now**, which activates it and reloads that tab. The button is disabled while an entry is open or changes are still syncing. Other open tabs then ask to be reloaded, because their page code is older than the worker.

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

Before the emulator suite, create `functions/.secret.local` as described in [AI food suggestions](#ai-food-suggestions). Use any test values; the browser tests stub the AI calls. GitHub Actions runs the same checks on every pull request and push to `main` ([.github/workflows/ci.yml](.github/workflows/ci.yml)).

## Privacy policy and terms

`/privacy` and `/terms` are static pages in Burmese and English, built from [src/legal/documents.ts](src/legal/documents.ts). The sign-up form, Settings and the pages themselves link to them. Firebase Hosting serves them without the `.html` extension through `cleanUrls`. When the app's data handling changes, update the text and the `legalUpdated` date in the same change. The pages list the account email as the contact, set the minimum age at 13 and name no governing law; review both with a lawyer for your market before launch.

## User guide

`/guide` is a static user guide in Burmese and English, built from [src/guide/content.ts](src/guide/content.ts). Settings and the sign-in screen link to it. It quotes on-screen names from [src/i18n/messages.ts](src/i18n/messages.ts), so update it in the same change when a button, screen or limit changes. `tests/guide.test.ts` checks that both languages keep the same sections and structure.

## Catalogue and calculation revisions

The starter foods in [src/domain/catalogue.ts](src/domain/catalogue.ts) use USDA FoodData Central SR Legacy records. Each seed includes a record ID, preparation, source link, reference basis and revision. Keep the food ID stable across corrections and change its revision when the reference values or equivalents change. Use a new ID for a distinct preparation or product. Add household portions only when the source supports the equivalence. The released rice uses the USDA 158 g cup. The test fixture uses 160 g and the personal override test changes it to 180 g. [USDA FoodData Central](https://fdc.nal.usda.gov/)

Logging, editing and deleting an entry, and removing a food, recipe or saved meal, show a confirmation with **Undo** for six seconds. Undo writes the previous record as a new revision, so it syncs and is checked by the rules like any other edit. An empty meal offers to repeat the latest earlier day's same meal among the 30 loaded days. Like a saved meal, the copies use each food's current values, falling back to the logged values when a food is gone or can no longer convert the portion.

Each diary entry stores its original food name, provenance, revision, reference basis, serving conversion and calculated nutrients. Changing a label, portion, or recipe affects future logs. Editing the amount in an old entry uses its captured basis. The editor previews an explicit update to current values when available. Display precision affects rendering. A dated target applies until a newer target takes effect. Saved meals and recipe templates support up to 30 items. Saved meal copies resolve current food values before logging.

Firestore stores each independently editable record beneath its account UID. A batch saves all items in a logged meal atomically. Distinct entries retain their own IDs. Each edit carries the revision and write ID the device saw. Firestore rejects an edit or deletion based on an older version. The diary date is stored as a local calendar date independently of creation and modification timestamps. The status shows when a change is visible in the local cache and when the server acknowledges it. On a trusted device, a queued change can be recovered after reopening the app even if Firestore rejects it on reconnect. Recovery uses browser storage and coordination between tabs. The app reports when recovery storage is unavailable. Shared-device sessions use an in-memory diary cache. Sign-out waits for queued writes and attempts to clear the persistent cache when enabled.

The catalogue stays in `users/{uid}/journal`. Diary records live in `users/{uid}/entries/{id}`. Today and History subscribe to the 30 calendar days ending on the selected date. Server triggers timestamp recovery receipts and give receipts and tombstones a 30-day expiration. Weekly menu request receipts expire after 7 days. The field policies are in `firestore.indexes.json`. Firestore removes expired documents asynchronously.

### Existing-account cutover

Before the first v2 deployment, sync pending edits from trusted devices while the old rules still accept them. Create a Firestore backup and use `node functions/migrate-journal.js PROJECT_ID --dry-run` to count legacy records. The release deploys the new rules and functions before running the idempotent migration. It moves legacy entries and grants transactionally, preserves newer destination records, and backfills version and expiration fields. After migration, repeat the dry run to confirm zero pending records and reload the app on existing devices. For a large database, allow a maintenance window for this pass. Keep the backup until a fresh device has verified an older diary day. On a previously trusted browser, sync pending edits, close other app tabs, then sign out to clear locally cached legacy grant records. Settings obtains the current ChatGPT and Claude connection status from the server.

Hosting sends `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` and a `Permissions-Policy` that turns off camera, microphone, location, payment and USB on every response.

## Deploy to Firebase

The Firebase CLI alias `production` points to `sarhmat-623c8`. Copy `.env.example` to `.env.local` on each build machine and fill in the web API key, project ID and app ID from the project's Firebase web app. The auth domain defaults to `sarhmat-623c8.firebaseapp.com` for this project. Keep the emulator flag set to `false` in the production build. Next.js embeds these public web config values at build time. The app requires the Email/Password and Google sign-in providers in Firebase Authentication, and the default Cloud Firestore database. Google sign-in uses a popup through the `firebaseapp.com` auth domain, so it works from the `web.app` Hosting domain without extra setup. If you serve the app from a custom domain, add that domain under **Authentication → Settings → Authorized domains**.

After signing in with `npx firebase login`, run [scripts/deploy.sh](scripts/deploy.sh) through npm. Before changing anything it checks Node 24, project access, `.env.local` (which must point at the target project), the four server secrets, the chat connector settings and the source tree. It then installs dependencies, runs lint, types and unit tests, builds, and verifies the build contains the production project and no emulator settings. Only then does it deploy Cloud Functions, Firestore rules and indexes, run the data migration when Application Default Credentials are available, publish Hosting, and check that `/`, `/privacy`, `/terms` and the connector metadata respond.

```sh
npm run deploy -- --setup     # first deploy from a machine: create missing secrets and connector settings
npm run deploy -- --dry-run   # validate everything; changes nothing
npm run deploy                # deploy to the production alias
npm run deploy -- --backups   # also enable point-in-time recovery and daily backups
```

The chat connector settings live in `functions/.env.<project-id>`, which Firebase uploads as the functions' environment on every deploy. The file is not committed. If it is missing, the deploy warns that it will switch the ChatGPT/Claude connector off and asks before continuing. `--setup` creates it from the callback URLs shown in each chat client's connector settings.

The Gemini callables run in Singapore (`asia-southeast1`). If Firebase reports that the functions deployed and Artifact Registry needs a cleanup policy, set that policy in Singapore and rerun the deploy.

```sh
npx firebase functions:artifacts:setpolicy --location asia-southeast1 --days 30 --project production
```

### Backups

Run this once per project after `npx firebase login`. It turns on 7-day point-in-time recovery and delete protection and schedules daily backups kept for 14 days. The privacy policy depends on that 14-day limit.

```sh
sh scripts/enable-backups.sh production
```

## USDA food search

In **+ New → Ingredient**, select **Food composition database**, search USDA FoodData Central in English, and choose a result to fill the per-100-g values and source. The callable uses the server secret `USDA_API_KEY`. Set it with `npx firebase functions:secrets:set USDA_API_KEY --project production` before deployment. For emulator testing, add the key to `functions/.secret.local`. [FoodData Central API guide](https://fdc.nal.usda.gov/api-guide/)

## AI food suggestions

AI fills a new food from its name (**Log food → Add a new food → Fill with AI**) and estimates a food from pasted recipe text (**+ New → AI from text**). Only the food name or recipe text, plus the selected language, goes to Gemini. People review and edit every estimate before saving. Foods can always be entered manually, including offline.

**Which key pays for a request.** Each request uses the first that applies:

1. **The account's own Gemini key.** In **Settings → AI features**, a person pastes a key from [Google AI Studio](https://aistudio.google.com/apikey). The server checks it with Gemini, encrypts it with AES-256-GCM bound to that account, and stores it in `users/{uid}/private/geminiKey`, which clients can't read. The app shows only its last four characters. Removing it deletes it.
2. **The owner's server key, with the access PIN.** Someone without a key can enter the 6-digit PIN you give them. That account can then use `GEMINI_API_KEY` for up to 100 requests per UTC day. Five wrong PINs lock that account for 15 minutes, and all accounts together are limited to 100 wrong PINs per hour. Changing the PIN revokes every earlier PIN connection the next time those accounts use AI.
3. **Neither.** The AI buttons are disabled with a link to Settings, and nothing uses your key.

`users/{uid}/settings/ai` holds only whether a key or PIN connection exists and the last four characters of the key. Export includes those two flags. Account deletion removes the sealed key.

**Server secrets.** Set all three before deploying. Changing `AI_ACCESS_PIN` takes effect on redeploy. Don't rotate `AI_KEY_ENCRYPTION_KEY` once keys are saved: stored keys become unreadable and people must add them again.

```sh
npx firebase functions:secrets:set GEMINI_API_KEY --project production
openssl rand -base64 32 | npx firebase functions:secrets:set AI_KEY_ENCRYPTION_KEY --project production --data-file -
npx firebase functions:secrets:set AI_ACCESS_PIN --project production   # six digits
```

For local AI testing, create `functions/.secret.local` with `GEMINI_API_KEY`, `AI_KEY_ENCRYPTION_KEY` (32 random bytes in base64) and `AI_ACCESS_PIN`. Stop the existing emulators and start Auth, Firestore, and Functions together. Add `hosting` to the `--only` list to serve the static build on port 5052.

```sh
npm ci --prefix functions
npx firebase emulators:start --only auth,firestore,functions --project demo-sarhmat
```

The recipe callable returns each ingredient's contribution from its edible weight and nutrients per 100 g, sums the batch, and divides by the finished yield. The callables require Firebase sign-in and use `@google/genai` with Gemini 3.5 Flash-Lite. The production project needs the Blaze plan. [Firebase callable functions](https://firebase.google.com/docs/functions/callable) [Firebase secret parameters](https://firebase.google.com/docs/functions/config-env#secret_parameters)

**Client crashes.** A rendering error shows a reload screen instead of a blank app. For signed-in people, the error and stack are sent once to `reportClientError`, which logs them for Cloud Error Reporting.

## Weekly menus

Open **Menu** (`/#week`). The first visit saves this device's time zone, which you can change in **Settings**. On a phone the day strip shows one day at a time; wider screens lay the whole week out in columns. Day and week totals add up the items with known nutrition and say how many planned items, usually typed-in dish names, have none. Pick a slot to enter a dish, choose a saved meal or set a recipe portion. A meal holds up to four items: add another, remove one, replace the whole meal, clear it or swap it with another meal in that week. A meal with one item stores it as a single value and a meal with more stores a list, so menus saved earlier need no migration. Connector reads always return a list for each meal. **Log this meal** opens the diary editor for a one-item meal; for a meal with several items, open it and log each item. The diary updates when you save the entry.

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
