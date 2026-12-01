import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import {
  appIconFiles,
  appleStartupImages,
  appleTouchIcons,
  pwaThemeColor,
} from "../src/app/pwa-assets.ts";

const publicDir = new URL("../public/", import.meta.url);
const favicon = new URL("../src/app/favicon.ico", import.meta.url);
const output = (file) => new URL(file.slice(1), publicDir);

const bowl = `
  <path d="M121 262q6-30 33-40 7-34 43-37 21-33 57-25 36-14 63 19 35 1 44 38l12 47Z"
        fill="#faf0d4" stroke="#522135" stroke-width="8" stroke-linejoin="round"/>
  <path d="m174 231 11-6m16-18 12 4m29-22 11 5m-16 43 13-6m34-24 11 7"
        fill="none" stroke="#a38454" stroke-width="7" stroke-linecap="round"/>
  <path d="M115 259h257c-6 52-53 90-111 96l-1 13h-37l-1-13c-58-6-103-46-107-96Z"
        fill="#f6b2bd" stroke="#522135" stroke-width="8" stroke-linejoin="round"/>
  <path d="M139 285c48 24 145 23 210-2" fill="none" stroke="#fff0e6" stroke-width="5"
        stroke-linecap="round" opacity=".85"/>
  <path d="M183 306q9-12 18 0m63 0q9-12 18 0m-63 11q14 15 30 0"
        fill="none" stroke="#522135" stroke-width="6.5" stroke-linecap="round"/>
  <path d="m288 237 30 26 70-82" fill="none" stroke="#522135" stroke-width="34"
        stroke-linecap="round" stroke-linejoin="round"/>
  <path d="m288 237 30 26 70-82" fill="none" stroke="#f3be62" stroke-width="21"
        stroke-linecap="round" stroke-linejoin="round"/>`;

function svg(width, height, children, viewBox = `0 0 ${width} ${height}`) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">${children}</svg>`;
}

function icon(size, fullBleed) {
  return svg(
    size,
    size,
    `
    <rect width="512" height="512" rx="${fullBleed ? 0 : 112}" fill="#782743"/>
    <circle cx="256" cy="256" r="182" fill="#9f4762"/>
    ${bowl.trim()}
  `,
    "0 0 512 512",
  );
}

function splash(width, height) {
  const scale = Math.min(width, height) * 0.00085;
  return svg(
    width,
    height,
    `
    <rect width="100%" height="100%" fill="${pwaThemeColor}"/>
    <g transform="translate(${width / 2} ${height / 2}) scale(${scale})">
      <circle cy="-45" r="191" fill="none" stroke="#d4bac4" stroke-width="2" stroke-dasharray="2 9"/>
      <circle cy="-45" r="162" fill="#f1e4e9"/>
      <rect x="-128" y="-173" width="256" height="256" rx="62" fill="#782743"/>
      <g transform="translate(-128 -173) scale(.5)">
        <circle cx="256" cy="256" r="182" fill="#9f4762"/>
        ${bowl}
      </g>
      <path d="M-183-130h19m-9.5-9.5v19m334 144h19m-9.5-9.5v19"
            stroke="#c59aa9" stroke-width="3" stroke-linecap="round"/>
      <text x="0" y="188" text-anchor="middle" fill="#782743"
            font-family="-apple-system,BlinkMacSystemFont,Arial,sans-serif" font-weight="700" font-size="62">SarHmat</text>
    </g>`,
  );
}

async function render(page, source, width, height) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<!doctype html><style>
    html, body { margin: 0 }
    svg { display: block }
  </style>${source}`);
  return page.screenshot({ omitBackground: true });
}

async function writeFavicon(page) {
  const sizes = [16, 32, 48];
  const directory = Buffer.alloc(6 + sizes.length * 16);
  directory.writeUInt16LE(1, 2); // ICO image type
  directory.writeUInt16LE(sizes.length, 4);
  const images = [];
  let nextImageOffset = directory.length;
  for (const [index, size] of sizes.entries()) {
    const png = await render(page, icon(size, false), size, size);
    const entry = 6 + index * 16;
    directory[entry] = size;
    directory[entry + 1] = size;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(png.length, entry + 8);
    directory.writeUInt32LE(nextImageOffset, entry + 12);
    images.push(png);
    nextImageOffset += png.length;
  }
  await writeFile(favicon, Buffer.concat([directory, ...images]));
}

await mkdir(new URL("splash/", publicDir), { recursive: true });
await writeFile(output("/app-icon.svg"), icon(512, false));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const { path, size, purpose } of appIconFiles) {
    await writeFile(
      output(path),
      await render(page, icon(size, purpose === "maskable"), size, size),
    );
  }
  for (const { path, size } of appleTouchIcons) {
    await writeFile(
      output(path),
      await render(page, icon(size, true), size, size),
    );
  }
  await writeFavicon(page);
  for (const { width, height, url } of appleStartupImages) {
    await writeFile(
      output(url),
      await render(page, splash(width, height), width, height),
    );
  }
} finally {
  await browser.close();
}
console.log(
  `Generated ${appIconFiles.length + appleTouchIcons.length + 2} icons and ${appleStartupImages.length} Apple splash screens.`,
);
