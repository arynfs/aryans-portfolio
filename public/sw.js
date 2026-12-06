/*
 * Service worker so the portfolio still opens without internet (and shows the
 * offline Batman game). Network first for everything: when online you always get
 * the latest version, and each response is copied into the cache. When the
 * network fails, the cached copy is used instead.
 */
const CACHE = "portfolio-v1"
const SCOPE = self.registration.scope          // e.g. https://arynfs.github.io/aryans-portfolio/

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE).then(cache => cache.addAll([SCOPE, SCOPE + "index.html"]).catch(() => {}))
    )
    self.skipWaiting()
})

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    )
})

self.addEventListener("fetch", (event) => {
    const req = event.request
    if (req.method !== "GET") return
    const url = new URL(req.url)
    if (url.origin !== self.location.origin) return

    event.respondWith(
        fetch(req)
            .then(res => {
                if (res.ok && res.type === "basic") {
                    const copy = res.clone()
                    caches.open(CACHE).then(cache => cache.put(req, copy))
                }
                return res
            })
            .catch(async () => {
                const cached = await caches.match(req, {ignoreSearch: req.mode === "navigate"})
                if (cached) return cached
                if (req.mode === "navigate") return caches.match(SCOPE + "index.html")
                return Response.error()
            })
    )
})
