const getApiUrl = () => {
  const origin = self.location.origin;
  return origin.includes(':5173') ? origin.replace(':5173', ':5000') : 'http://localhost:5000';
};

self.addEventListener('install', event => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', event => {
  const action = event.action; // 'accept' or 'reject' or '' (main notification click)
  const orderId = event.notification.data?.orderId;

  // Close the notification toast immediately
  event.notification.close();

  if (action === 'accept' || action === 'reject') {
    const endpoint = action === 'accept' ? 'accept' : 'reject';
    const apiUrl = `${getApiUrl()}/api/admin/orders/${orderId}/${endpoint}`;

    // Execute background fetch directly from the service worker
    event.waitUntil(
      fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })
      .then(res => {
        if (!res.ok) {
          throw new Error('Notification action request failed');
        }
        return res.json();
      })
      .then(data => {
        // Broadcast success and updated order details back to all active browser windows
        return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
          for (const client of clients) {
            client.postMessage({
              type: 'NOTIFICATION_ACTION_SUCCESS',
              action: action,
              orderId: orderId,
              order: data.order
            });
          }
        });
      })
      .catch(err => {
        console.error('Failed to process click action inside service worker:', err);
      })
    );
  } else {
    // General body click: Focus or open the operator window
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
        for (const client of clients) {
          if ('focus' in client) {
            client.focus();
            return;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow('/admin');
        }
      })
    );
  }
});
