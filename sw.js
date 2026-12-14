/* ============================================================
   CSDA 2027 Term Class — service worker
   ------------------------------------------------------------
   Responsibilities:
     1. Pre-cache the app shell so the calendar opens offline.
     2. Serve navigations network-first (fresh data wins) with the
        cached shell as the offline fallback.
     3. Serve the landing logo network-first, with an offline cache fallback;
        serve other static assets cache-first.

   Hard rules:
     - Live API traffic is NEVER touched. /api/pool, /api/enroll and
       /api/submit-to-terminal (and every other /api/* route) go straight
       to the network so
       enrollment submissions and pool joins are never served from
       a stale cache.
     - Non-GET requests are never intercepted.
     - Cross-origin requests are never intercepted.
   ============================================================ */

const VERSION = "csda-v4";
const SHELL_CACHE = `csda-shell-${VERSION}`;
const RUNTIME_CACHE = `csda-runtime-${VERSION}`;
const LOGO_PATH = "/art/termlogo2027.png";

/* The shell: the app document + the install assets. */
const SHELL_ASSETS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  LOGO_PATH,
];

/* Live routes — listed explicitly so the intent is auditable. */
const API_ROUTES = ["/api/pool", "/api/enroll", "/api/submit-to-terminal"];

const OFFLINE_FALLBACK = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>CSDA 2027 — offline</title>
<style>
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
       background:#F5EFE6;color:#231F20;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
       text-align:center;padding:24px}
  .card{max-width:420px}
  h1{font-size:22px;margin:0 0 10px}
  p{font-size:14px;line-height:1.6;color:#736B62;margin:0 0 8px}
  b{color:#231F20}
</style></head>
<body><div class="card">
  <h1>You're offline</h1>
  <p>The CSDA 2027 term calendar isn't cached yet. Reconnect to load the schedule, fees and enrollment.</p>
  <p><b>Cordillera School of Digital Arts, Inc.</b></p>
</div></body></html>`;

/** True for every live API route — these must never be cached. */
function isApiRequest(pathname) {
  return API_ROUTES.indexOf(pathname) !== -1 || pathname.indexOf("/api/") === 0;
}

/* ------------------------------------------------------------
   Install — pre-cache the shell, then take over.
   Each asset is cached independently so one missing optional file
   cannot abort the whole installation.
   ------------------------------------------------------------ */
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.all(
        SHELL_ASSETS.map(async (url) => {
          try {
            await cache.add(new Request(url, { cache: "reload" }));
          } catch (err) {
            /* Optional asset — carry on without it. */
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

/* ------------------------------------------------------------
   Activate — drop stale caches and claim open clients.
   ------------------------------------------------------------ */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.indexOf("csda-") === 0)
          .filter((key) => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

/* Allow the page to ask for an immediate takeover after an update. */
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

/* ------------------------------------------------------------
   Fetch — the only place requests are intercepted.
   ------------------------------------------------------------ */
self.addEventListener("fetch", (event) => {
  const request = event.request;

  /* Only safe, same-origin GETs are ever considered. */
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  /* Live data: pool joins and enrollments must never be cached or
     replayed from a stale response. Leave them to the network. */
  if (isApiRequest(url.pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }
  if (url.pathname === LOGO_PATH) {
    event.respondWith(handleLogo(request));
    return;
  }
  event.respondWith(handleAsset(request));
});

/** Navigations: network-first, cached shell as the offline fallback. */
async function handleNavigation(request) {
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) {
      try {
        const cache = await caches.open(SHELL_CACHE);
        await cache.put("/index.html", fresh.clone());
      } catch (err) {
        /* Storage full or response not cacheable — not fatal. */
      }
    }
    return fresh;
  } catch (err) {
    const cache = await caches.open(SHELL_CACHE);
    const cached =
      (await cache.match("/index.html")) || (await cache.match("/"));
    if (cached) return cached;
    return new Response(OFFLINE_FALLBACK, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }
}

/** Static assets: cache-first, filling the runtime cache on a miss. */
async function handleAsset(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;

  const response = await fetch(request);
  if (response && response.ok && response.type === "basic") {
    try {
      await cache.put(request, response.clone());
    } catch (err) {
      /* Not cacheable — ignore. */
    }
  }
  return response;
}

/** The landing logo stays fresh online and remains available offline. */
async function handleLogo(request) {
  const runtimeCache = await caches.open(RUNTIME_CACHE);
  try {
    const response = await fetch(request, { cache: "no-cache" });
    if (response && response.ok && response.type === "basic") {
      try {
        await runtimeCache.put(request, response.clone());
      } catch (err) {
        /* Storage full or response not cacheable — not fatal. */
      }
    }
    return response;
  } catch (err) {
    const runtimeHit = await runtimeCache.match(request);
    if (runtimeHit) return runtimeHit;
    const shellCache = await caches.open(SHELL_CACHE);
    const shellHit = await shellCache.match(request);
    if (shellHit) return shellHit;
    throw err;
  }
}
