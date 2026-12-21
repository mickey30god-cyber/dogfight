/* 犬關羽：墨影塔防 PWA Service Worker v10.0.2 (開機自動追版) */
const CACHE_NAME = "dogguanyu-pwa-v1002";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (event.request.headers.get("range")) return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (/\.(?:mp3|wav|ogg|m4a)$/i.test(url.pathname)) return;

  const isCode = event.request.mode === "navigate" ||
    /\.(?:html|js|css|json)$/i.test(url.pathname) ||
    url.pathname.endsWith("/");

  const netReq = isCode ? new Request(event.request, { cache: "no-store" }) : event.request;

  event.respondWith(
    fetch(netReq)
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
