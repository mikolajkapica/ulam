/// <reference lib="webworker" />
import { build, files, version } from "$service-worker";

const CACHE = `ulam-cache-${version}`;
const NAVIGATION_SHELLS = ["/", "/app", "/auth"] as const;
const ASSETS = [...build, ...files, ...NAVIGATION_SHELLS];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(handleNavigationRequest(request));
    return;
  }

  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    // Remote query reads must always hit the network so they don't get stuck
    // on an old cached value after server-side state changes.
    if (isRemoteQueryRequest(url)) {
      return;
    }

    event.respondWith(cacheFirst(request));
  }
});

function shouldIgnoreSearch(request: Request) {
  const url = new URL(request.url);
  return (
    request.destination === "script" ||
    request.destination === "style" ||
    request.destination === "worker" ||
    request.destination === "font" ||
    request.destination === "image" ||
    url.pathname.endsWith("/__data.json")
  );
}

function isRemoteQueryRequest(url: URL) {
  return url.pathname.includes("/_app/remote/");
}

function buildOfflineAppDataFallback(request: Request) {
  const url = new URL(request.url);
  if (!url.pathname.endsWith("/__data.json")) {
    return null;
  }

  const routePath = url.pathname.slice(0, -"/__data.json".length) || "/";
  if (!routePath.startsWith("/app")) {
    return null;
  }

  // App routes are client-only and don't rely on server data. Provide the
  // minimal data envelope so offline deep reloads can boot without route warmup.
  const isSheetRoute = /\/s-[^/]+(?:\/p-[^/]+)?$/.test(routePath);
  const nodes = isSheetRoute
    ? [null, null, null, null]
    : [null, null, null];

  return new Response(JSON.stringify({ type: "data", nodes }), {
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
    },
  });
}

async function matchFromCache(request: Request) {
  const directMatch = await caches.match(request);
  if (directMatch) {
    return directMatch;
  }

  if (!shouldIgnoreSearch(request)) {
    return null;
  }

  return caches.match(request, { ignoreSearch: true });
}

async function handleNavigationRequest(request: Request) {
  const url = new URL(request.url);

  const resolveFallback = async () => {
    const exactCandidates = [
      request,
      url.toString(),
      url.pathname,
    ] as const;

    for (const candidate of exactCandidates) {
      const exact = await caches.match(candidate, {
        ignoreSearch: true,
        ignoreVary: true,
      });
      if (exact?.ok) {
        return exact;
      }
    }

    const fallbackCandidates =
      url.pathname.startsWith("/app/")
        ? ["/app", "/"]
        : url.pathname.startsWith("/auth")
          ? ["/auth", "/"]
          : ["/"];

    for (const candidate of fallbackCandidates) {
      const fallback = await caches.match(candidate);
      if (fallback?.ok) {
        return fallback;
      }
    }

    return null;
  };

  try {
    const response = await fetch(request);

    if (response.ok) {
      const cache = await caches.open(CACHE);
      cache.put(request, response.clone());
      return response;
    }

    const fallback = await resolveFallback();
    if (fallback) {
      return fallback;
    }

    return response;
  } catch {
    const fallback = await resolveFallback();
    if (fallback) {
      return fallback;
    }

    return new Response("Offline", {
      status: 503,
      statusText: "Offline",
    });
  }
}

async function cacheFirst(request: Request) {
  const cached = await matchFromCache(request);
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    // Cache only successful same-origin responses.
    if (response.ok && response.type !== "error") {
      const cache = await caches.open(CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const fallback = await matchFromCache(request);
    if (fallback) {
      return fallback;
    }

    const appDataFallback = buildOfflineAppDataFallback(request);
    if (appDataFallback) {
      return appDataFallback;
    }

    // Keep failure semantics for missing subresources (scripts/styles/etc).
    return Response.error();
  }
}
