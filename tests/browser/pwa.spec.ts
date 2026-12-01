import { expect, test } from "@playwright/test";

test("first iPhone visit shows an install guide that can be reopened", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
  });
  try {
    const page = await context.newPage();
    await page.addInitScript(() =>
      localStorage.setItem("sarhmat-language", "en"),
    );
    await page.goto("/");
    const guide = page.getByRole("dialog", { name: "Install SarHmat" });
    await expect(guide).toBeVisible();
    await expect(
      guide.getByRole("radio", { name: "iPhone / iPad" }),
    ).toBeChecked();
    await expect(guide).toContainText("Add to Home Screen");
    await expect(
      guide.getByRole("button", { name: "Install now" }),
    ).toBeHidden();

    await guide.getByRole("radio", { name: "Mac Safari" }).click();
    await expect(guide).toContainText("Add to Dock");
    await guide.getByRole("button", { name: "Maybe later" }).click();
    await expect(guide).toBeHidden();

    await page.clock.install();
    await page.reload();
    const installButton = page.getByRole("button", {
      name: "Install app",
      exact: true,
    });
    await expect(installButton).toBeVisible();
    await page.clock.fastForward(3000);
    await expect(guide).toBeHidden();
    await installButton.click();
    await expect(
      guide.getByRole("radio", { name: "iPhone / iPad" }),
    ).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(guide).toBeHidden();

    await page.addInitScript(() =>
      Object.defineProperty(navigator, "standalone", { value: true }),
    );
    await page.reload();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(installButton).toBeHidden();
  } finally {
    await context.close();
  }
});

test("install guide consumes a native browser prompt once", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "userAgent", { value: "Chrome Desktop" });
    Object.defineProperty(navigator, "install", { value: undefined });
    localStorage.setItem("sarhmat-language", "en");
    window.addEventListener("beforeinstallprompt", (event) => {
      if (event.isTrusted) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    });
  });
  await page.goto("/");
  const installButton = page.getByRole("button", {
    name: "Install app",
    exact: true,
  });
  await expect(installButton).toBeVisible();
  await page.evaluate(() => {
    const event = Object.assign(
      new Event("beforeinstallprompt", { cancelable: true }),
      {
        prompt: async () => {
          document.body.dataset.promptCalled = "yes";
          return { outcome: "dismissed" };
        },
      },
    );
    window.dispatchEvent(event);
  });
  await installButton.click();
  const guide = page.getByRole("dialog", { name: "Install SarHmat" });
  await expect(
    guide.getByRole("radio", { name: "Chrome / Edge" }),
  ).toBeChecked();
  const native = guide.getByRole("button", { name: "Install now" });
  await native.click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-prompt-called",
    "yes",
  );
  await expect(native).toBeHidden();
  await expect(guide).toContainText("browser menu");
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(guide).toBeHidden();
  await expect(installButton).toBeHidden();
});
