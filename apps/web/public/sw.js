const CACHE = "meredian-public-v1";
const menu = "/api/menu";
const pages = /^\/(menu(?:\/[^/]+)?|offers|about|contact)?$/;
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll([
          "/",
          "/manifest.webmanifest",
          "/icons/icon-192.png",
          "/icons/icon-512.png",
        ]),
      ),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) => key.startsWith("meredian-public-") && key !== CACHE,
            )
            .map((key) => caches.delete(key)),
        ),
      ),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const navigation =
    request.mode === "navigate" && pages.test(url.pathname) && !url.search;
  const asset = /^\/(assets|images|icons)\//.test(url.pathname);
  if (!navigation && !asset && !(url.pathname === menu && !url.search)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const result = await fetch(request);
        if (result.ok) await cache.put(request, result.clone());
        return result;
      } catch {
        return (
          (await cache.match(request)) ||
          (navigation && (await cache.match("/"))) ||
          Response.error()
        );
      }
    })(),
  );
});
