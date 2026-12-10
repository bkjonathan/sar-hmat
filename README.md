# SarHmat · စားမှတ်

A Burmese-first food diary and weekly meal planner for phone and desktop. Log meals, track calories and protein against a daily goal, plan the week, and keep your own ingredients, recipes and saved meals. Firebase Auth and Cloud Firestore keep each account private and sync it between signed-in devices.

## Run locally

Use Node.js 24, npm, and Java 21 or newer for the Firestore emulator.

```sh
npm ci
npm ci --prefix functions
npm run emulators
```

In another terminal, start Next.js and open `http://127.0.0.1:3000`. Create an email/password account, or use **Continue with Google**: the Auth emulator shows a test account picker. The demo project keeps data in the emulator process, so every run starts empty. Tap **Set up starter foods** to fill Foods.

```sh
NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run dev -- --hostname 127.0.0.1
```

For the installable app, stop the dev emulators, build, and serve the static export with the Hosting emulator at `http://127.0.0.1:5052`:

```sh
NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run build
npm start
```

The static export in `out/` has one entry point. Hash routes pick the view: `#diary` (today), `#diary/2026-12-01`, `#menu`, `#foods`, `#foods/recipes`, `#foods/meals` and `#settings`. The service worker precaches the app shell and the Myanmar fonts. A new worker waits until old tabs close; the app then offers **Update now**.

## Verify

```sh
npm run lint
npx tsc --noEmit
npm test
npx playwright install chromium webkit
NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run build
npx firebase emulators:exec --only auth,firestore,functions,hosting --project demo-sarhmat 'npm run test:rules && GCLOUD_PROJECT=demo-sarhmat npm test --prefix functions && npm run test:e2e'
```

Unit tests cover food math (units, portions, recipes, unknown versus zero, Burmese digits), the diary, the starter pack and the weekly menu. The rules tests check owner-only access, shape and range validation, the deletion lock, and that the starter pack never adds duplicates. The functions tests cover AI access, the menu MCP tools and OAuth, and account export and deletion.

Before the emulator suite, create `functions/.secret.local` as described in [AI food suggestions](#ai-food-suggestions); any test values work. GitHub Actions runs the same checks on every pull request and push to `main` ([.github/workflows/ci.yml](.github/workflows/ci.yml)).

## Data model

Every account lives under `users/{uid}`, with one plain collection per kind of record. Writes are last-write-wins: there are no revisions, write IDs or tombstones. Firestore's persistent offline cache (always on, cleared on sign-out) queues writes while offline. Types are in [src/domain/model.ts](src/domain/model.ts); reads and writes go through [src/data/repo.ts](src/data/repo.ts).

| Path | Holds |
| --- | --- |
| `users/{uid}` | Profile: `language`, `timeZone`, `goals { protein, kcal }`, `hideBreakfast` |
| `users/{uid}/foods/{foodId}` | Ingredients and recipes: names, `type`, `per` (reference amount and unit), `nutrients`, `portions` (grams per household unit), `source`; recipes add `ingredients` and `yield`; `archived` hides a food |
| `users/{uid}/savedMeals/{mealId}` | A name and up to 30 `{ foodId, amount, unit }` items |
| `users/{uid}/logs/{logId}` | One diary entry: local `date`, `meal`, `foodId`, a snapshot of `name`, `amount`, `unit`, `grams` and `nutrients` |
| `users/{uid}/weeks/{monday}` | The weekly menu: `days[date][meal]` is always a list of up to 4 items (a dish name, a food with an amount, or a saved meal), plus a `revision` the chat connector checks |
| `users/{uid}/settings/ai` | Server-written AI status: whether a key or PIN connection exists |
| `users/{uid}/private/*` | Server-only: the sealed Gemini key and PIN access |
| `oauthGrants`, `menuOAuthTokens`, `menuOAuthRequests`, `accountDeletions`, `aiAccessGuard` | Server-only |

A nutrient of `null` means unknown, which is different from zero; totals with an unknown value say so. A log keeps the values it was logged with, so editing a food never changes past days. Saving an ingredient recomputes the recipes that use it.

[firestore.rules](firestore.rules) allows each account to read and write only its own documents and checks required keys, enums, number ranges and list lengths. Anything not matched is server-only. The only index overrides are TTL policies for deletion markers and OAuth records ([firestore.indexes.json](firestore.indexes.json)).

**Starter pack.** A new account has no foods. **Set up starter foods** (Settings, and the empty Diary and Foods screens) writes [src/domain/starter-pack.ts](src/domain/starter-pack.ts) into the account in one batch: everyday USDA-based ingredients, a few recipes and a few saved meals, with fixed `starter-*` IDs. IDs that already exist are skipped, so running it again never duplicates or overwrites anything. After that they are ordinary, editable documents. Keep IDs stable when correcting values. Values come from [USDA FoodData Central](https://fdc.nal.usda.gov/).

## Privacy policy, terms and guide

`/privacy`, `/terms` and `/guide` are static pages in Burmese and English, built from [src/legal/documents.ts](src/legal/documents.ts) and [src/guide/content.ts](src/guide/content.ts). When data handling changes, update the policy text and its `updated` date in the same change. The pages list the account email as the contact, set the minimum age at 13 and name no governing law; review both with a lawyer before launch. The guide quotes on-screen names from [src/i18n/messages.ts](src/i18n/messages.ts), so update it when a button or screen changes. `tests/guide.test.ts` checks both languages keep the same structure.

Hosting sends `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` and a `Permissions-Policy` that turns off camera, microphone, location, payment and USB.

## Deploy to Firebase

The Firebase CLI alias `production` points to `sarhmat-623c8`. Copy `.env.example` to `.env.local` on each build machine and fill in the web API key, project ID and app ID from the project's Firebase web app. Keep the emulator flag `false` for production builds. The app needs the Email/Password and Google sign-in providers and the default Cloud Firestore database. If you serve the app from a custom domain, add it under **Authentication → Settings → Authorized domains**.

After `npx firebase login`, deploy with [scripts/deploy.sh](scripts/deploy.sh). Before changing anything it checks Node 24, project access, `.env.local`, the four server secrets, the chat connector settings and the source tree. It then installs dependencies, runs lint, types and unit tests, and builds. Only then does it deploy Cloud Functions, Firestore rules and indexes, publish Hosting, and check that `/`, `/privacy`, `/terms`, `/guide` and the connector metadata respond.

```sh
npm run deploy -- --setup     # first deploy from a machine: create missing secrets and connector settings
npm run deploy -- --dry-run   # validate everything; changes nothing
npm run deploy                # deploy to the production alias
```

The chat connector settings live in `functions/.env.<project-id>`, which is not committed. If it is missing, the deploy warns that it will switch the ChatGPT/Claude connector off and asks first. `--setup` creates it.

Functions run in Singapore (`asia-southeast1`). If Firebase asks for an Artifact Registry cleanup policy, set one and rerun:

```sh
npx firebase functions:artifacts:setpolicy --location asia-southeast1 --days 30 --project production
```

There are no scheduled Firestore backups. Your copy of the data is the in-app export.

## USDA food search

In the ingredient form, **Search USDA FoodData Central** looks up a name and fills the per-100 g values and source. The callable uses the server secret `USDA_API_KEY`: `npx firebase functions:secrets:set USDA_API_KEY --project production`. For the emulator, add it to `functions/.secret.local`. [FoodData Central API guide](https://fdc.nal.usda.gov/api-guide/)

## AI food suggestions

**Fill with AI** estimates an ingredient from its name; **Fill from recipe text with AI** turns a pasted recipe into ingredients, adding any that are missing. Only the name or recipe text and the language go to Gemini, and people review every estimate before saving.

Each request uses the first that applies:

1. **The account's own Gemini key.** Pasted in **Settings → AI features**, checked with Gemini, encrypted with AES-256-GCM bound to the account and stored in `users/{uid}/private/geminiKey`, which clients can't read. The app shows only its last four characters.
2. **The owner's server key, with the access PIN.** An account that enters the 6-digit PIN can use `GEMINI_API_KEY` for up to 100 requests per UTC day. Five wrong PINs lock that account for 15 minutes; all accounts together get 100 wrong PINs per hour. Changing the PIN revokes earlier PIN connections.
3. **Neither.** The AI buttons point to Settings.

Set all three secrets before deploying. Don't rotate `AI_KEY_ENCRYPTION_KEY` once keys are saved: stored keys become unreadable.

```sh
npx firebase functions:secrets:set GEMINI_API_KEY --project production
openssl rand -base64 32 | npx firebase functions:secrets:set AI_KEY_ENCRYPTION_KEY --project production --data-file -
npx firebase functions:secrets:set AI_ACCESS_PIN --project production   # six digits
```

For local AI testing, put `GEMINI_API_KEY`, `AI_KEY_ENCRYPTION_KEY` (32 random bytes in base64) and `AI_ACCESS_PIN` in `functions/.secret.local` and start Auth, Firestore and Functions together. The callables use `@google/genai` with Gemini 3.5 Flash-Lite and need the Blaze plan.

**Client crashes.** A rendering error shows a reload screen. For signed-in people the error is sent once to `reportClientError`, which logs it for Cloud Error Reporting.

## Weekly menu and chat connector

**Menu** plans one week at a time: a day strip on a phone, columns on a wide screen. Each meal holds up to four items. Edits write the week document directly, so they queue offline like every other write and raise its `revision`. **Log this meal** opens the log sheet with the planned food, saved meal or dish name. The planning time zone comes from the profile.

A Firebase HTTPS function serves MCP at `/mcp` with OAuth authorization-code sign-in and S256 PKCE. Tools: `get_week_menu`, `find_menu_templates` (foods and saved meals with their units) and, when enabled, `update_week_menu`, which takes `expectedRevision` and refuses a stale write, plus `create_ingredient` (nutrients read from USDA by `fdcId`, found with the read tool `search_usda_foods`, or else an AI estimate per 100 g or ml), `create_recipe` (from ingredient foods, nutrition worked out like the app's recipe form) and `create_saved_meal` (food portions). Both refuse a name already in use, so a retried call does not make a duplicate. Every write takes two calls: without `confirmToken` it saves nothing and returns a preview with a single-use token (10 minutes, `menuPreviews`, server-only); only a second call with the same arguments and that token saves.

1. In the chat client's connector settings, start a custom OAuth connection and copy its callback URI. Register manually with client ID `chatgpt` or `claude`, public-client authentication and PKCE. [ChatGPT authentication](https://developers.openai.com/plugins/build/auth) · [Claude custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
2. Set `MENU_PUBLIC_ORIGIN` to the Hosting origin and `MENU_CHATGPT_CALLBACK` and/or `MENU_CLAUDE_CALLBACK` to the copied URIs. Set `MENU_MCP_WRITES=true` to offer the write tool.
3. Enter `<hosting-origin>/mcp` in the chat, sign in, check the email and permissions, then choose **Allow access** or **Allow read access only**. **Settings → Connected apps** disconnects a client.

For the local consent test, put these in `functions/.env.local`, start the emulators with Hosting, and run `SARHMAT_TEST_MENU_OAUTH=true npm run test:e2e`:

```dotenv
MENU_PUBLIC_ORIGIN=http://127.0.0.1:5052
MENU_CHATGPT_CALLBACK=https://chat.example.test/callback
MENU_CLAUDE_CALLBACK=https://second.example.test/callback
MENU_MCP_WRITES=true
```

Grants live in `oauthGrants` and last 30 days; TTL policies remove expired grants, requests and hashed tokens.

## Account export and deletion

**Settings → Account** exports the profile, foods, saved meals, logs, weeks, AI status and connection status as JSON or CSV, read page by page at one server read time. Deleting an account needs a fresh sign-in. A Firestore-triggered worker then removes the `users/{uid}` tree, OAuth grants and tokens, and the Auth user. A server-only deletion marker blocks late writes for 31 days.
