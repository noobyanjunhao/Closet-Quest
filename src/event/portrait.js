// AI-drawn souvenir: sends the consented photo to this app's own server, which
// asks an image model to draw a new character in one of two styles. Nothing is
// stored in the browser; the drawings live in page memory until the visitor leaves.
import { encodePhoto } from './likeness.js';

export const PORTRAIT_ENDPOINT = '/api/event/pixel-passport/portrait';
export const PORTRAIT_TIMEOUT_MS = 95000;
export const SIDES = Object.freeze([{ id: 'pixel', label: 'Pixel side' }, { id: 'fashion', label: 'Sketch side' }]);
const FALLBACK = 'The character could not be drawn right now. Try again, or build yours by hand.';

// Resolves with the server's options, or null when AI drawing is off or used up.
export async function portraitInfo({ fetchImpl = globalThis.fetch } = {}) {
  try {
    const response = await fetchImpl(PORTRAIT_ENDPOINT, { method: 'GET', credentials: 'omit', cache: 'no-store' });
    const info = response.ok ? await response.json() : null;
    const list = value => Array.isArray(value) && value.length > 0 && value.every(o => o && typeof o.id === 'string' && typeof o.label === 'string');
    if (!info || info.available !== true || !SIDES.every(side => info.styles?.includes(side.id)) || !list(info.outfits) || !list(info.scenes)) return null;
    return { outfits: info.outfits, scenes: info.scenes, perVisitor: Number.isInteger(info.perVisitor) ? info.perVisitor : null };
  } catch { return null; }
}

// Resolves with { url, left }: a data URL of the drawing and the visitor's remaining drawings.
export async function requestPortrait(image, { style, outfit, scene }, { fetchImpl = globalThis.fetch, signal, timeoutMs = PORTRAIT_TIMEOUT_MS } = {}) {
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
