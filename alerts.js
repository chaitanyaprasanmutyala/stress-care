// Local, opt-in timer alerts only. No push subscription or request interception.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const tab = windows.find((client) =>
        client.url.startsWith(self.registration.scope),
      );
      if (tab) return tab.focus();
      return self.clients.openWindow(self.registration.scope);
    })(),
  );
});
