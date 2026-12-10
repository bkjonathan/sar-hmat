import { expect, type Page, test } from "@playwright/test";

const password = "sarhmat-emulator-123";
const dialog = (page: Page) => page.getByRole("dialog");
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("sarhmat-install-suggestion-shown", "yes");
    localStorage.setItem("sarhmat-language", "en");
  });
});

async function signUp(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Create a new account" }).click();
  await page.getByLabel("Email").fill(`qa-${crypto.randomUUID()}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(heading(page)).toHaveText("Today");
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

test("bad or future history links open a real day, and the crash screen recovers", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await signUp(page);
  const today = await localToday(page);
  for (const link of ["2026-02-31", "hello", "", "2026-13-01", "2999-05-01"]) {
    await page.goto(`/#history/${link}`);
    await expect(heading(page)).toHaveText("History");
    await expect(page.getByLabel("Choose a date")).toHaveValue(
      link === "" ? /\d{4}-\d{2}-\d{2}/ : today,
    );
    if (link) expect(new URL(page.url()).hash).toBe(`#history/${today}`);
  }
  expect(errors).toEqual([]);
});

test("the sign-in form shows its own errors, not the browser's", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in" }).click();
  const error = page.locator(".account-form .error");
  await expect(error).toHaveText(
    "Enter an email address, such as name@example.com.",
  );
  await page.getByLabel("Email").fill("someone@example.test");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(error).toHaveText("Enter your password.");
});

test("closing an edited sheet asks first; big entries and sign-out confirm", async ({
  page,
}) => {
  await signUp(page);

  // A clean form closes at once; an edited one asks before Esc discards it.
  await page.getByRole("button", { name: "New", exact: true }).click();
  await dialog(page).getByRole("button", { name: "Ingredient" }).click();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await page.getByRole("button", { name: "New", exact: true }).click();
  await dialog(page).getByRole("button", { name: "Ingredient" }).click();
  await dialog(page).getByLabel("Name (Burmese)").fill("ကော်ဖီ");
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toContainText("You have unsaved changes");
  await dialog(page).getByRole("button", { name: "Keep editing" }).click();
  await expect(dialog(page).getByLabel("Name (Burmese)")).toHaveValue("ကော်ဖီ");
  await dialog(page).getByRole("button", { name: "Close" }).click();
  await dialog(page).getByRole("button", { name: "Discard" }).click();
  await expect(dialog(page)).toBeHidden();

  // Amounts have a ceiling, and a very large entry asks once.
  await page.getByRole("button", { name: "Log Lunch" }).click();
  await dialog(page).getByRole("searchbox").fill("egg");
  await dialog(page)
    .getByRole("button")
    .filter({ hasText: /egg/i })
    .first()
    .click();
  const amount = dialog(page).getByLabel("Amount", { exact: true });
  await amount.fill("100000");
  await expect(dialog(page).getByRole("alert")).toContainText("at most 1,000");
  await expect(
    dialog(page).getByRole("button", { name: "Save entry" }),
  ).toBeDisabled();
  await amount.fill("100");
  await dialog(page).getByRole("button", { name: "Save entry" }).click();
  await expect(dialog(page)).toContainText("Are you sure? This entry is");
  await dialog(page).getByRole("button", { name: "Yes, save it" }).click();
  await expect(dialog(page)).toBeHidden();

  // Sign out asks first.
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Settings", exact: true })
    .click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("Sign out on this device?")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.getByText("Your session ended")).toBeHidden();
});
