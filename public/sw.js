self.addEventListener('push', (event) => {
  let payload = { title: 'GeoTime', body: 'Du har fått en ny notis.' }

  if (event.data) {
    try {
      payload = event.data.json()
    } catch {
      const text = event.data.text()
      payload = { title: 'GeoTime', body: text || payload.body }
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || 'GeoTime', {
      body: payload.body || '',
      icon: '/next.svg',
      badge: '/next.svg',
      data: payload.url || '/',
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      const targetUrl = event.notification.data || '/'

      for (const client of windowClients) {
        if ('focus' in client && client.url.includes(targetUrl)) {
          return client.focus()
        }
      }

      if (clients.openWindow) {
        return clients.openWindow(targetUrl)
      }

      return undefined
    })
  )
})
