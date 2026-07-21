const CACHE_VERSION = "focuslog-v5";
const PAGE_CACHE = `${CACHE_VERSION}-pages`;
const ASSET_CACHE = `${CACHE_VERSION}-assets`;
const CORE_ROUTES = ["/", "/history", "/projects", "/settings", "/login", "/register"];
const CORE_ASSETS = [
  "/manifest.webmanifest",
  "/offline.html",
  "/favicon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
  "/apple-touch-icon.png",
];

function navigationKey(input) {
  const url = new URL(input, self.location.origin);
  const pathname = url.pathname === "/" ? "/" : url.pathname.replace(/\/$/, "");
  return pathname || "/";
}

function isCacheableResponse(response) {
  return response && response.ok && (response.type === "basic" || response.type === "default");
}

function extractStaticAssets(html) {
  const assets = new Set();
  const attributePattern = /(?:src|href)=["']([^"'#]+)["']/g;
  let match;

  while ((match = attributePattern.exec(html)) !== null) {
    try {
      const url = new URL(match[1], self.location.origin);
      if (url.origin !== self.location.origin) continue;
      if (
        url.pathname.startsWith("/_next/static/") ||
        /\.(?:css|js|mjs|png|jpg|jpeg|svg|webp|ico|woff2?|webmanifest)$/.test(url.pathname)
      ) {
        assets.add(url.pathname + url.search);
      }
    } catch {
      // Ignore malformed markup URLs.
    }
  }

  return [...assets];
}

async function cacheAsset(path) {
  const cache = await caches.open(ASSET_CACHE);
  const request = new Request(path, { cache: "reload", credentials: "same-origin" });
  const response = await fetch(request);
  if (!isCacheableResponse(response)) throw new Error(`Unable to cache ${path}`);
  await cache.put(request, response);
}

async function cachePage(path) {
  const cache = await caches.open(PAGE_CACHE);
  const request = new Request(path, {
    cache: "reload",
    credentials: "same-origin",
    headers: { Accept: "text/html" },
  });
  const response = await fetch(request);
  if (!isCacheableResponse(response)) throw new Error(`Unable to cache ${path}`);

  await cache.put(navigationKey(path), response.clone());

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) return;

  const html = await response.text();
  const assets = extractStaticAssets(html);
  await Promise.allSettled(assets.map((asset) => cacheAsset(asset)));
}

async function warmOfflineCache() {
  const pageResults = await Promise.allSettled(CORE_ROUTES.map((route) => cachePage(route)));
  await Promise.allSettled(CORE_ASSETS.map((asset) => cacheAsset(asset)));

  const rootCached = await caches.open(PAGE_CACHE).then((cache) => cache.match("/"));
  if (!rootCached) {
    const rootFailure = pageResults[0];
    throw rootFailure?.status === "rejected"
      ? rootFailure.reason
      : new Error("FocusLog app shell was not cached.");
  }
}

async function clearOldCaches() {
  const keys = await caches.keys();
  await Promise.all(
    keys
      .filter((key) => key.startsWith("focuslog-") && !key.startsWith(CACHE_VERSION))
      .map((key) => caches.delete(key)),
  );
}

async function networkFirstNavigation(event) {
  const key = navigationKey(event.request.url);

  try {
    const preloaded = await event.preloadResponse;
    const response = preloaded || (await fetch(event.request));
    if (isCacheableResponse(response)) {
      event.waitUntil(cachePage(key).catch(() => undefined));
    }
    return response;
  } catch {
    const pageCache = await caches.open(PAGE_CACHE);
    return (
      (await pageCache.match(key)) ||
      (await pageCache.match("/")) ||
      (await caches.match("/offline.html")) ||
      new Response("FocusLog is offline and its app shell is unavailable.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
    );
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (isCacheableResponse(response)) {
    const cache = await caches.open(ASSET_CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("install", (event) => {
  event.waitUntil(warmOfflineCache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await clearOldCaches();
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable();
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    void self.skipWaiting();
    return;
  }

  if (event.data?.type === "WARM_OFFLINE_CACHE") {
    event.waitUntil(
      warmOfflineCache()
        .then(() => event.ports[0]?.postMessage({ ok: true }))
        .catch((error) =>
          event.ports[0]?.postMessage({
            ok: false,
            error: error instanceof Error ? error.message : "Offline cache failed.",
          }),
        ),
    );
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(event));
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    /\.(?:css|js|mjs|png|jpg|jpeg|svg|webp|ico|woff2?|webmanifest)$/.test(url.pathname)
  ) {
    event.respondWith(cacheFirst(request));
  }
});
