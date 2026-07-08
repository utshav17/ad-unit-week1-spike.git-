// ~1KB analytics pixel — part of the IAB size budget. No external SDK, no
// cookies, no PII. Uses navigator.sendBeacon (fire-and-forget) with an
// image fallback. Week 6 will point ENDPOINT at a Cloudflare Worker.
const ENDPOINT = ''; // e.g. 'https://ingest.example.com/e'
const SESSION = Math.random().toString(36).slice(2, 10);

export function track(event, data) {
  const payload = { e: event, t: Date.now(), s: SESSION, ...(data || {}) };
  if (!ENDPOINT) {
    console.debug('[analytics]', payload);
    return;
  }
  try {
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      navigator.sendBeacon(ENDPOINT, body);
    } else {
      const img = new Image();
      img.src = ENDPOINT + '?d=' + encodeURIComponent(body);
    }
  } catch (_) {
    /* never let analytics break the ad */
  }
}
