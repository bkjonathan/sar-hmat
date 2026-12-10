import { expect, test } from "@playwright/test";

test("a long editor sheet scrolls on a phone", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("sarhmat-install-suggestion-shown", "yes");
    localStorage.setItem("sarhmat-language", "en");
  });
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  await page.getByRole("button", { name: "Create a new account" }).click();
  await page
    .getByLabel("Email")
    .fill(`scroll-${crypto.randomUUID()}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill("sarhmat-emulator-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Today");
  await page.getByRole("button", { name: "New", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Ingredient" })
    .click();
  const add = page
    .getByRole("dialog")
    .getByRole("button", { name: "Add a household unit" });
  for (let i = 0; i < 3; i++) await add.click();
  const body = page.locator("dialog .panel-body");
  expect(await body.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(
    true,
  );
  await body.hover();
  await page.mouse.wheel(0, 600);
  await expect
    .poll(() => body.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(100);
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Save" }),
  ).toBeInViewport();
});
