import { readFile } from "node:fs/promises";
import {
  type APIRequestContext,
  type BrowserContext,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";

const password = "sarhmat-emulator-123";
const checkpoint = "ဒီစက်မှာ သိမ်းပြီး · အင်တာနက်ရရင် တင်ပါမယ်";
const synced = "အားလုံး သိမ်းပြီး";

const foodNames = {
  rice: "ထမင်းဖြူ",
  egg: "ကြက်ဥပြုတ်",
  butter: "မြေပဲထောပတ်",
  wheat: "ဂျုံပေါင်မုန့်",
};

const dialog = (page: Page) => page.getByRole("dialog");
// Opens a Select (role="combobox") and picks an option by value, position or locator.
async function choose(
  combobox: Locator,
  option: string | { index: number } | Locator,
) {
  await combobox.click();
  const options = combobox.page().getByRole("option");
  await (typeof option === "string"
    ? options.and(combobox.page().locator(`[data-value="${option}"]`))
    : "index" in option
      ? options.nth(option.index)
      : option
  ).click();
  await expect(combobox).toHaveAttribute("aria-expanded", "false");
}
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const dialogButton = (page: Page, name: string) =>
  dialog(page).getByRole("button", { name, exact: true });
const selectFood = (page: Page, name: string) =>
  dialog(page)
    .getByRole("button", { name: new RegExp(`^${name}`) })
    .click();
const entry = (page: Page, name: string) =>
  page.getByRole("button", { name: `${name} ပြင်မယ်`, exact: true });

async function authenticate(
  page: Page,
  email: string,
  create: boolean,
  trusted = true,
) {
  await page.goto("/");
  if (create) await button(page, "အကောင့် အသစ်ဖွင့်မယ်").click();
  await page.getByLabel("အီးမေးလ်").fill(email);
  await page.getByLabel("စကားဝှက်").fill(password);
  if (trusted) await page.getByRole("checkbox").check();
  await button(page, create ? "အကောင့် ဖွင့်မယ်" : "အကောင့် ဝင်မယ်").click();
  await expect(page.locator(".sync-status")).toHaveText(synced);
}

// AI stays off until an account saves a Gemini key or enters the access PIN.
// Mark the account as having a key; the AI callables themselves are stubbed.
async function enableAi(request: APIRequestContext, email: string) {
  const auth = await request.post(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-sarhmat",
    { data: { email, password, returnSecureToken: true } },
  );
  expect(auth.ok()).toBeTruthy();
  const { localId } = await auth.json();
  const response = await request.patch(
    `http://127.0.0.1:8080/v1/projects/demo-sarhmat/databases/(default)/documents/users/${localId}/settings/ai`,
    {
      headers: { Authorization: "Bearer owner" },
      data: {
        fields: {
          ownKey: { booleanValue: true },
          keyHint: { stringValue: "test" },
        },
      },
    },
  );
  expect(response.ok()).toBeTruthy();
}

async function navigate(page: Page, hash: string) {
  await page.evaluate((target) => {
    window.location.hash = target;
  }, hash);
}

async function readyForOffline(page: Page) {
  await navigate(page, "settings");
  await expect(
    page.getByText("အင်တာနက်မရှိလည်း အက်ပ် ဖွင့်လို့ရပါတယ်", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("အင်တာနက်မရှိလည်း မှတ်တမ်း ကြည့်လို့ရပါတယ်", { exact: true }),
  ).toBeVisible();
}

async function logFood(
  page: Page,
  name: string,
  query: string,
  amount: string,
  unit: string,
) {
  await button(page, "စားထားတာ ထည့်မယ်").click();
  await dialog(page).getByRole("searchbox").fill(query);
  await selectFood(page, name);
  await dialog(page).getByLabel("ပမာဏ", { exact: true }).fill(amount);
  await choose(dialog(page).getByLabel("ယူနစ်", { exact: true }), unit);
  await dialogButton(page, "မှတ်တမ်း သိမ်းမယ်").click();
  await expect(dialog(page)).toBeHidden();
}

async function riceCup(page: Page, grams: string, label?: string) {
  await navigate(page, "calculations/rice-cooked");
  await button(page, "အညွှန်းတန်ဖိုးနဲ့ အတိုင်းအတာ ပြင်မယ်").click();
  if (label) {
    await page.getByLabel("ကယ်လိုရီ (kcal)", { exact: true }).fill(label);
    await choose(page.getByLabel(/အချက်အလက် ရင်းမြစ်/), "label");
    await page.getByLabel("ရင်းမြစ် အသေးစိတ်").fill("Emulator fixture label");
  }
  await page.getByLabel(/1 ခွက် နဲ့ ညီမျှတဲ့ ပမာဏ/).fill(grams);
  await button(page, "အချိုး ထည့်မယ်").click();
  await button(page, "သိမ်းမယ်").click();
  await expect(button(page, "အညွှန်းတန်ဖိုးနဲ့ အတိုင်းအတာ ပြင်မယ်")).toBeVisible();
}

async function assertPending(page: Page) {
  await expect(page.locator(".sync-status")).toHaveText(checkpoint);
}

async function reconnect(context: BrowserContext, page: Page) {
  await context.setOffline(false);
  await expect(page.locator(".sync-status")).toHaveText(synced);
}

// The Auth emulator serves a fake Google account picker in the popup.
async function signInWithGoogle(page: Page) {
  await page.goto("/");
  await page.getByRole("checkbox").check();
  const popup = page.waitForEvent("popup");
  await button(page, "Google နဲ့ ဆက်သွားမယ်").click();
  const picker = await popup;
  await picker.getByRole("button", { name: /add new account/i }).click();
  await picker
    .getByRole("button", { name: /auto-generate user information/i })
    .click();
  await picker.getByRole("button", { name: /sign in with google/i }).click();
  await expect(page.getByRole("heading", { name: "အကောင့် ဝင်မယ်" })).toBeHidden();
}

test("Google sign-in opens the journal and confirms deletion with Google", async ({
  page,
}) => {
  await signInWithGoogle(page);
  await expect(page.locator(".sync-status")).toHaveText(synced);
  await navigate(page, "settings");
  await expect(button(page, "အကောင့်ဖျက်မယ်")).toBeVisible();
  await expect(button(page, "စကားဝှက် ပြန်သတ်မှတ်မယ်")).toHaveCount(0);
  await button(page, "အကောင့်ဖျက်မယ်").click();
  await expect(page.getByLabel("စကားဝှက်")).toHaveCount(0);
  await expect(button(page, "Google နဲ့ အတည်ပြုပြီး ဖျက်မယ်")).toBeEnabled();
});

test("a signed-in refresh loads the journal without rendering the account card", async ({
  page,
}) => {
  await authenticate(
    page,
    `refresh-${crypto.randomUUID()}@example.test`,
    true,
    false,
  );

  const response = await page.reload();
  const html = await response?.text();
  expect(html).toContain('class="launch-splash"');
  expect(html).not.toContain('class="account-card"');
  await expect(page.locator(".sync-status")).toHaveText(synced);
});

test("an earlier meal repeats in one tap, and logging and deleting can be undone", async ({
  page,
}) => {
  await authenticate(page, `undo-${crypto.randomUUID()}@example.test`, true);
  const yesterday = await page.evaluate(() => {
    const day = new Date();
    day.setDate(day.getDate() - 1);
    return [
      day.getFullYear(),
      String(day.getMonth() + 1).padStart(2, "0"),
      String(day.getDate()).padStart(2, "0"),
    ].join("-");
  });
  const toast = page.locator(".toast");

  await navigate(page, `history/${yesterday}`);
  await logFood(page, foodNames.egg, "egg", "1", "piece");
  await navigate(page, "today");
  await expect(entry(page, foodNames.egg)).toHaveCount(0);
  await button(page, "မနေ့ကအတိုင်း ထပ်ထည့်မယ် (1)").click();
  await expect(entry(page, foodNames.egg)).toHaveCount(1);
  await expect(toast).toContainText("1 ခု ထည့်ပြီး");
  await expect(button(page, "မနေ့ကအတိုင်း ထပ်ထည့်မယ် (1)")).toHaveCount(0);

  await logFood(page, foodNames.rice, "rice", "100", "g");
  await expect(toast).toContainText(foodNames.rice);
  await button(page, "ပြန်ယူမယ်").click();
  await expect(entry(page, foodNames.rice)).toHaveCount(0);
  await expect(toast).toHaveCount(0);

  await logFood(page, foodNames.rice, "rice", "100", "g");
  await entry(page, foodNames.rice).click();
  await dialogButton(page, "ဖျက်မယ်").click();
  await expect(entry(page, foodNames.rice)).toHaveCount(0);
  await button(page, "ပြန်ယူမယ်").click();
  await expect(entry(page, foodNames.rice)).toContainText("130 kcal");
  await expect(page.locator(".sync-status")).toHaveText(synced);
  await page.reload();
  await expect(entry(page, foodNames.rice)).toContainText("130 kcal");
  await expect(entry(page, foodNames.egg)).toHaveCount(1);
});

test("the logger prefills an editable food and logs a converted serving", async ({
  page,
  request,
}) => {
  const email = `food-ai-${crypto.randomUUID()}@example.test`;
  await authenticate(page, email, true);
  await enableAi(request, email);
  await page.evaluate(() => {
    const fetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      if (typeof input !== "string" || !input.endsWith("/suggestFood")) {
        return fetch(input, init);
      }
      const { data } = JSON.parse(String(init?.body));
      if (
        data?.name !== "Coconut milk" ||
        !new Headers(init?.headers).has("authorization")
      ) {
        return Response.json(
          { error: { status: "INVALID_ARGUMENT" } },
          { status: 400 },
        );
      }
      return Response.json({
        result: {
          name: "အုန်းနို့",
          english: "Coconut milk",
          preparation: "packaged",
          reference: { amount: 100, unit: "ml" },
          nutrients: { kcal: 109, protein: 2 },
          portions: { cup: { amount: 240, unit: "ml" } },
          gramsPerMl: 1.01,
        },
      });
    };
  });

  await button(page, "စားထားတာ ထည့်မယ်").click();
  await dialogButton(page, "အစားအစာ အသစ် ထည့်မယ်").click();
  const fill = dialogButton(page, "AI နဲ့ ဖြည့်မယ်");
  await expect(fill).toBeDisabled();
  await dialog(page)
    .getByLabel("အစားအစာ အမည်", { exact: true })
    .fill("Coconut milk");
  await fill.click();

  const field = (name: string) =>
    dialog(page).getByLabel(name, { exact: true });
  const select = (name: string) =>
    dialog(page).getByRole("combobox", { name, exact: true });
  await expect(field("အစားအစာ အမည်")).toHaveValue("အုန်းနို့");
  await expect(field("အင်္ဂလိပ် အမည်")).toHaveValue("Coconut milk");
  await expect(select("အခြေအနေ")).toHaveAttribute("data-value", "packaged");
  await expect(field("အခြေခံပမာဏ")).toHaveValue("100");
  await expect(select("ယူနစ်").first()).toHaveAttribute("data-value", "ml");
  await expect(field("ပရိုတင်း (g)")).toHaveValue("2");
  await expect(select("အချက်အလက် ရင်းမြစ်")).toHaveAttribute(
    "data-value",
    "estimate",
  );
  await expect(field("ရင်းမြစ် အသေးစိတ်")).toHaveValue("Gemini AI ခန့်မှန်းချက်");
  await expect(field("1 ml နဲ့ ညီမျှတဲ့ ဂရမ်")).toHaveValue("1.01");
  const calories = field("ကယ်လိုရီ (kcal)");
  await expect(calories).toHaveValue("109");
  await calories.fill("110");
  await dialogButton(page, "သိမ်းမယ်").click();
  await field("ပမာဏ").fill("0.5");
  await choose(select("ယူနစ်"), "cup");
  await expect(dialog(page).getByText(/^132 kcal/)).toBeVisible();
  await dialogButton(page, "မှတ်တမ်း သိမ်းမယ်").click();
  await expect(entry(page, "အုန်းနို့")).toBeVisible();
  await expect(page.locator(".sync-status")).toHaveText(synced);
});

test("a starter food can be edited and restored directly from Foods", async ({
  page,
}) => {
  await authenticate(
    page,
    `edit-food-${crypto.randomUUID()}@example.test`,
    true,
  );
  await logFood(page, foodNames.rice, "rice", "100", "g");
  await navigate(page, "foods");

  const openRice = () =>
    page.getByRole("button", { name: /^ထမင်းဖြူ .*Cooked white rice$/ }).click();
  const editFood = dialogButton(page, "အစားအစာ ပြင်မယ်");
  const calories = dialog(page).getByLabel("ကယ်လိုရီ (kcal)", { exact: true });

  await openRice();
  await editFood.click();
  await expect(dialog(page)).toHaveAccessibleName(`${foodNames.rice} ပြင်မယ်`);
  await expect(calories).toHaveValue("130");
  await calories.fill("145");
  await dialogButton(page, "မလုပ်တော့ဘူး").click();
  await expect(dialog(page)).toHaveAccessibleName(foodNames.rice);
  await navigate(page, "today");
  await expect(dialog(page)).toHaveCount(0);
  await navigate(page, "foods");
  await openRice();
  await editFood.click();
  await expect(calories).toHaveValue("130");

  await calories.fill("145");
  await choose(dialog(page).getByLabel(/အချက်အလက် ရင်းမြစ်/), "estimate");
  await dialogButton(page, "သိမ်းမယ်").click();
  await expect(dialog(page)).toHaveAccessibleName(foodNames.rice);
  await expect(dialog(page).getByText(/^145 kcal/)).toBeVisible();
  await expect(page).toHaveURL(/#foods$/);
  await expect(page.locator(".sync-status")).toHaveText(synced);

  await page.reload();
  await expect(page.locator(".sync-status")).toHaveText(synced);
  await navigate(page, "today");
  await expect(entry(page, foodNames.rice)).toContainText("130 kcal");
  await navigate(page, "foods");
  await openRice();
  await editFood.click();
  await expect(calories).toHaveValue("145");
  await dialogButton(page, "မူလအတိုင်း ပြန်ထားမယ်").click();
  await dialogButton(page, "မူလတန်ဖိုး ပြန်သုံးမယ်").click();
  await expect(dialog(page).getByText(/^130 kcal/)).toBeVisible();
  await expect(page.locator(".sync-status")).toHaveText(synced);
});

test("a full recipe generates an editable food item for the diary", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const email = `recipe-ai-${crypto.randomUUID()}@example.test`;
  await authenticate(page, email, true);
  await enableAi(request, email);
  const recipe =
    "Chicken curry\n400 g chicken, 2 tbsp oil, 1 onion, 1 cup water.\n" +
    "Simmer until cooked. 1 tbsp oil was left in the pan. Finished yield: 500 g.";
  await page.evaluate((expectedRecipe) => {
    const fetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      if (typeof input !== "string" || !input.endsWith("/suggestRecipeFood")) {
        return fetch(input, init);
      }
      const { data } = JSON.parse(String(init?.body));
      if (
        !new Headers(init?.headers).has("authorization") ||
        data?.language !== "my"
      ) {
        return Response.json(
          { error: { status: "INVALID_ARGUMENT" } },
          { status: 400 },
        );
      }
      if (data.recipe !== expectedRecipe) {
        return Response.json(
          { error: { status: "NOT_FOUND" } },
          { status: 404 },
        );
      }
      return Response.json({
        result: {
          food: {
            name: "ကြက်သားဟင်း",
            english: "Chicken curry",
            preparation: "cooked",
            reference: { amount: 100, unit: "g" },
            nutrients: { kcal: 132, protein: 18 },
            portions: {},
            gramsPerMl: null,
          },
          ingredients: [
            {
              name: "Chicken",
              grams: 400,
              nutrients: { kcal: 480, protein: 90 },
            },
            {
              name: "Oil and onion",
              grams: 80,
              nutrients: { kcal: 180, protein: 0 },
            },
          ],
          batch: { kcal: 660, protein: 90 },
          yieldAmount: 500,
          notes: "ချက်ပြီး ၅၀၀ ဂရမ်အတွက် ကျန်တဲ့ဆီ ၁ ဇွန်း ထည့်တွက်ထားပါတယ်။",
        },
      });
    };
  }, recipe);

  await navigate(page, "foods");
  const title = "ချက်နည်းမှ အစားအစာထည့်မယ်";
  await button(page, "အသစ်").click();
  await page
    .getByRole("link", { name: "စာသားမှ AI ဖြင့် ခန့်မှန်းမယ်", exact: true })
    .click();
  await expect(page).toHaveURL(/#recipe-to-food$/);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  const input = page.getByLabel("ချက်နည်းအပြည့်အစုံ");
  const generate = button(page, "အစားအစာ ခန့်မှန်းမယ်");
  await expect(generate).toBeDisabled();
  await input.fill("Chicken curry");
  await generate.click();
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "ပါဝင်ပစ္စည်း",
  );
  await expect(input).toHaveValue("Chicken curry");

  await input.fill(recipe);
  await generate.click();
  const review = page.getByRole("heading", { name: "အစားအစာ ခန့်မှန်းချက်" });
  await expect(review).toBeFocused();
  await expect(
    page.getByText("ချက်ပြီး ၅၀၀ ဂရမ်အတွက် ကျန်တဲ့ဆီ ၁ ဇွန်း ထည့်တွက်ထားပါတယ်။"),
  ).toBeVisible();
  await button(page, "အိမ်ချက်နည်း ပြင်မယ်").click();
  await expect(input).toHaveValue(recipe);
  await generate.click();

  await expect(page.getByLabel("အင်္ဂလိပ် အမည်")).toHaveValue("Chicken curry");
  await expect(page.getByLabel("အခြေခံပမာဏ")).toHaveValue("100");
  const calories = page.getByLabel("ကယ်လိုရီ (kcal)", { exact: true });
  await expect(calories).toHaveValue("132");
  await calories.fill("140");
  await button(page, "သိမ်းမယ်").click();
  await expect(page).toHaveURL(/#foods\/recipes$/);
  await expect(dialog(page)).toHaveCount(0);
  await page.getByRole("button", { name: /^ကြက်သားဟင်း/ }).click();
  await expect(dialog(page)).toHaveAccessibleName("ကြက်သားဟင်း");
  await expect(dialog(page).getByText(/^140 kcal/)).toBeVisible();

  await dialogButton(page, "အစားအစာ ပြင်မယ်").click();
  await expect(calories).toHaveValue("140");
  await calories.fill("150");
  await dialogButton(page, "သိမ်းမယ်").click();
  await expect(dialog(page).getByText(/^150 kcal/)).toBeVisible();

  await dialogButton(page, "စားထားတာ ထည့်မယ်").click();
  await dialog(page).getByLabel("ပမာဏ", { exact: true }).fill("150");
  await expect(dialog(page).getByText(/^225 kcal/)).toBeVisible();
  await dialogButton(page, "မှတ်တမ်း သိမ်းမယ်").click();
  await navigate(page, "today");
  await expect(entry(page, "ကြက်သားဟင်း")).toBeVisible();
  await expect(page.locator(".sync-status")).toHaveText(synced);
});

test("English covers the app and persists through an offline launch", async ({
  context,
  page,
  request,
}) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("lang", "my");
  const languageSwitch = page.getByRole("radiogroup", { name: "ဘာသာစကား" });
  const burmese = languageSwitch.getByRole("radio", { name: "မြန်မာ" });
  await expect(burmese).toBeChecked();
  await burmese.focus();
  await page.keyboard.press("ArrowRight");
  await expect(html).toHaveAttribute("lang", "en");
  await expect(page.getByRole("radio", { name: "English" })).toBeChecked();
  await expect(page).toHaveTitle("SarHmat");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    "/manifest-en.webmanifest",
  );
  const manifest = await request.get("/manifest-en.webmanifest");
  expect(manifest.headers()["content-type"]).toContain(
    "application/manifest+json",
  );
  expect(await manifest.json()).toMatchObject({
    id: "/",
    name: "SarHmat",
    lang: "en",
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page).toHaveTitle("SarHmat");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    "/manifest-en.webmanifest",
  );

  await button(page, "Create a new account").click();
  await page
    .getByLabel("Email")
    .fill(`english-${crypto.randomUUID()}@example.test`);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("checkbox").check();
  await button(page, "Create account").click();
  await expect(page.locator(".sync-status")).toHaveText("All changes saved");
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Breakfast" })).toBeVisible();

  await button(page, "Log food").click();
  await dialog(page)
    .getByRole("searchbox", { name: "Search foods" })
    .fill("ထမင်း");
  await selectFood(page, "Cooked white rice");
  await expect(
    dialog(page)
      .getByLabel("Unit", { exact: true })
      .locator('option[value="bottle"]'),
  ).toHaveCount(0);
  await choose(dialog(page).getByLabel("Unit", { exact: true }), "g");
  await dialogButton(page, "Save entry").click();
  await expect(button(page, "Edit Cooked white rice entry")).toContainText(
    "130 kcal",
  );

  await button(page, "New").click();
  await dialogButton(page, "Saved meal").click();
  await expect(
    dialog(page).getByRole("heading", { name: "Saved meal" }),
  ).toBeVisible();
  await dialogButton(page, "Close").click();
  await navigate(page, "foods");
  const rawChicken = page.getByRole("button", { name: /^Raw chicken breast/ });
  const burmeseName = rawChicken.getByText("ကြက်ရင်အုံ အစိမ်း", { exact: true });
  await expect(burmeseName).toBeVisible();
  await expect(burmeseName).toHaveAttribute("lang", "my");
  await rawChicken.click();
  await dialogButton(page, "Edit food").click();
  await expect(dialog(page)).toHaveAccessibleName("Edit Raw chicken breast");
  await dialogButton(page, "Close").click();

  await button(page, "New").click();
  await dialogButton(page, "Recipe").click();
  await expect(
    dialog(page).getByRole("heading", { name: "Recipe yield" }),
  ).toBeVisible();
  await dialogButton(page, "Close").click();
  await button(page, "New").click();
  await dialogButton(page, "Ingredient").click();
  await expect(dialog(page).getByLabel("Household unit")).toBeVisible();
  await dialogButton(page, "Close").click();

  await navigate(page, "history/2026-11-30");
  await expect(page.getByLabel("Choose a date")).toHaveValue("2026-11-30");
  await expect(page.locator(".page-date")).toHaveText(
    "Monday, 30 November 2026",
  );
  await navigate(page, "calculations/rice-cooked");
  await expect(
    page.getByRole("heading", { name: "Calculations and units" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Cooked white rice" }),
  ).toBeVisible();
  await navigate(page, "settings");
  await expect(
    page.getByRole("heading", { name: "Daily goals" }),
  ).toBeVisible();
  await expect(page.getByText("The app opens without internet")).toBeVisible();
  await expect(
    page.getByText("Your diary is available without internet"),
  ).toBeVisible();
  await expect(page.locator(".sync-status")).toHaveText("All changes saved");
  await button(page, "Install app").click();
  await expect(
    page.getByRole("dialog", { name: "Install SarHmat" }),
  ).toBeVisible();
  await dialogButton(page, "Maybe later").click();

  await page.close();
  await context.setOffline(true);
  const reopened = await context.newPage();
  await reopened.goto("/#today");
  await expect(reopened.locator("html")).toHaveAttribute("lang", "en");
  await expect(button(reopened, "Edit Cooked white rice entry")).toContainText(
    "130 kcal",
  );
  await navigate(reopened, "settings");
  await reopened
    .getByRole("radiogroup", { name: "Language" })
    .getByRole("radio", { name: "မြန်မာ" })
    .click();
  await expect(reopened.locator("html")).toHaveAttribute("lang", "my");
  await reopened.close();
  const restored = await context.newPage();
  await restored.goto("/#settings");
  await expect(
    restored
      .getByRole("radiogroup", { name: "ဘာသာစကား" })
      .getByRole("radio", { name: "မြန်မာ" }),
  ).toBeChecked();
  await navigate(restored, "today");
  await expect(entry(restored, foodNames.rice)).toContainText("130 kcal");
});

test("a cold offline launch preserves settings, recipe, saved meal and nutrient snapshots", async ({
  browser,
  browserName,
}) => {
  const phone = await browser.newContext({
    viewport: { width: 390, height: 731 },
    isMobile: true,
    hasTouch: true,
    timezoneId: "Asia/Bangkok",
  });
  const mac = await browser.newContext({
    viewport: { width: 1280, height: 850 },
    timezoneId: "America/Los_Angeles",
  });
  try {
    let page = await phone.newPage();
    const desktop = await mac.newPage();
    const email = `${browserName}-offline-${crypto.randomUUID()}@example.test`;
    await authenticate(page, email, true);
    await readyForOffline(page);
    await authenticate(desktop, email, false);

    await riceCup(page, "160");
    await navigate(page, "history");
    await page.getByLabel("နေ့ရက် ရွေးမယ်").fill("2026-11-30");
    await logFood(page, foodNames.rice, "rice", "1", "cup");
    const oldRice = entry(page, foodNames.rice);
    await expect(oldRice).toContainText("208 kcal");

    await navigate(page, "today");
    await button(page, "အသစ်").click();
    await dialogButton(page, "သိမ်းထားတဲ့ အတွဲ").click();
    const template = "ပုံမှန်မနက်စာ";
    await dialog(page)
      .getByLabel("အမည် (မြန်မာ)", { exact: true })
      .fill(template);
    await dialogButton(page, "အစားအစာ ထည့်မယ်").click();
    await dialog(page).getByRole("searchbox").fill("rice");
    await selectFood(page, foodNames.rice);
    await dialog(page).getByLabel("ပမာဏ", { exact: true }).fill("1");
    await choose(dialog(page).getByLabel("ယူနစ်", { exact: true }), "cup");
    await dialogButton(page, "သိမ်းမယ်").click();
    await expect(button(page, "မှတ်တမ်း ထည့်မယ်")).toBeVisible();
    await expect(page.locator(".sync-status")).toHaveText(synced);

    await page.close();
    await phone.setOffline(true);
    page = await phone.newPage();
    await page.goto("/#settings");
    const goal = page.getByLabel("တစ်နေ့ ပရိုတင်း (g)");
    await goal.fill("၁၄၅");
    await button(page, "ပန်းတိုင် သိမ်းမယ်").click();
    await riceCup(page, "180");
    await assertPending(page);
    await navigate(page, "today");
    await expect(page.locator(".protein-number")).toContainText("/ 145 g");

    await button(page, "မှတ်တမ်း ထည့်မယ်").click();
    await dialogButton(page, template).click();
    await expect(dialog(page)).toContainText("234 kcal");
    await dialog(page).getByLabel("ပမာဏ", { exact: true }).fill("2");
    await expect(dialog(page)).toContainText("468 kcal");
    await dialogButton(page, "မှတ်တမ်း သိမ်းမယ်").click();
    await expect(entry(page, foodNames.rice)).toContainText("468 kcal");

    await logFood(page, foodNames.rice, "ထမင်း", "1", "cup");
    await expect(
      entry(page, foodNames.rice).filter({ hasText: "234 kcal" }),
    ).toHaveCount(1);
    await riceCup(page, "180", "140");
    await navigate(page, "history");
    await page.getByLabel("နေ့ရက် ရွေးမယ်").fill("2026-11-30");
    await expect(entry(page, foodNames.rice)).toContainText("208 kcal");
    await entry(page, foodNames.rice).click();
    await dialog(page).getByLabel("ပမာဏ", { exact: true }).fill("2");
    await expect(dialog(page)).toContainText("416 kcal");
    await expect(dialog(page)).toContainText("504 kcal");
    await dialogButton(page, "မှတ်တမ်း သိမ်းမယ်").click();
    await expect(entry(page, foodNames.rice)).toContainText("416 kcal");

    await navigate(page, "foods");
    await button(page, "အသစ်").click();
    await dialogButton(page, "အိမ်ချက်နည်း").click();
    await dialog(page)
      .getByLabel("အမည် (မြန်မာ)", { exact: true })
      .fill("ထမင်းနဲ့ သံလွင်ဆီ");
    for (const [query, name] of [
      ["rice", foodNames.rice],
      ["olive oil", "သံလွင်ဆီ"],
    ]) {
      await dialogButton(page, "ပါဝင်ပစ္စည်း ထည့်မယ်").click();
      await dialog(page).getByRole("searchbox").fill(query);
      await selectFood(page, name);
    }
    await choose(dialog(page).getByLabel(/တွက်မယ့်ပုံစံ/), "weight");
    await dialog(page).getByLabel("ချက်ပြီး စုစုပေါင်း အလေးချိန် (g)").fill("600");
    await expect(dialog(page)).toContainText("1,024 kcal");
    await dialogButton(page, "သိမ်းမယ်").click();
    await expect(dialog(page)).toBeHidden();
    await assertPending(page);
    await page.reload();
    await expect(
      page.getByRole("button", { name: /^ထမင်းနဲ့ သံလွင်ဆီ/ }),
    ).toBeVisible();
    await assertPending(page);
    await reconnect(phone, page);

    await desktop.goto("/#history/2026-11-30");
    await expect(desktop.getByLabel("နေ့ရက် ရွေးမယ်")).toHaveValue("2026-11-30");
    await expect(entry(desktop, foodNames.rice)).toContainText("416 kcal");
    await navigate(desktop, "calculations/rice-cooked");
    await desktop.getByLabel("ပမာဏ", { exact: true }).fill("1");
    await choose(desktop.getByLabel("ယူနစ်", { exact: true }), "cup");
    await expect(desktop.locator(".formula").first()).toContainText("252");
    await expect(desktop.locator(".formula").first()).toContainText("180");
    await button(desktop, "အညွှန်းတန်ဖိုးနဲ့ အတိုင်းအတာ ပြင်မယ်").click();
    await button(desktop, "မူလအတိုင်း ပြန်ထားမယ်").click();
    await button(desktop, "မူလတန်ဖိုး ပြန်သုံးမယ်").click();
    await expect(desktop.locator(".formula").first()).toContainText("158");
    await expect(desktop.locator(".sync-status")).toHaveText(synced);
  } finally {
    await phone.close();
    await mac.close();
  }
});

test("two devices reconnect in reverse order, keep distinct entries once and resolve same-item changes", async ({
  browser,
  browserName,
}) => {
  const first = await browser.newContext();
  const second = await browser.newContext();
  try {
    const a = await first.newPage();
    const b = await second.newPage();
    const email = `${browserName}-sync-${crypto.randomUUID()}@example.test`;
    await authenticate(a, email, true);
    await authenticate(b, email, false);
    await readyForOffline(a);
    await readyForOffline(b);

    for (const page of [a, b]) await navigate(page, "today");
    await logFood(a, foodNames.rice, "rice", "100", "g");
    await expect(entry(b, foodNames.rice)).toContainText("130 kcal");
    await first.setOffline(true);
    await second.setOffline(true);

    await logFood(a, foodNames.butter, "မြေပဲထောပတ်", "၀.၅", "g");
    await logFood(b, foodNames.egg, "egg", "1", "piece");
    for (const [page, amount] of [
      [a, "160"],
      [b, "180"],
    ] as const) {
      await entry(page, foodNames.rice).click();
      await dialog(page).getByLabel("ပမာဏ", { exact: true }).fill(amount);
      await dialogButton(page, "မှတ်တမ်း သိမ်းမယ်").click();
      await assertPending(page);
    }
    await reconnect(second, b);
    await expect(entry(b, foodNames.rice)).toContainText("234 kcal");
    await first.setOffline(false);
    await expect(a.locator(".sync-status")).toHaveText("မသိမ်းရသေးပါ");
    await button(a, "ပယ်မယ်").click();
    for (const page of [a, b]) {
      await expect(entry(page, foodNames.rice)).toContainText("234 kcal");
      await expect(entry(page, foodNames.egg)).toHaveCount(1);
      await expect(entry(page, foodNames.butter)).toHaveCount(1);
    }

    // A remote refresh while the editor is open must not silently rebase its draft.
    await entry(a, foodNames.rice).click();
    await entry(b, foodNames.rice).click();
    await dialog(b).getByLabel("ပမာဏ", { exact: true }).fill("200");
    await dialogButton(b, "မှတ်တမ်း သိမ်းမယ်").click();
    await expect(entry(b, foodNames.rice)).toContainText("260 kcal");
    await expect(
      a.locator(".entry-button").filter({ hasText: foodNames.rice }),
    ).toContainText("260 kcal");
    await dialog(a).getByLabel("ပမာဏ", { exact: true }).fill("120");
    await dialogButton(a, "မှတ်တမ်း သိမ်းမယ်").click();
    await expect(a.locator(".sync-status")).toHaveText("မသိမ်းရသေးပါ");
    await button(a, "ပယ်မယ်").click();
    await expect(entry(a, foodNames.rice)).toContainText("260 kcal");

    await second.setOffline(true);
    await entry(b, foodNames.egg).click();
    await dialogButton(b, "ဖျက်မယ်").click();
    await assertPending(b);
    await b.reload();
    await expect(entry(b, foodNames.butter)).toHaveCount(1);
    await expect(entry(b, foodNames.egg)).toHaveCount(0);
    await assertPending(b);
    await reconnect(second, b);
    await expect(entry(a, foodNames.egg)).toHaveCount(0);

    await navigate(b, "settings");
    await button(b, "အကောင့် ထွက်မယ်").click();
    await expect(button(b, "အကောင့် ဝင်မယ်")).toBeVisible();
    await authenticate(
      b,
      `${browserName}-private-${crypto.randomUUID()}@example.test`,
      true,
      false,
    );
    await expect(entry(b, foodNames.rice)).toHaveCount(0);
    await expect(entry(b, foodNames.butter)).toHaveCount(0);
    await expect(entry(a, foodNames.rice)).toHaveCount(1);
  } finally {
    await first.close();
    await second.close();
  }
});

test("Burmese text and the logger fit mobile and desktop, with only convertible units", async ({
  page,
  browserName,
}) => {
  const email = `${browserName}-layout-${crypto.randomUUID()}@example.test`;
  await authenticate(page, email, true, false);
  const longName = "အိမ်မှာ ချက်ထားတဲ့ ဆီမပါတဲ့ ကြက်ရင်အုံကင်နဲ့ ပဲပင်ပေါက်သုပ် တစ်ပွဲ";
  await button(page, "စားထားတာ ထည့်မယ်").click();
  await dialogButton(page, "အစားအစာ အသစ် ထည့်မယ်").click();
  await dialog(page).getByLabel("အစားအစာ အမည်", { exact: true }).fill(longName);
  await dialog(page).getByLabel("ကယ်လိုရီ (kcal)", { exact: true }).fill("160");
  await dialog(page).getByLabel("ပရိုတင်း (g)", { exact: true }).fill("28");
  await dialogButton(page, "သိမ်းမယ်").click();
  await dialog(page).getByLabel("ပမာဏ", { exact: true }).fill("၀.၅");
  await expect(
    dialog(page)
      .getByLabel("ယူနစ်", { exact: true })
      .locator('option[value="ml"]'),
  ).toHaveCount(0);
  await expect(dialog(page).getByLabel("ပမာဏ", { exact: true })).toHaveValue(
    "၀.၅",
  );
  await choose(dialog(page).getByLabel("ယူနစ်", { exact: true }), "g");
  await dialogButton(page, "မှတ်တမ်း သိမ်းမယ်").click();
  await expect(entry(page, longName)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.fonts.check('16px "SarHmat Myanmar"', "သတ်မှတ်ချက်များ"),
      ),
    )
    .toBe(true);
  for (const [width, height] of [
    [375, 480],
    [390, 640],
    [1280, 840],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "22px";
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (width < 880) {
      const tabs = page.getByRole("navigation");
      await tabs.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const bounds = await tabs.boundingBox();
      expect(bounds).not.toBeNull();
      if (bounds) {
        expect(bounds.y + bounds.height).toBeGreaterThan(height - 40);
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
      }
    }
    await entry(page, longName).click();
    await dialog(page).getByLabel("ပမာဏ", { exact: true }).focus();
    await expect(dialogButton(page, "မှတ်တမ်း သိမ်းမယ်")).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
  }
});

test("an offline write rejected after reopening can be corrected without losing the entry", async ({
  browserName,
  context,
  page,
}) => {
  const email = `${browserName}-recovery-${crypto.randomUUID()}@example.test`;
  await authenticate(page, email, true);
  await readyForOffline(page);
  await navigate(page, "today");
  await context.setOffline(true);

  // This value exceeds the Firestore quantity limit and is rejected on reconnect.
  await logFood(page, foodNames.rice, "rice", "100000001", "g");
  await assertPending(page);
  await page.close();

  const reopened = await context.newPage();
  await reopened.goto("/#today");
  await assertPending(reopened);
  await context.setOffline(false);
  const recover = button(reopened, "မသိမ်းရသေးတာ ပြန်ပြင်မယ်");
  await expect(recover).toBeVisible();
  await expect(entry(reopened, foodNames.rice)).toHaveCount(0);
  await recover.click();
  await expect(
    dialog(reopened).getByLabel("ပမာဏ", { exact: true }),
  ).toHaveValue("100000001");
  await context.setOffline(true);
  await reopened.reload();
  await navigate(reopened, "settings");
  await expect(button(reopened, "အကောင့် ထွက်မယ်")).toBeDisabled();
  await context.setOffline(false);
  await navigate(reopened, "today");
  await recover.click();
  await dialog(reopened).getByLabel("ပမာဏ", { exact: true }).fill("100");
  await dialogButton(reopened, "မှတ်တမ်း သိမ်းမယ်").click();
  await expect(reopened.locator(".sync-status")).toHaveText(synced);
  await expect(entry(reopened, foodNames.rice)).toHaveCount(1);
  await expect(entry(reopened, foodNames.rice)).toContainText("130 kcal");
  await reopened.reload();
  await expect(reopened.locator(".sync-status")).toHaveText(synced);
  await expect(recover).toHaveCount(0);
  await expect(entry(reopened, foodNames.rice)).toHaveCount(1);
});

test("weekly menu saves a Burmese dish, swaps slots, and opens diary logging only on request", async ({
  page,
  context,
}) => {
  await authenticate(page, `week-${crypto.randomUUID()}@example.test`, true);
  await navigate(page, "settings");
  await choose(page.getByLabel("စားစဉ်အတွက် အချိန်ဇုန်"), "Asia/Bangkok");
  await button(page, "သိမ်းမယ်").click();
  await expect(button(page, "သိမ်းမယ်")).toBeHidden();
  await navigate(page, "week");
  const edit = page.getByRole("button", { name: /^စားစဉ် ပြင်မယ် ·/ });
  await expect(edit).toHaveCount(28);
  await edit.nth(1).click();
  await dialog(page)
    .getByRole("textbox", { name: "ဟင်းလျာအမည်", exact: true })
    .fill("မုန့်ဟင်းခါး");
  await dialogButton(page, "သိမ်းမယ်").click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.locator(".menu-slot").nth(1)).toContainText("မုန့်ဟင်းခါး");
  await edit.nth(1).click();
  await dialogButton(page, "နေရာလဲမယ်").click();
  await choose(dialog(page).getByRole("combobox", { name: /^နေရာလဲမယ်/ }), {
    index: 4,
  });
  await dialogButton(page, "သိမ်းမယ်").click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.locator(".menu-slot").nth(1)).not.toContainText("မုန့်ဟင်းခါး");
  const planned = page.locator(".menu-slot").filter({ hasText: "မုန့်ဟင်းခါး" });
  await expect(planned).toHaveCount(1);
  await readyForOffline(page);
  await navigate(page, "week");
  await expect(planned).toBeVisible();
  await context.setOffline(true);
  await expect(edit.first()).toBeDisabled();
  await expect(planned).toBeVisible();
  await context.setOffline(false);
  const date = (
    await planned
      .getByRole("button", { name: /^စားစဉ် ပြင်မယ်/ })
      .getAttribute("aria-label")
  )?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  expect(date).toBeTruthy();
  await navigate(page, `history/${date}`);
  await expect(page.locator(".empty-meal")).toHaveCount(4);
  await navigate(page, "week");
  await planned.getByRole("button", { name: "စားပြီးတာ မှတ်မယ်" }).click();
  await dialog(page).getByRole("searchbox").fill("rice");
  await selectFood(page, foodNames.rice);
  await dialog(page).getByLabel("ပမာဏ", { exact: true }).fill("100");
  await dialogButton(page, "မှတ်တမ်း သိမ်းမယ်").click();
  await navigate(page, `history/${date}`);
  await expect(entry(page, foodNames.rice)).toContainText("130 kcal");
});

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
  await authenticate(
    page,
    `consent-${crypto.randomUUID()}@example.test`,
    true,
    false,
  );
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
  await dialogButton(page, "ကြည့်ဖို့ပဲ ခွင့်ပြုမယ်").click();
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
  await button(page, "ChatGPT ချိတ်ဆက်မှု ဖြုတ်မယ်").click();
  await expect(button(page, "ChatGPT ချိတ်ဆက်မှု ဖြုတ်မယ်")).toBeHidden();
  const revoked = await page.request.post(`${origin}/mcp`, {
    headers: { Authorization: `Bearer ${grant.access_token}` },
  });
  expect(revoked.status()).toBe(401);
});

test("seven ingredients survive reload and one serving contributes to the menu goal", async ({
  page,
}) => {
  await authenticate(page, `seven-${crypto.randomUUID()}@example.test`, true);
  await page.evaluate(() => localStorage.setItem("sarhmat-language", "en"));
  await page.reload();
  await button(page, "New").click();
  await dialogButton(page, "Recipe").click();
  await dialog(page).getByLabel("Name (Burmese)").fill("ထမင်း");
  await dialog(page).getByLabel("English name").fill("Seven ingredients");
  for (let i = 0; i < 7; i++) {
    await dialogButton(page, "Add ingredient").click();
    await dialog(page).getByRole("searchbox").fill("rice");
    await selectFood(page, "Cooked white rice");
    await dialog(page).getByLabel("Amount", { exact: true }).nth(i).fill("120");
  }
  await dialog(page).getByLabel("Total number of servings").fill("3");
  await dialogButton(page, "Save").click();
  await expect(page.locator(".sync-status")).toHaveText("All changes saved");
  await page.goto("/#foods/recipes");
  await page.getByRole("button", { name: /^Seven ingredients/ }).click();
  await expect(
    dialog(page).locator("p").filter({ hasText: "Whole recipe" }),
  ).toContainText("1,092 kcal");
  await expect(
    dialog(page).locator("p").filter({ hasText: "Per serving" }),
  ).toContainText("364 kcal");
  await dialogButton(page, "Edit recipe").click();
  await expect(dialog(page).getByLabel("Amount", { exact: true })).toHaveCount(
    7,
  );
  await navigate(page, "settings");
  await expect(dialog(page)).toHaveCount(0);
  await page.getByLabel("Hide breakfast slots").check();
  await choose(page.getByLabel("Planning time zone"), "Asia/Bangkok");
  await button(page, "Save").click();
  await expect(button(page, "Save")).toBeHidden();
  await navigate(page, "week");
  const edit = page.getByRole("button", { name: /^Edit slot/ });
  await expect(page.locator(".menu-slot")).toHaveCount(21);
  await edit.first().click();
  await choose(
    dialog(page).getByRole("combobox"),
    dialog(page).getByRole("option", { name: "Seven ingredients" }),
  );
  await dialogButton(page, "Save").click();
  const firstDay = page.locator("section.menu-day").first();
  await expect(firstDay.locator(".menu-slot").first()).toContainText(
    "364 kcal",
  );
  await expect(firstDay.locator("p").first()).toContainText("364 kcal");
  // A new account has no protein goal, so the day shows totals only.
  await expect(firstDay.locator("p").first()).not.toContainText(" / ");
});

test("USDA selection fills an ingredient and keeps its source after saving", async ({
  page,
}) => {
  await authenticate(page, `usda-${crypto.randomUUID()}@example.test`, true);
  await page.evaluate(() => localStorage.setItem("sarhmat-language", "en"));
  await page.reload();
  await page.evaluate(() => {
    const original = window.fetch.bind(window);
    window.fetch = (input, init) =>
      typeof input === "string" && input.endsWith("/searchUsdaFoods")
        ? Promise.resolve(
            Response.json({
              result: [
                {
                  fdcId: 2646170,
                  description: "Chicken, breast, boneless, skinless, raw",
                  kcal: 112,
                  protein: 22.5,
                },
              ],
            }),
          )
        : original(input, init);
  });
  await navigate(page, "foods");
  await button(page, "New").click();
  await dialogButton(page, "Ingredient").click();
  await choose(
    dialog(page).getByRole("combobox", { name: /^Source/ }),
    "composition",
  );
  await dialog(page)
    .getByLabel("Food name for USDA search")
    .fill("chicken breast");
  await dialogButton(page, "Search USDA FoodData Central").click();
  await dialog(page)
    .getByRole("button", { name: /FDC 2646170/ })
    .click();
  await expect(dialog(page).getByLabel("Calories (kcal)")).toHaveValue("112");
  await expect(dialog(page).getByLabel("Protein (g)")).toHaveValue("22.5");
  await dialogButton(page, "Save").click();
  await page
    .getByRole("button", { name: /^Chicken, breast, boneless/ })
    .click();
  await expect(dialog(page)).toContainText("Per 100 g");
  await dialogButton(page, "Edit food").click();
  await expect(dialog(page).getByLabel("Source details")).toHaveValue(
    /FDC 2646170/,
  );
});

test("Settings persists 1,500 kcal, the effective date and language across devices", async ({
  browser,
  page,
  request,
  baseURL,
}) => {
  const origin = new URL(baseURL ?? "http://127.0.0.1:5052");
  expect(origin.hostname).toBe("127.0.0.1");
  const email = `settings-${crypto.randomUUID()}@example.test`;
  const blockExternal = (context: BrowserContext) =>
    context.route("**/*", (route) =>
      new URL(route.request().url()).hostname === origin.hostname
        ? route.continue()
        : route.abort(),
    );
  await blockExternal(page.context());
  await authenticate(page, email, true);
  await navigate(page, "settings");
  const savedDate = "2026-01-15";
  await page.getByLabel("စသတ်မှတ်မယ့် နေ့").fill(savedDate);
  // New accounts have no goal, so protein is required alongside calories.
  await page.getByLabel("တစ်နေ့ ပရိုတင်း (g)").fill("130");
  await page.getByLabel("တစ်နေ့ ကယ်လိုရီ (kcal)").fill("1,500");
  await button(page, "ပန်းတိုင် သိမ်းမယ်").click();
  await page.getByRole("radio", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  const auth = await request.post(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-sarhmat",
    {
      data: { email, password, returnSecureToken: true },
    },
  );
  expect(auth.ok()).toBeTruthy();
  const { localId, idToken } = await auth.json();
  const journal = `http://127.0.0.1:8080/v1/projects/demo-sarhmat/databases/(default)/documents/users/${localId}/journal`;
  const getValue = async (id: string) => {
    const response = await request.get(`${journal}/${id}`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    return (await response.json()).fields?.value.mapValue.fields;
  };
  await expect
    .poll(async () => (await getValue(`goals~${savedDate}`))?.kcal)
    .toEqual({ integerValue: "1500" });
  await expect
    .poll(async () => (await getValue("preferences~display"))?.language)
    .toEqual({ stringValue: "en" });

  await expect(page.locator(".sync-status")).toHaveText("All changes saved");
  const other = await browser.newContext({ baseURL });
  try {
    await blockExternal(other);
    const second = await other.newPage();
    await second.goto("/");
    await second.getByLabel("အီးမေးလ်").fill(email);
    await second.getByLabel("စကားဝှက်").fill(password);
    await button(second, "အကောင့် ဝင်မယ်").click();
    await expect(second.locator("html")).toHaveAttribute("lang", "en");
    await expect(second.locator(".energy")).toContainText("1,500");
    await navigate(second, "settings");
    await expect(second.getByLabel("Daily calories (kcal)")).toHaveValue(
      "1500",
    );
    await expect(second.getByLabel("Start date")).toHaveValue(savedDate);
    await navigate(second, "history");
    await expect(
      second.getByRole("heading", { name: "Nutrition trends" }),
    ).toBeVisible();
    await button(second, "30 days").click();
    await expect(second.locator(".history-bars button")).toHaveCount(30);
  } finally {
    await other.close();
  }
});

test("Settings exports the full diary to JSON and CSV, including dates outside the listener", async ({
  page,
}) => {
  await authenticate(page, `export-${crypto.randomUUID()}@example.test`, true);
  await navigate(page, "history/2023-05-12");
  await logFood(page, foodNames.rice, "rice", "100", "g");
  await expect(page.locator(".sync-status")).toHaveText(synced);
  await navigate(page, "settings");
  for (const format of ["JSON", "CSV"]) {
    const completed = page.waitForEvent("download");
    await button(page, `${format} ဖိုင် ထုတ်မယ်`).click();
    const download = await completed;
    const file = await download.path();
    if (!file) throw new Error("The export did not produce a file");
    const content = await readFile(file, "utf8");
    if (format === "JSON") {
      expect(JSON.parse(content).records).toContainEqual(
        expect.objectContaining({
          section: "entries",
          value: expect.objectContaining({ date: "2023-05-12" }),
        }),
      );
    } else {
      expect(content).toContain('"entries"');
      expect(content).toContain('"2023-05-12"');
    }
  }
});
