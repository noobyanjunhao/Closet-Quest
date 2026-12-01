// Back of the souvenir card: sends the consented photo to this app's own server,
// which asks an image model to draw a new fashion sketch of the visitor. Nothing
// is stored in the browser; the drawing lives in page memory until the visitor leaves.
import { encodePhoto } from './likeness.js';

export const PORTRAIT_ENDPOINT = '/api/event/pixel-passport/portrait';
export const PORTRAIT_TIMEOUT_MS = 95000;
export const BACK_STYLE = 'fashion';
const FALLBACK = 'The sketch could not be drawn right now. Your pixel card still works.';

// True when the server says AI drawing is on, within its limit and offers the back-side style.
export async function portraitAvailable({ fetchImpl = globalThis.fetch } = {}) {
  try {
    const response = await fetchImpl(PORTRAIT_ENDPOINT, { method: 'GET', credentials: 'omit', cache: 'no-store' });
    const info = response.ok ? await response.json() : null;
    return Boolean(info && info.available === true && Array.isArray(info.styles) && info.styles.includes(BACK_STYLE));
  } catch { return false; }
}

// Resolves with { url, left }: a data URL of the drawing and the visitor's remaining drawings.
export async function requestPortrait(image, { style = BACK_STYLE, outfit = 'original', scene = 'studio' } = {}, { fetchImpl = globalThis.fetch, signal, timeoutMs = PORTRAIT_TIMEOUT_MS } = {}) {
  const deadline = AbortSignal.timeout(timeoutMs);
  let response;
  try {
    response = await fetchImpl(PORTRAIT_ENDPOINT, { method: 'POST', credentials: 'omit', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ consent: true, image, style, outfit, scene }), signal: signal ? AbortSignal.any([signal, deadline]) : deadline });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(deadline.aborted ? 'That took too long. Try again.' : 'No connection right now. Try again.');
  }
  let body = null; try { body = await response.json(); } catch { /* handled below */ }
  if (!response.ok) throw new Error(typeof body?.error === 'string' && body.error.length <= 200 ? body.error : FALLBACK);
  if (typeof body?.image !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.image)) throw new Error(FALLBACK);
  return { url: `data:image/jpeg;base64,${body.image}`, left: Number.isInteger(body.left) ? body.left : null };
}

export { encodePhoto };
