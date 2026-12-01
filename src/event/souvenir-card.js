// Two-sided souvenir card, 1080 x 1350 per side. The front carries the pixel
// drawing and the back the fashion sketch; both share one frame so they read as
// one object. Drawn with canvas calls only, so preview and saved PNG are identical.
import { CARD_W, CARD_H, drawPixelText, pixelTextWidth } from './render-card.js';

export { CARD_W, CARD_H };
export const SOUVENIR_EVENT = 'CMU-SV PITCH NIGHT';
export const SOUVENIR_LINE = 'A SOUVENIR FOR OUR JUDGES';
const INK = '#263E33', PAPER = '#FFFDF6', STAMP = '#D4573F';
const SIDE = Object.freeze({ pixel: { tag: 'PIXEL SIDE', frame: '#D9D2EE', deep: '#B9AEDC' }, fashion: { tag: 'SKETCH SIDE', frame: '#F1D9C7', deep: '#DDB79C' } });
// The drawing sits in a 2:3 window, the shape the image model returns.
export const ART = Object.freeze({ x: 190, y: 150, w: 700, h: 1050 });
export const souvenirFilename = side => `closet-quest-souvenir-${side === 'fashion' ? 'sketch' : 'pixel'}.png`;
const clean = text => String(text || '').toUpperCase().replace(/[^A-Z0-9 .\-/!]/g, ' ').replace(/\s+/g, ' ').trim();

// What the card says, as plain data. Used by the drawing code, the screen-reader label and the tests.
export function describeSouvenir({ side = 'pixel', nickname = '', outfit = '', scene = '' } = {}) {
  const look = [clean(outfit), clean(scene)].filter(Boolean).join(' / ');
  return { side: SIDE[side] ? side : 'pixel', tag: (SIDE[side] || SIDE.pixel).tag, title: 'CLOSET QUEST', event: SOUVENIR_EVENT, line: SOUVENIR_LINE, name: clean(nickname).slice(0, 20), look: look.slice(0, 44) };
}

export function drawSouvenir(ctx, image, options = {}) {
  const d = describeSouvenir(options), colors = SIDE[d.side];
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = colors.frame; ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = colors.deep; ctx.fillRect(40, 40, CARD_W - 60, CARD_H - 60);
  ctx.fillStyle = PAPER; ctx.fillRect(30, 30, CARD_W - 60, CARD_H - 60);
  drawPixelText(ctx, d.title, 70, 66, 6, INK, 1);
  drawPixelText(ctx, d.tag, CARD_W - 70 - pixelTextWidth(d.tag, 4), 74, 4, STAMP, 1);
  ctx.fillStyle = INK; ctx.fillRect(70, 124, CARD_W - 140, 4);
  // Drawing window with a hard offset shadow, like a mounted print.
  ctx.fillStyle = colors.deep; ctx.fillRect(ART.x + 14, ART.y + 14, ART.w, ART.h);
  ctx.fillStyle = '#E4ECD9'; ctx.fillRect(ART.x, ART.y, ART.w, ART.h);
  if (image && image.width > 0 && image.height > 0) {
    // Cover the window without distortion; a figure is centred, so trim evenly.
    const scale = Math.max(ART.w / image.width, ART.h / image.height), sw = ART.w / scale, sh = ART.h / scale;
    ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, ART.x, ART.y, ART.w, ART.h);
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.strokeRect(ART.x + 3, ART.y + 3, ART.w - 6, ART.h - 6);
  // Side rails
  for (const x of [70, CARD_W - 70 - 60]) { ctx.fillStyle = colors.frame; ctx.fillRect(x, ART.y, 60, ART.h); ctx.fillStyle = PAPER; for (let y = ART.y + 30; y < ART.y + ART.h - 30; y += 60) ctx.fillRect(x + 20, y, 20, 20); }
  // Footer: name and look on the first row, event and dedication on the second.
  const base = ART.y + ART.h + 28, right = CARD_W - 70;
  if (d.name) drawPixelText(ctx, d.name, 70, base, 5, INK, 1);
  // The look line gives way to a long name instead of colliding with it.
  const room = Math.floor((right - 70 - (d.name ? pixelTextWidth(d.name, 5) + 36 : 0)) / 18), first = d.look.split(' / ')[0], look = d.look.length <= room ? d.look : first.length <= room ? first : '';
  if (look.length >= 6) drawPixelText(ctx, look, right - pixelTextWidth(look, 3), base + 10, 3, INK);
  drawPixelText(ctx, d.event, 70, base + 54, 4, STAMP, 1);
  drawPixelText(ctx, d.line, right - pixelTextWidth(d.line, 3), base + 58, 3, INK);
  return d;
}

const browserCanvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
export function renderSouvenirBlob(image, options, { createCanvas = browserCanvas } = {}) {
  return new Promise((resolve, reject) => {
    try {
      const canvas = createCanvas(CARD_W, CARD_H); drawSouvenir(canvas.getContext('2d'), image, options);
      canvas.toBlob(blob => { canvas.width = 1; canvas.height = 1; blob ? resolve(blob) : reject(new Error('The card could not be made. Try again.')); }, 'image/png');
    } catch { reject(new Error('The card could not be made. Try again.')); }
  });
}
