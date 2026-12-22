/* 犬關羽：墨影塔防 PWA Service Worker v10.6.10 (輕量外殼快取・自動清舊版垃圾) */
const CACHE_NAME = "dogguanyu-pwa-v10610";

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

  // 🧹 v10.6.10 嚴格防垃圾堆積：大型圖片與音檔不寫入 Service Worker Cache（圖片統一交由 art.js 壓縮單份存 IndexedDB！）
  const isCode = event.request.mode === "navigate" ||
    /\.(?:html|js|css|json)$/i.test(url.pathname) ||
    url.pathname.endsWith("/");
  if (!isCode) return;

  const netReq = new Request(event.request, { cache: "no-store" });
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
