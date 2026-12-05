import { expect, test } from "@playwright/test";
import {
  appIconFiles,
  appleStartupImages,
  appleTouchIcons,
} from "../../src/app/pwa-assets";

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
  for (const [path, lang] of [
    ["/manifest.webmanifest", "my"],
    ["/manifest-en.webmanifest", "en"],
  ]) {
    const manifest = await request.get(path);
    expect(manifest.headers()["content-type"]).toContain(
      "application/manifest+json",
    );
    expect(await manifest.json()).toMatchObject({
      id: "/",
      start_url: "/",
      display: "standalone",
      lang,
      icons: appIconFiles.map(({ path, size, purpose }) => ({
        src: path,
        sizes: `${size}x${size}`,
        type: "image/png",
        purpose,
      })),
    });
  }
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(
    appleTouchIcons.length,
  );
  await expect(
    page.locator('link[rel="apple-touch-startup-image"]'),
  ).toHaveCount(appleStartupImages.length);
  const appleLinks = await page
    .locator('link[rel="apple-touch-startup-image"]')
    .evaluateAll((links) =>
      links.map((link) => ({
        url: link.getAttribute("href"),
        media: link.getAttribute("media"),
      })),
    );
  expect(appleLinks).toEqual(
    appleStartupImages.map(({ url, media }) => ({ url, media })),
  );
  const pngs = [
    ...[...appIconFiles, ...appleTouchIcons].map(({ path, size }) => ({
      url: path,
      width: size,
      height: size,
    })),
    ...appleStartupImages,
  ];
  await Promise.all(
    pngs.map(async ({ url, width, height }) => {
      const png = await request.get(url);
      expect(png.ok(), url).toBe(true);
      expect(png.headers()["content-type"], url).toContain("image/png");
      const bytes = await png.body();
      expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], url).toEqual([
        width,
        height,
      ]);
    }),
  );
  // Every page, including the static legal pages and guide, refuses framing.
  for (const path of ["/", "/privacy", "/terms", "/guide"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["referrer-policy"], path).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(headers["permissions-policy"], path).toContain("camera=()");
  }
  const worker = await request.get("/sw.js");
  expect(worker.headers()["cache-control"]).toContain("no-cache");
  await expect
    .poll(() =>
      page.evaluate(() => navigator.serviceWorker.controller?.scriptURL),
    )
    .toContain("/sw.js");
  const workerSource = await worker.text();
  expect(workerSource).toMatch(
    /const SHELL_CACHE = "sarhmat-shell-[a-f0-9]{16}"/,
  );
  expect(workerSource).toContain('"/app-maskable-512.png"');
});
