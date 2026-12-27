import { NetworkOnly, Serwist } from "serwist";

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  clientsClaim: true,
  skipWaiting: true,
  runtimeCaching: [
    {
      matcher: ({ request, sameOrigin, url }) =>
        sameOrigin &&
        request.mode === "navigate" &&
        url.pathname !== "/api" &&
        !url.pathname.startsWith("/api/"),
      handler: new NetworkOnly(),
    },
  ],
  fallbacks: {
    entries: [
      {
        url: "/offline.html",
        matcher: ({ request }) => request.mode === "navigate",
      },
    ],
  },
});

serwist.addEventListeners();

// No runtime caching of API responses, sessions, payments or order details.

// Keep notification text and destinations fixed; never trust arbitrary URLs
// or include customer details in a notification.
self.addEventListener("push", (event) => {
  let kind = "unknown";
  try {
    kind = event.data?.json()?.kind;
  } catch {
    // Display a safe generic message even if the payload cannot be parsed.
  }

  const body = kind === "test"
    ? "Test notification from Pa'din Kopi."
    : kind === "test_payment"
      ? "A test receipt is ready for review."
      : kind === "payment_submitted"
        ? "A new payment receipt is ready for verification."
        : "Open the dashboard to check for updates.";

  event.waitUntil(self.registration.showNotification("Pa'din Kopi Ais Nilai", {
    body,
    icon: "/icons/icon-192.png",
    data: { isTest: kind === "test_payment" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.isTest
    ? "/admin/orders?view=test"
    : "/admin/orders";
  const target = new URL(path, self.location.origin).href;

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((client) => client.url === target);
    if (existing) return existing.focus();
    return self.clients.openWindow(target);
  })());
});
