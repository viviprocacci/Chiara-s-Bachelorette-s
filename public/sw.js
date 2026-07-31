const CACHE = 'chiara-bach-v2'
const TILE_CACHE = 'chiara-bach-tiles-v1'
const MAX_TILES = 400
const ASSETS = ['/', '/index.html', '/icons/icon.svg']

const TILE_HOSTS = ['tile.openstreetmap.org', 'tiles.openseamap.org']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE && k !== TILE_CACHE).map((k) => caches.delete(k)),
      ),
    ).then(() => self.clients.claim()),
  )
})

async function trimCache(name, maxEntries) {
  const cache = await caches.open(name)
  const keys = await cache.keys()
  if (keys.length > maxEntries) {
    await Promise.all(keys.slice(0, keys.length - maxEntries).map((k) => cache.delete(k)))
  }
}

// Map tiles: cache-first so the chart keeps rendering offshore with no signal,
// and previously viewed areas don't re-download.
async function tileStrategy(request) {
  const cache = await caches.open(TILE_CACHE)
  const cached = await cache.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok || response.type === 'opaque') {
    cache.put(request, response.clone())
    trimCache(TILE_CACHE, MAX_TILES)
  }
  return response
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)

  if (TILE_HOSTS.some((host) => url.hostname.endsWith(host))) {
    event.respondWith(tileStrategy(event.request))
    return
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone()
        caches.open(CACHE).then((cache) => cache.put(event.request, clone))
        return response
      })
      .catch(() => caches.match(event.request)),
  )
})

self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? { title: 'Chiara Bachelorette', body: 'New update!' }
  event.waitUntil(
    self.registration.showNotification(data.title ?? 'Update', {
      body: data.body ?? data.message,
      icon: '/icons/icon.svg',
      badge: '/icons/icon.svg',
    }),
  )
})
