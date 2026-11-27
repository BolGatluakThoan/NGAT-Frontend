const shellCacheName = 'ngat-app-shell-v1'
const contentAssetCacheName = 'ngat-content-assets-v1'
const shellAssetPattern = /\/assets\/[^"']+\.(?:js|css)(?:\?[^"']*)?/g

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const response = await fetch('/index.html', { cache: 'reload' })
    if (!response.ok) throw new Error(`Could not cache the app shell (${response.status}).`)

    const cache = await caches.open(shellCacheName)
    const html = await response.clone().text()
    await cache.put('/index.html', response)
    await cache.put('/', new Response(html, {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }))

    const assets = [...new Set(html.match(shellAssetPattern) ?? [])]
    await Promise.all(assets.map(async (asset) => {
      const assetResponse = await fetch(asset, { cache: 'reload' })
      if (!assetResponse.ok) throw new Error(`Could not cache app asset ${asset} (${assetResponse.status}).`)
      await cache.put(asset, assetResponse)
    }))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys()
    await Promise.all(cacheNames
      .filter((name) => name.startsWith('ngat-app-shell-') && name !== shellCacheName)
      .map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (
      await caches.match('/index.html')
      ?? new Response('The app has not been downloaded for offline use yet.', { status: 503 })
    )))
    return
  }

  if (request.destination === 'image') {
    event.respondWith((async () => {
      const cache = await caches.open(contentAssetCacheName)
      try {
        const response = await fetch(request)
        if (response.ok) await cache.put(request, response.clone())
        return response
      } catch {
        return (await cache.match(request, { ignoreVary: true }))
          ?? new Response('', { status: 504, statusText: 'Image unavailable offline' })
      }
    })())
    return
  }

  if (url.pathname.startsWith('/api/v1/')) return

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith((async () => {
      const cache = await caches.open(shellCacheName)
      try {
        const response = await fetch(request)
        if (response.ok) await cache.put(request, response.clone())
        return response
      } catch {
        return (await cache.match(request, { ignoreVary: true }))
          ?? new Response('This app file is not available offline.', { status: 504 })
      }
    })())
  }
})
