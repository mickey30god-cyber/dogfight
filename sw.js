/* 犬關羽：墨影塔防 PWA Service Worker v3.51 (即時自動更新版) */
const CACHE_NAME = "dogguanyu-pwa-v351";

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
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // HTML / JS / CSS / manifest 強制繞過 HTTP 快取直接抓最新（離線才退回快取）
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
