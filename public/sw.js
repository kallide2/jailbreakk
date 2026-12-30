// Service worker mínimo: só mostra o aviso de voz e leva a pessoa de volta ao chat ao tocar.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
      const janela = janelas.find((c) => 'focus' in c);
      return janela ? janela.focus() : self.clients.openWindow('/');
    })
  );
});
