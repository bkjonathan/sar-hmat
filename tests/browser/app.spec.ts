import {
  type Browser,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";
import { starterFoods, starterMeals } from "../../src/domain/starter-pack";

const password = "sarhmat-emulator-123";
const ingredientCount = starterFoods.filter(
  (food) => food.type === "ingredient",
).length;
const recipeCount = starterFoods.length - ingredientCount;
const packSize = starterFoods.length + starterMeals.length;

const phone = { width: 375, height: 812 };
const desktop = { width: 1280, height: 850 };

const dialog = (page: Page) => page.getByRole("dialog");
const button = (scope: Page | Locator, name: string | RegExp) =>
  scope.getByRole("button", {
    name,
    exact: typeof name === "string" ? true : undefined,
  });
const toast = (page: Page) => page.locator(".toast");
const entry = (page: Page, food: string) => button(page, `Edit ${food} entry`);
const meal = (page: Page, name: string) =>
  page.locator(`.meal[data-meal="${name}"]`);
const newEmail = (label: string) =>
  `${label}-${crypto.randomUUID()}@example.test`;

// Opens a Select (role="combobox") and picks the option with this value.
async function choose(combobox: Locator, value: string) {
  await combobox.click();
  const page = combobox.page();
  await page
    .getByRole("option")
    .and(page.locator(`[data-value="${value}"]`))
    .click();
  await expect(combobox).toHaveAttribute("aria-expanded", "false");
}

// The install guide opens by itself on a first visit; these tests start past it.
const skipInstallGuide = () =>
  localStorage.setItem("sarhmat-install-suggestion-shown", "yes");

test.beforeEach(async ({ context }) => {
  await context.addInitScript(skipInstallGuide);
});

async function english(page: Page) {
  await page.addInitScript(skipInstallGuide);
  await page.addInitScript(() =>
    localStorage.setItem("sarhmat-language", "en"),
  );
}

async function signUp(page: Page, email: string) {
  await page.goto("/");
  await button(page, "Create a new account").click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await button(page, "Create account").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Diary");
}

async function signIn(page: Page, email: string) {
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await button(page, "Sign in").click();
}

async function tab(page: Page, name: string) {
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name, exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
}

async function addStarterPack(page: Page, from: Locator, added: number) {
  await button(from, "Set up starter foods").click();
  await expect(dialog(page)).toContainText(
    `This adds ${starterFoods.length} foods and recipes and ${starterMeals.length} saved meals`,
  );
  await button(dialog(page), "Add them").click();
  await expect(toast(page)).toContainText(
    `Added ${added}, skipped ${packSize - added}`,
  );
}

/** Logs a food found by search, in an amount and unit, to a meal. */
async function logFood(
  page: Page,
  mealName: string,
  query: string,
  food: string,
  amount: string,
  unit: string,
) {
  await button(page, `Log ${mealName}`).click();
  await dialog(page).getByRole("searchbox").fill(query);
  await button(dialog(page), food).click();
  await dialog(page).getByLabel("Amount", { exact: true }).fill(amount);
  await choose(dialog(page).getByLabel("Unit", { exact: true }), unit);
  await button(dialog(page), "Save entry").click();
  await expect(dialog(page)).toBeHidden();
}

async function noSideScroll(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}

async function localToday(page: Page) {
  return page.evaluate(() => {
    const day = new Date();
    return [
      day.getFullYear(),
      String(day.getMonth() + 1).padStart(2, "0"),
      String(day.getDate()).padStart(2, "0"),
    ].join("-");
  });
}

for (const [size, viewport] of [
  ["375 px", phone],
  ["1280 px", desktop],
] as const) {
  test.describe(size, () => {
    test.use({ viewport });

    test("a new account starts empty, the starter pack fills Foods, and a food is logged", async ({
      page,
    }) => {
      await english(page);
      await signUp(page, newEmail("start"));

      // Empty: no foods, no saved meals, nothing logged.
      const starterCard = page.locator(".starter-card");
      await expect(starterCard).toContainText("Your food list is empty");
      for (const name of ["breakfast", "lunch", "dinner", "snack"])
        await expect(meal(page, name)).toContainText("No food logged yet");
      await expect(page.locator(".day-totals")).toContainText("0 kcal");
      await noSideScroll(page);

      await tab(page, "Foods");
      await expect(page.getByText("Nothing here yet")).toBeVisible();
      await page.getByRole("link", { name: "Saved meals" }).click();
      await expect(page.getByText("No saved meals yet")).toBeVisible();
      await noSideScroll(page);

      // The empty state's button writes the whole pack.
      await addStarterPack(page, starterCard, packSize);
      await expect(starterCard).toBeHidden();
      await expect(page.locator(".food-results li")).toHaveCount(
        starterMeals.length,
      );
      await expect(page.locator(".food-results")).toContainText(
        "Bread and egg breakfast",
      );
      await page.getByRole("link", { name: "Recipes" }).click();
      await expect(page.locator(".food-results li")).toHaveCount(recipeCount);
      await expect(page.locator(".food-results")).toContainText("Mohinga");
      await page.getByRole("link", { name: "Ingredients" }).click();
      await expect(page.locator(".food-results li")).toHaveCount(
        ingredientCount,
      );
      await expect(page.locator(".food-results")).toContainText(
        "Cooked white rice",
      );
      await noSideScroll(page);

      // Running it again from Settings adds nothing.
      await tab(page, "Settings");
      await addStarterPack(page, page.locator("main"), 0);
      await tab(page, "Foods");
      await expect(page.locator(".food-results li")).toHaveCount(
        ingredientCount,
      );

      // Log a food: + on the meal, search, amount and unit, live preview, save.
      await tab(page, "Diary");
      await button(page, "Log Lunch").click();
      await dialog(page).getByRole("searchbox").fill("rice");
      await button(dialog(page), "Cooked white rice").click();
      await dialog(page).getByLabel("Amount", { exact: true }).fill("1");
      await choose(dialog(page).getByLabel("Unit", { exact: true }), "cup");
      await expect(dialog(page).locator(".callout")).toHaveText(
        "205 kcal · 4 g protein",
      );
      await noSideScroll(page);
      await button(dialog(page), "Save entry").click();
      await expect(dialog(page)).toBeHidden();
      await expect(toast(page)).toContainText(
        "Cooked white rice logged to Lunch",
      );
      await expect(entry(page, "Cooked white rice")).toContainText("205 kcal");
      await expect(page.locator(".day-totals")).toContainText("205");

      // Undo takes it back.
      await button(toast(page), "Undo").click();
      await expect(entry(page, "Cooked white rice")).toHaveCount(0);

      await logFood(page, "Lunch", "rice", "Cooked white rice", "1", "cup");
      await expect(entry(page, "Cooked white rice")).toHaveCount(1);

      // A repeat food is three taps: +, the recent food, save.
      await button(page, "Log Dinner").click();
      const recent = dialog(page).locator("section", {
        has: page.getByRole("heading", { name: "Recently logged" }),
      });
      await button(recent, "Cooked white rice").click();
      await button(dialog(page), "Save entry").click();
      await expect(
        meal(page, "dinner").getByRole("button", {
          name: "Edit Cooked white rice entry",
        }),
      ).toHaveCount(1);

      await page.reload();
      await expect(entry(page, "Cooked white rice")).toHaveCount(2);
      await expect(page.locator(".day-totals")).toContainText("411 kcal");
    });
  });
}

test("Burmese is the default, and Google sign-in confirms deletion with Google", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === "webkit",
    "The Auth emulator's Google picker drops clicks in WebKit.",
  );
  await page.goto("/");
  const popup = page.waitForEvent("popup");
  await button(page, "Google နဲ့ ဆက်သွားမယ်").click();
  const picker = await popup;
  // A click before the picker's script runs is lost, so retry until it opens.
  const generate = picker.getByRole("button", {
    name: /auto-generate user information/i,
  });
  await expect(async () => {
    if (!(await generate.isVisible()))
      await picker.getByRole("button", { name: /add new account/i }).click();
    await expect(generate).toBeVisible({ timeout: 2000 });
  }).toPass();
  await generate.click();
  await picker.getByRole("button", { name: /sign in with google/i }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("နေ့စဉ်မှတ်တမ်း");
  await expect(
    button(page.locator(".starter-card"), "အခြေခံ အစားအစာများ ထည့်မယ်"),
  ).toBeVisible();
  await expect(page.locator(".sync-status")).toHaveCount(0);

  await page.evaluate(() => {
    window.location.hash = "settings";
  });
  await expect(button(page, "စကားဝှက် ပြန်သတ်မှတ်မယ်")).toHaveCount(0);
  await button(page, "အကောင့်ဖျက်မယ်").click();
  await expect(page.getByLabel("စကားဝှက်")).toHaveCount(0);
  await expect(button(page, "Google နဲ့ အတည်ပြုပြီး ဖျက်မယ်")).toBeEnabled();
});

test("a saved meal logs all its items, and editing and deleting can be undone", async ({
  page,
}) => {
  await english(page);
  await page.setViewportSize(phone);
  await signUp(page, newEmail("saved"));
  await addStarterPack(page, page.locator(".starter-card"), packSize);

  await button(page, "Log Breakfast").click();
  await button(dialog(page), "Bread and egg breakfast").click();
  await button(dialog(page), "Log 3 items").click();
  await expect(dialog(page)).toBeHidden();
  const breakfast = meal(page, "breakfast");
  await expect(breakfast.locator(".entry-list li")).toHaveCount(3);
  await expect(entry(page, "Hard-boiled egg")).toContainText("1 Piece");

  await entry(page, "Hard-boiled egg").click();
  await dialog(page).getByLabel("Amount", { exact: true }).fill("2");
  await button(dialog(page), "Save entry").click();
  await expect(toast(page)).toContainText("Hard-boiled egg updated");
  await expect(entry(page, "Hard-boiled egg")).toContainText("2 Piece");
  await button(toast(page), "Undo").click();
  await expect(entry(page, "Hard-boiled egg")).toContainText("1 Piece");

  await entry(page, "Hard-boiled egg").click();
  await button(dialog(page), "Delete").click();
  await expect(toast(page)).toContainText("Hard-boiled egg deleted");
  await expect(entry(page, "Hard-boiled egg")).toHaveCount(0);
  await button(toast(page), "Undo").click();
  await expect(entry(page, "Hard-boiled egg")).toHaveCount(1);

  // The date arrows move through the diary; another day is empty.
  await button(page, "Previous day").click();
  await expect(page.locator(".date-label")).not.toContainText("Today");
  await expect(breakfast).toContainText("No food logged yet");
  await expect(button(page, "Next day")).toBeEnabled();
  await button(page, "Next day").click();
  await expect(page.locator(".date-label")).toContainText("Today");
  await expect(button(page, "Next day")).toBeDisabled();
  await expect(breakfast.locator(".entry-list li")).toHaveCount(3);
});

test("goals and language follow the account to a second device", async ({
  browser,
  baseURL,
}) => {
  const email = newEmail("goals");
  const first = await browser.newContext({ baseURL, viewport: desktop });
  const second = await browser.newContext({ baseURL, viewport: phone });
  try {
    const page = await first.newPage();
    await english(page);
    await signUp(page, email);
    await expect(
      page.getByRole("link", { name: "Set daily goals" }),
    ).toBeVisible();
    await tab(page, "Settings");
    await page.getByLabel("Daily protein (g)").fill("60");
    await page.getByLabel("Daily calories (kcal)").fill("1800");
    await button(page, "Save goals").click();
    await expect(page.getByText("Goals saved")).toBeVisible();
    await page.getByRole("radio", { name: "မြန်မာ" }).check();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("ဆက်တင်");

    const other = await second.newPage();
    await other.addInitScript(skipInstallGuide);
    await other.goto("/");
    await other.getByLabel("အီးမေးလ်").fill(email);
    await other.getByLabel("စကားဝှက်", { exact: true }).fill(password);
    await button(other, "အကောင့် ဝင်မယ်").click();
    await expect(other.getByRole("heading", { level: 1 })).toHaveText(
      "နေ့စဉ်မှတ်တမ်း",
    );
    await expect(other.locator(".day-totals")).toContainText("/ 1,800");
    await expect(other.locator(".day-totals")).toContainText("/ 60");
  } finally {
    await first.close();
    await second.close();
  }
});

test("the weekly menu plans a dish and a food, and logs from the plan", async ({
  page,
}) => {
  await english(page);
  await page.setViewportSize(phone);
  await signUp(page, newEmail("menu"));
  await addStarterPack(page, page.locator(".starter-card"), packSize);
  const today = await localToday(page);

  await tab(page, "Menu");
  await button(page, `Edit slot · ${today} · Lunch`).click();
  await choose(
    dialog(page).getByLabel("What to plan", { exact: true }),
    "dish",
  );
  await dialog(page).getByLabel("Dish name").fill("Shan noodles at the stall");
  await button(dialog(page), "Save").click();
  await expect(
    button(page, `Edit slot · ${today} · Lunch · Shan noodles at the stall`),
  ).toBeVisible();

  await button(page, `Edit slot · ${today} · Dinner`).click();
  await choose(
    dialog(page).getByLabel("What to plan", { exact: true }),
    "food/starter-rice-cooked",
  );
  await dialog(page).getByLabel("Amount", { exact: true }).fill("1");
  await choose(dialog(page).getByLabel("Unit", { exact: true }), "cup");
  await expect(dialog(page).locator(".callout")).toContainText("205 kcal");
  await button(dialog(page), "Save").click();
  await expect(dialog(page)).toBeHidden();
  await expect(
    button(page, `Edit slot · ${today} · Dinner · Cooked white rice`),
  ).toBeVisible();
  await noSideScroll(page);

  await page.reload();
  await button(
    page,
    `Log this meal · Cooked white rice · Dinner · ${today}`,
  ).click();
  await expect(dialog(page).getByLabel("Amount", { exact: true })).toHaveValue(
    "1",
  );
  await expect(dialog(page).locator(".callout")).toContainText("205 kcal");
  await button(dialog(page), "Save entry").click();
  await expect(dialog(page)).toBeHidden();

  await tab(page, "Diary");
  await expect(
    meal(page, "dinner").getByRole("button", {
      name: "Edit Cooked white rice entry",
    }),
  ).toHaveCount(1);
});

test("offline, a banner shows and logged food syncs on reconnect", async ({
  browser,
  baseURL,
}) => {
  const email = newEmail("offline");
  const context = await browser.newContext({ baseURL, viewport: phone });
  try {
    const page = await context.newPage();
    await english(page);
    await signUp(page, email);
    await addStarterPack(page, page.locator(".starter-card"), packSize);
    await expect(page.locator(".status-banner")).toHaveCount(0);

    await context.setOffline(true);
    await expect(page.locator(".status-banner")).toContainText(
      "You're offline",
    );
    await logFood(page, "Snack", "banana", "Banana", "1", "piece");
    await expect(entry(page, "Banana")).toContainText("105 kcal");

    await context.setOffline(false);
    await expect(page.locator(".status-banner")).toHaveCount(0);

    // A fresh device sees the entry, so the queued write reached the server.
    await expectEntryElsewhere(browser, baseURL, email, "Banana");
  } finally {
    await context.close();
  }
});

async function expectEntryElsewhere(
  browser: Browser,
  baseURL: string | undefined,
  email: string,
  food: string,
) {
  const context = await browser.newContext({ baseURL, viewport: desktop });
  try {
    const page = await context.newPage();
    await english(page);
    await signIn(page, email);
    await expect(entry(page, food)).toHaveCount(1);
  } finally {
    await context.close();
  }
}

test("the connector consent page links the signed-in account and can disconnect it", async ({
  page,
  baseURL,
}) => {
  test.skip(
    process.env.SARHMAT_TEST_MENU_OAUTH !== "true",
    "Requires local Hosting with the test callback registered.",
  );
  const origin = new URL(baseURL ?? "http://127.0.0.1:5052").origin;
  expect(new URL(origin).hostname).toBe("127.0.0.1");
  const callback = "https://chat.example.test/callback";
  await page.route(`${callback}**`, (route) =>
    route.fulfill({ contentType: "text/plain", body: "Local test callback" }),
  );
  await english(page);
  await signUp(page, newEmail("consent"));
  const verifier = crypto.randomUUID() + crypto.randomUUID();
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );
  const params = new URLSearchParams({
    client_id: "chatgpt",
    redirect_uri: callback,
    response_type: "code",
    state: "browser-test",
    code_challenge: Buffer.from(digest).toString("base64url"),
    code_challenge_method: "S256",
    resource: `${origin}/mcp`,
  });
  await page.goto(`${origin}/authorize?${params}`);
  await expect(dialog(page)).toContainText("ChatGPT");
  await button(dialog(page), "Allow read access only").click();
  await page.waitForURL(`${callback}**`);
  const code = new URL(page.url()).searchParams.get("code");
  expect(code).toBeTruthy();
  const token = await page.request.post(`${origin}/token`, {
    form: {
      grant_type: "authorization_code",
      client_id: "chatgpt",
      code: code ?? "",
      code_verifier: verifier,
      redirect_uri: callback,
      resource: `${origin}/mcp`,
    },
  });
  expect(token.status()).toBe(200);
  const grant = await token.json();
  expect(grant.scope).not.toContain("menu:write");
  const tools = await page.request.post(`${origin}/mcp`, {
    headers: {
      Authorization: `Bearer ${grant.access_token}`,
      Accept: "application/json, text/event-stream",
    },
    data: { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
  });
  expect(tools.status()).toBe(200);
  expect(
    (await tools.json()).result.tools.map(
      (tool: { name: string }) => tool.name,
    ),
  ).toEqual(["get_week_menu", "find_menu_templates"]);
  await page.goto(`${origin}/#settings`);
  await button(page, "Disconnect ChatGPT").click();
  await expect(button(page, "Disconnect ChatGPT")).toBeHidden();
  const revoked = await page.request.post(`${origin}/mcp`, {
    headers: { Authorization: `Bearer ${grant.access_token}` },
  });
  expect(revoked.status()).toBe(401);
});
