# SarHmat · စားမှတ် — Build prompt for the existing project

Work in the existing project. Implement a Burmese-first food diary for iPhone and Mac using Next.js, TypeScript, Firebase Authentication, Cloud Firestore and an installable offline PWA on Firebase Hosting. Deliver working user flows with persistent data. Complete Tasks 01–10 in order, checking each acceptance example as you go. Task 11 describes a possible future release. Keep it out of the v1 implementation.

The supplied brand asset is “Burmese Rice Bowl Checkmark Logo.png” (စားမှတ်). Use the actual supplied artwork. The primary journey is simple: open the app, record an amount eaten, immediately see today's kcal and grams of protein, and see the same entry on the other device after sync. The owner’s initial protein goal is 130 g/day. Every user can change their own goal.

## Task 01 — Establish what already exists

Inspect project instructions, package manager and lockfile, Next.js router and configuration, Firebase setup, current components, public assets, and working-tree changes. Run the relevant existing checks to establish the baseline. Reuse the repo, dependencies and conventions. Preserve working features and user edits. Work in place, with no nested project or second scaffold. Keep existing Firebase project IDs and deployment targets if configured. Use the Firebase Emulator Suite for local verification when live configuration is unavailable. Document the environment variables actually required. Distinguish emulator results from real-device and live-service checks. Request explicit authorization before publishing a live deployment.

Find the supplied logo in project assets or task attachments. If unavailable, identify the missing asset and allow it to be supplied later. An accessible text wordmark can stand in during development. Never substitute a newly drawn rice bowl and call it the supplied logo.

## Task 02 — Establish the visual design on two real layouts

Design a calm, distinctive food journal. Sample forest green from the bowl, warm yellow from the check and cream from the background. Suggested starting tokens are deep green #07502E, marigold #FFB92E, paper #FFF7E7 and dark ink #183127. Adjust against the artwork and for contrast. Use dark green for primary actions, cream for the page, and yellow sparingly for progress and selection. Use the full logo where legible, and preserve its proportions. For small app icons use a suitable crop of the bowl/check with clear padding. Keep the Burmese wordmark as accessible text wherever image text would be too small.

On iPhone, design Today around one prominent protein figure, one smaller kcal total, a clearly reachable “စားထားတာ ထည့်မယ်” action, and a chronological meal list. On Mac, compose the same screen as two coordinated columns: diary on the left, daily totals and saved meals on the right. Use a bottom sheet for logging on iPhone and a focused side panel or dialog on Mac. Use a simple four-destination navigation for Today, Foods, History and Settings. Keep logging within reach when the phone keyboard is open.

Use a locally available or self-hosted Burmese Unicode font with proven Myanmar shaping, such as Noto Sans Myanmar, with appropriate font licensing. Choose line height after inspecting stacked diacritics. Pair with tabular numerals for changing nutrition values. Use clear spacing, readable type and a restrained surface hierarchy. Avoid oversized ornament, identical cards around every row, low-contrast yellow text, and filler slogans. Provide useful empty, loading, pending-sync, validation and error states in natural Burmese. Support VoiceOver labels, keyboard navigation, visible focus, reduced motion, safe-area insets and comfortably sized touch targets. Verify at 375–390 px and at 1280 px or wider using real Burmese strings, long food names and larger text.

## Task 03 — Build the food catalogue and the calculation engine

Keep the arithmetic in one pure TypeScript domain module. The logger, previews, saved meals, recipe calculator, history and settings examples must use the same functions.

- Each food has a stable ID, Burmese display name, optional English name and aliases, preparation state (raw, cooked or packaged), reference amount and unit, kcal and protein grams at that reference amount, source and revision. Allow manufacturer labels, a documented food composition source, and clearly labelled user estimates. Preserve the distinction between zero and unknown nutrients.
- Bundle a small, usable offline catalogue around cooked rice, cooked chicken breast, lean pork, boiled egg, bread, peanut butter, sugar, cooking oil, canned tuna and milk. Include Burmese aliases and branded variants only when supported by an actual label. Record provenance for released seed values. Recipe names alone cannot establish nutrition for a homemade dish.
- Normalize the eaten amount to the food's reference unit. For each nutrient calculate **reference nutrient × normalized eaten amount ÷ reference amount**. Use the declared kcal and protein independently. Keep precision through aggregation and round only for display.
- Support grams, kilograms, millilitres, litres, pieces, slices, bottles, teaspoons, tablespoons and cups where a conversion is defined. Metric SI relationships are fixed. “One slice = 30 g”, “one bottle = 350 ml” and “one cup of my cooked rice = 160 g” are food-specific portion definitions. Volume-to-mass conversion requires an explicit food-specific equivalence or density. If missing, offer a compatible unit or let the user define the portion. Accept Burmese digits, Latin digits, decimals and common fractions such as ½. Validate non-finite, negative or invalid values and zero divisors.

**Arithmetic fixture.** Bread is 75 kcal and 3 g protein per slice. Peanut butter is 95 kcal and 4 g per 16 g. Sugar is 16 kcal and 0 g per 4 g. Two slices, 8 g peanut butter and 4 g sugar give **213.5 kcal and 8 g protein**. Default display shows **214 kcal, 8 g protein**. A 130 g goal leaves **122 g**. These numbers are test fixtures. A user’s label takes precedence for their own food.

## Task 04 — Make the calculation rules visible and editable in Settings

Create a discoverable **သတ်မှတ်ချက်များ → တွက်နည်းနှင့် ယူနစ်များ** screen. Also link there from a food's calculation details. This is a release requirement.

| Settings section | What the user sees and can change |
|---|---|
| Daily targets | Edit protein goal in g/day, starting at 130, and optionally set or clear a kcal goal. With no kcal goal, show intake alone. Apply goal changes from the selected day forward, with today as the default. |
| Formula and worked example | Show the actual formula in Burmese, numbers substituted with units, the unrounded answer and the displayed answer. Let users select a food and try a quantity without adding a diary entry. |
| Food reference values | Search a food, see the source and raw/cooked state, and edit personal reference amount, basis (per 100 g, per 100 ml, per piece or per labelled serving), kcal and protein. Changing basis should offer a proportional conversion when mathematically defined. A genuine label correction enters new nutrient values explicitly. |
| Household portions | Add or edit equivalents per food, such as grams per cooked rice cup or ml per bottle. Show both sides and units before saving. Mark fixed metric relationships separately so an edit to a household measure cannot redefine a kilogram. |
| Display preferences | Choose kcal and protein decimal precision from a short list and preview the result immediately. Rounding affects presentation only. |
| Revision and reset | Show the built-in value beside the user’s override, a before/after example, Save, Cancel and Restore default. Restoring a default requires confirmation and applies only to that user's override. |

Use structured fields for calculation inputs. Keep the arithmetic itself stable and documented. Each diary entry stores the portion, nutrient values, conversion and revision used at logging time. Personal edits affect future entries. An intentional edit of an old entry's quantity uses its captured basis. Provide an explicit “use current values” action with a before/after preview if the user wants to update that entry. Preserve original food labels and history even when a personal food is later archived. A new log from a saved meal should use the current values and preview the portions before saving.

**Acceptance.** With the test rice at 130 kcal per 100 g, 1 cup at 160 g gives 208 kcal. Change the personal cup to 180 g. The preview and the next entry show 234 kcal, the previously logged cup stays at 208, and a second user's cup remains unchanged. A reset restores the default for future logs. Changing display precision never changes stored nutrition.

## Task 05 — Implement the daily diary and search

Offer breakfast, lunch, dinner and snack with recent foods, search, a serving picker, a numeric keypad and an updating kcal/protein preview. Support add, edit, move between meals and delete with undo or confirmation. On a product missing from search, let the user enter the label and save a personal food without abandoning the current meal. Keep Burmese and English search local for the starter catalogue. For example, “မြေပဲထောပတ်” and “peanut butter” must reach the same food. Present cooked and raw variants distinctly.

Today shows eaten totals, protein target and remaining amount. When the goal is exceeded, display the amount above the goal without a negative “remaining” value. History supports choosing a date, reading that day's totals and recording a forgotten meal for that date. Keep an explicit local diary date on entries so a Bangkok evening meal stays on the selected day when read from another time zone.

## Task 06 — Implement saved meals and homemade recipes

A saved meal groups editable portions, for example bread, peanut butter, sugar, eggs and milk as “ပုံမှန်မနက်စာ”. Reuse it in a few taps and allow one-off changes before logging. Editing today's copy leaves the template intact.

A recipe sums all ingredient nutrients, including oil when entered. Support two yield methods: equal portions, or final cooked weight. For the weight method, calculate **ingredient nutrient total × cooked grams eaten ÷ total cooked yield in grams**. Label raw ingredient weight and cooked yield separately. Validate positive yield. As a fixture, a 600 g cooked batch containing 900 kcal and 60 g protein gives **225 kcal and 15 g protein per 150 g**. Also verify one of four equal portions gives the same result. Save recipes for reuse offline.

## Task 07 — Connect accounts and keep data private

Use Firebase Authentication with email/password for v1 and existing supported login methods if already configured. Scope diary entries, goals, saved meals, recipes and personal food overrides to the signed-in UID. Use Firestore Security Rules to verify ownership, permissible fields and valid numeric data. Keep shared catalogue data read-only to ordinary users. Exercise the rules with two distinct accounts. A user must never be able to read, overwrite or delete another user's diary by guessing a path.

Use a document per independently editable diary item, stable client-generated IDs and atomic writes for related multi-item saves. Derive totals from entries to avoid duplicate or stale counters. Include provenance, diary date, creation and modification metadata and nutrient snapshots. Define user-visible behavior for competing edits to the same entry. Keep it consistent with Firestore’s actual offline conflict semantics. Test sign-out and account switching on a shared Mac. Make pending writes visible before sign-out and keep the next user’s screen isolated from the previous user's data.

## Task 08 — Make offline a complete journey

Configure Firestore persistent local caching on trusted devices. Supply the app manifest, usable icons, HTTPS hosting configuration and a versioned service worker for the shell, necessary fonts and starter food data. Keep authenticated data out of shared HTTP caches. Distinguish the assets cached by the PWA from the documents available in Firestore's local cache. Show when the essential offline resources are ready. Profile creation and the initial offline preparation require connectivity.

After installation and one successful online setup, test a cold launch offline, food search, logging, editing, deleting, meal reuse and calculation settings. A previously uncached cloud search should explain what is available locally. Indicate “ဒီစက်မှာ သိမ်းပြီး” while writes are pending and “Sync ပြီး” only after acknowledgement. Show a recoverable state if persistence is unavailable, storage is full, or the server rejects a queued change. Avoid losing an active draft during a service-worker update. Handle reconnects and retries without duplicating meals. Mac should receive acknowledged iPhone edits on its next connected session and vice versa.

## Task 09 — Verify the product, not just individual screens

Run the repo's formatting, type, build and existing test checks. Add focused tests for the calculations, settings revisions, access rules and sync paths. Use the following scenarios as the release checklist:

1. The breakfast, rice override and recipe fixtures above pass. A half bottle with 160 kcal and 28 g protein per full bottle yields 80 kcal and 14 g. Burmese input “၀.၅” works.
2. A custom serving cannot cross mass and volume without a valid food-specific relationship. Invalid input gives a useful inline Burmese message and preserves the draft.
3. A user can change a goal, a food label and a household portion offline. Old diary snapshots stay intact. Once connected, the Mac shows the same settings and new logs.
4. Two devices add different foods to the same day while offline. Reconnect in reverse order and retry. Both foods appear exactly once. Exercise the documented same-entry conflict behavior, edited entries and offline deletions.
5. Switch accounts and verify private data isolation in the UI and via Firestore rules. Open yesterday’s diary across a midnight/time-zone boundary.
6. Inspect the logo, Myanmar glyphs, short screen heights, large font sizes, keyboard behavior and unsynced states at iPhone and Mac sizes. Verify the app shell opens offline after initial preparation. Record which Safari/iOS checks used a physical device, browser automation, or remain unverified.

## Task 10 — Deliver in the existing repository

Produce a successful static build compatible with Firebase Hosting, including deep links, install icons, app updates and working client-side authentication. Keep SPA navigation and Next.js static export behavior consistent with the existing router. Include concise run, emulator, build and authorized deployment instructions, a description of how to update catalogue data, and how calculation revisions work. Summarize what was implemented, the acceptance checks actually run, and any configuration still needed. Keep production publishing separate from local implementation.

## Task 11 — Future version only · optional Google GenAI

Document a small future integration point at the existing food-search or add-entry boundary. A possible first feature is Burmese text such as “မနက်က ကြက်ဥနှစ်လုံးနဲ့ ပေါင်မုန့်တစ်ချပ် စားတယ်” becoming suggested catalogue entries and quantities. A future online service could use Google GenAI to return structured candidates. Match candidates to known foods, flag uncertain portions and ask the user to confirm them. Only the deterministic v1 calculation engine may compute final diary totals. Future AI requests should be opt-in, send only the required input, use a separately authorized backend or supported secured gateway, and have a manual/offline fallback. No GenAI SDK, model call, credential, billing dependency or inactive AI button is needed for v1.
