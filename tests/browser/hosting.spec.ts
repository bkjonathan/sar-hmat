import { expect, test } from "@playwright/test";

test("Firebase Hosting exposes the static shell, manifest and update worker", async ({
  page,
  request,
}) => {
  const shell = await page.goto("/#calculations/rice-cooked");
  expect(shell?.ok()).toBe(true);
  await expect(page.locator("html")).toHaveAttribute("lang", "my");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    "/manifest.webmanifest",
  );
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.headers()["content-type"]).toContain(
    "application/manifest+json",
  );
  expect(await manifest.json()).toMatchObject({
    start_url: "/",
    display: "standalone",
    lang: "my",
    icons: expect.arrayContaining([
      {
        src: "/app-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ]),
  });
  const icons = await Promise.all(
    ["/app-icon-192.png", "/app-icon-512.png", "/apple-touch-icon.png"].map(
      (icon) => request.get(icon),
    ),
  );
  for (const icon of icons)
    expect(icon.headers()["content-type"]).toContain("image/png");
  const worker = await request.get("/sw.js");
  expect(worker.headers()["cache-control"]).toContain("no-cache");
  expect(await worker.text()).toMatch(
    /const SHELL_CACHE = "sarhmat-shell-[a-f0-9]{16}"/,
  );
});
