/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: (string | { url: string; revision: string | null })[] };

/*
 * The whole app, its pictures and its sounds are stored on the first visit, so
 * activities open with no network. API replies are never cached here: results
 * live in IndexedDB, where they can be queued and counted.
 */
void self.skipWaiting();
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

const appShell = createHandlerBoundToURL('/index.html');
self.addEventListener('fetch', (event) => {
  const isPage = event.request.mode === 'navigate' && !new URL(event.request.url).pathname.startsWith('/api');
  if (isPage) event.respondWith(appShell({ request: event.request, event, url: new URL(event.request.url) }));
});
