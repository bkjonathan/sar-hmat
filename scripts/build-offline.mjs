import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { appIconFiles, appleTouchIcons } from "../src/app/pwa-assets.ts";

const output = new URL("../out/", import.meta.url);
const root = new URL("../", import.meta.url);
const worker = await readFile(
  new URL("scripts/service-worker.js", root),
  "utf8",
);
const fixed = [
  "/",
  "/mohinga.webp",
  "/app-icon.svg",
  ...appIconFiles.map(({ path }) => path),
  ...appleTouchIcons.map(({ path }) => path),
  "/favicon.ico",
  "/manifest.webmanifest",
  "/manifest-en.webmanifest",
  "/fonts/noto-sans-myanmar-myanmar-400-normal.woff2",
  "/fonts/noto-sans-myanmar-myanmar-700-normal.woff2",
];

async function list(directory) {
  const entries = await readdir(new URL(`${directory}/`, output), {
    withFileTypes: true,
  });
  return (
    await Promise.all(
      entries.map((entry) => {
        const path = join(directory, entry.name);
        return entry.isDirectory() ? list(path) : [`/${path}`];
      }),
    )
  ).flat();
}

const files = [...fixed, ...(await list("_next/static"))].sort();
const version = createHash("sha256").update(worker);
for (const file of files) {
  version.update(file);
  version.update(
    await readFile(
      new URL(file === "/" ? "index.html" : file.slice(1), output),
    ),
  );
}
const prefix = "sarhmat-shell-";
const cache = prefix + version.digest("hex").slice(0, 16);

await writeFile(
  new URL("sw.js", output),
  [
    `const SHELL_PREFIX = ${JSON.stringify(prefix)};`,
    `const SHELL_CACHE = ${JSON.stringify(cache)};`,
    `const SHELL_FILES = ${JSON.stringify(files)};`,
    worker,
  ].join("\n"),
);
console.log(`SarHmat offline shell ${cache} (${files.length} resources)`);
