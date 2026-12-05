// The build prepends the immutable asset list, cache name and cache prefix.

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        cache.addAll(
          SHELL_FILES.map(
            (url) => new Request(url, { cache: "reload", credentials: "omit" }),
          ),
        ),
      ),
  );
  // Updates wait for every old client to close, so a new shell never drops an
  // active draft, unless someone chooses Update now in the app.
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "skip-waiting") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(SHELL_PREFIX) && key !== SHELL_CACHE)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

const staticFiles = new Set(SHELL_FILES);
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (
    request.mode === "navigate" &&
    (url.pathname === "/" || url.pathname === "/index.html")
  ) {
    event.respondWith(
      caches
        .open(SHELL_CACHE)
        .then(
          async (cache) =>
            (await cache.match("/", { ignoreVary: true })) ?? fetch(request),
        ),
    );
  } else if (request.mode !== "navigate" && staticFiles.has(url.pathname)) {
    event.respondWith(
      caches
        .open(SHELL_CACHE)
        .then(
          async (cache) =>
            (await cache.match(url.pathname, { ignoreVary: true })) ??
            fetch(request),
        ),
    );
  }
});
