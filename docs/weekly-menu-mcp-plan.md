# Weekly menu planning from ChatGPT and Claude

**Outcome.** A person can plan meals in Burmese or English in either chat, save the agreed menu to their Sar Hmat account, and open the same week in Sar Hmat or the other assistant. Firestore holds the saved menu. The conversation can end without losing it.

## Implementation status

The local implementation includes the weekly editor, Firestore transactions, all three MCP tools and a Firebase-backed authorization flow using the official MCP SDK. The connector supports pre-registered public clients with PKCE and an exact callback URI per assistant. The app can revoke either connection independently. Setup and emulator checks are in the [README](../README.md#weekly-menus).

The production project has been identified. A real-account trial still needs the exact ChatGPT and Claude callbacks, a release to an approved HTTPS environment and a walkthrough in both clients. Emulator tests use local client registrations and disposable accounts.

## A week in use

1. On Wednesday, December 2, 2026, the user asks in ChatGPT, “Plan lunch and dinner for the rest of this week using my recipes. Leave Friday dinner open.”
2. ChatGPT reads the menu for November 30–December 6 and looks up the user's recipes. It shows a dated draft for Wednesday through Sunday. Existing meals remain in place unless the request calls for a change. Friday dinner stays open. If that slot is already occupied, the draft shows the proposed removal.
3. The user changes Saturday lunch, then says “Save it.” The connector applies the agreed changes together and returns the dates and meals actually saved. Sar Hmat shows the same week.
4. Later, in Claude, the user asks to swap two dinners. Claude reads the latest week, shows the swap, and saves it on confirmation. If the week changed during review, it fetches the new version and shows the revised proposal.
5. When the user eats a planned meal, they can open it in Sar Hmat, check the actual portion, and log it. Only saving the diary entry changes consumed calories and protein.

## Design choices for the first release

| Area | Proposed behavior |
| --- | --- |
| Calendar | Use Monday through Sunday and the account's planning time zone. Suggest the device's IANA time zone on first setup and let the user change it. Show the date range in every preview. Store local calendar dates so travel leaves existing menus on their original dates. |
| Contents | Use the existing breakfast, lunch, dinner and snack slots. Each slot can hold a saved meal, a recipe with a portion, or a named dish such as “dinner out.” An empty slot means open. A named dish needs a food and portion before it can become a diary entry. |
| Ownership | Keep one menu per account per week. Link each assistant to the existing Firebase account. Both clients read and update the same record. |
| Review | Draft in the chat. Show additions, replacements and removals before saving. A follow-up during drafting edits the proposal. A successful server response establishes that the menu was saved. |
| App experience | Ship a Burmese/English week view with direct edits and an explicit action to log a meal. Allow cached viewing on trusted devices and require connectivity to edit the menu for the first release. |

## Work breakdown

### 1. Prove the connection in both clients

- [ ] Check the intended ChatGPT and Claude accounts for custom connector installation, workspace permissions, supported devices and write-tool availability. Record which surfaces support the complete flow.
- [ ] Use a private test account and a reachable HTTPS staging endpoint. Exercise MCP tool discovery, sign-in, a read and a confirmed write to a disposable test menu from each client.
- [ ] Select a supported OAuth authorization service or library that can bind a grant to an existing Firebase UID. Verify the mapping through sign-in, disconnect and reconnect. Record the chosen client-registration method for each assistant.

**Acceptance.** Create a test menu from one chat and read it from the other under the same test account. Record any account or device limitation before committing to a launch surface. [ChatGPT connection testing](https://developers.openai.com/plugins/deploy/connect-chatgpt) · [Claude custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) · [MCP authorization](https://modelcontextprotocol.io/specification/latest/basic/authorization)

### 2. Define the weekly menu model

- [x] Reuse meal slots and calendar-date conventions from `src/domain/journal.ts` and template types from `src/domain/plans.ts`. Define a week key, a date/slot key, and the three allowed slot contents. Reuse the existing quantity type for recipe portions. A saved meal initially uses its stored portions.
- [x] Add week-boundary and patch operations for setting, clearing and swapping slots within one week. Distinguish an omitted slot from an explicit removal. Validate real dates, membership in the selected week, allowed units, positive quantities and bounded text.
- [x] Store a display name alongside each template reference. If a recipe is renamed or removed, the menu remains readable. Resolve the current template when preparing to log and let the user select a replacement if it is unavailable.

**Acceptance.** Unit cases cover the example week, Sunday/Monday rollover, a week spanning two years, local midnight, an intentionally blank dinner and a swap that preserves unrelated slots.

### 3. Persist one consistent menu per week

- [x] Add a dedicated Firestore collection at `users/{uid}/weeklyMenus/{weekStart}`. Store the week start, slots, schema version, integer revision and server update time. An absent document reads as an empty week at revision zero. Save the planning time zone in account settings.
- [x] Add one server-side write operation for the app and connector. It takes the expected revision, a bounded list of explicit changes and a request ID. Validate referenced templates against the user's live meal/recipe records, including journal deletion markers.
- [x] Use a Firestore transaction to check the revision, apply all changes, increment the revision and record the result for retry. Bind the receipt to account, week, request ID and payload. Return the original result on an identical retry and a conflict on a stale edit. Keep an emptied week's revision so older drafts stay detectable.
- [x] Add owner-only reads for the app and route writes through the validated service. Tie every server read and write to the verified account. Give the client no direct access to server receipts. Existing accounts can start with an empty week without a migration.

**Acceptance.** Emulator tests prove account isolation, atomic swaps, safe retries after a lost response, conflicting edits from two clients and a first save for an existing diary user.

### 4. Add the weekly menu to Sar Hmat

- [x] Add a Week menu view to the existing hash navigation in `src/components/journal.tsx`. Show the date range, today, seven days, open slots and week navigation. Add Burmese and English labels and date formatting.
- [x] Load the selected week with the signed-in account and subscribe to acknowledged changes. Use the shared write operation for app edits. Show actionable states for loading, empty, offline, failed save and changed-since-open.
- [x] Let the user add, replace, clear or swap a slot. Reuse the saved meal and recipe pickers where appropriate. Open the existing diary logger with date, meal and proposed items on “Log this meal.” Let the user adjust quantities before saving. Handle named dishes and unavailable templates through food selection.
- [x] Apply existing trusted/shared device cache and sign-out behavior to menus. Show cached data as offline and distinguish a never-loaded week from a known empty week.

**Acceptance.** On phone and desktop, a chat save appears in the open week. Opening or editing that week leaves diary totals unchanged. Logging a meal creates entries with the reviewed portions through the normal diary flow.

### 5. Authorize and expose the MCP tools

- [ ] Host a remote MCP endpoint using Streamable HTTP in the Firebase Functions backend. Configure HTTPS routing and OAuth discovery independently of the static Next.js export. Reuse the staging approach validated in task 1.
- [x] Implement sign-in and consent for reading menus, reading planning templates and changing menus. Verify token issuer, audience, expiry, scopes and account binding for each tool. Support disconnect and grant revocation. Derive the UID exclusively from the verified identity. Server-side Admin SDK calls must enforce ownership because they bypass Firestore client rules.
- [x] Implement the tools below over the same menu service as the app. Publish typed input/output schemas, bounded payloads, read/write annotations and errors the assistant can act on. Keep food names and menu text as data in tool responses.

| Tool | Input and result |
| --- | --- |
| `get_week_menu` | Accept “current week” or an explicit local week start. Resolve it using the account's planning time zone and return today, date range, dated slots and revision. If the time zone is unset, direct the user to set it in Sar Hmat. |
| `find_menu_templates` | Search or browse the signed-in user's saved meals and recipes. Return paginated matches with stable IDs, names, kinds and enough portion or yield information to plan a serving. |
| `update_week_menu` | Accept week start, expected revision, request ID and the reviewed slot changes. Apply one transaction and return the saved revision and changed slots. On conflict, identify the week to reload. |

- [x] Give both clients examples covering a Burmese draft, a partial-week edit, a removal and a swap. If a name matches multiple recipes, ask the user to choose. After a timeout, retry the identical request. After a conflict, re-read and review the new proposal before writing.

**Acceptance.** Either assistant can complete the example conversation. A read-only grant can draft a plan. Saving requires a write grant, and a revoked grant loses access. The exposed tools operate only on menus and planning templates.

### 6. Verify and release

- [x] Add menu unit cases to the explicit `npm test` file list. Extend Firestore rules and backend emulator tests for cross-account reads, missing scopes, deleted references, replayed requests and concurrent saves. Exercise the Functions emulator alongside Auth and Firestore.
- [ ] Extend Playwright coverage for Burmese/English rendering, mobile layout, keyboard navigation, cross-device refresh, cached viewing, account switching and the handoff to diary logging. Run lint, type checking, build and the existing diary regression suite.
- [ ] Run a two-client staging walkthrough with one test user. Draft and cancel, save from ChatGPT, swap from Claude, open the app, then log one meal. Repeat with two separate accounts and check that each sees only its own menu.
- [ ] Document account linking and disconnect for the verified clients. Roll out to a private pilot, monitor counts of saves, conflicts and authorization failures, and keep tokens, prompts and menu contents out of logs. Provide a switch to disable connector writes while retaining access to saved menus in Sar Hmat.

**Release criterion.** The user can complete the example week end to end in both supported chat clients, see the same saved data after reopening Sar Hmat, and recover from a stale draft without losing another edit.

## Delivery order

Start with the two-client feasibility check. Build and test the domain model and Firestore transaction next. Once those contracts are stable, the app view and the authenticated MCP tools can proceed independently. Finish with the shared staging walkthrough before enabling real-account writes.
