// Back of the souvenir card: one AI-drawn fashion sketch of the visitor. It is
// only a picture; outfit and setting changes belong to the pixel front.
import React, { useEffect, useRef, useState } from 'react';
import { CARD_W, CARD_H, drawSouvenir, renderSouvenirBlob, souvenirFilename } from './souvenir-card.js';
import { requestDownload } from './export-card.js';

export const loadImage = url => new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('The sketch could not be shown.')); img.src = url; });

export default function CardBack({ back, nickname, onRetry }) {
  const ref = useRef(null), [note, setNote] = useState('');
  useEffect(() => { const ctx = ref.current?.getContext('2d'); if (ctx) drawSouvenir(ctx, back.image || null, { side: 'fashion', nickname }); }, [back.image, nickname]);
  async function save() {
    try {
      const blob = await renderSouvenirBlob(back.image, { side: 'fashion', nickname });
      const url = URL.createObjectURL(blob), ok = requestDownload(url, document, souvenirFilename('fashion')); setTimeout(() => URL.revokeObjectURL(url), 60000);
      setNote(ok ? 'Download requested for the back. Look in Photos, Files or Downloads.' : 'The download could not start. Press and hold the card to save it.');
    } catch (e) { setNote(e.message); }
  }
  return <div className="cqpp-back">
    <div className={`cqpp-souvenir-card ${back.status === 'pending' ? 'is-busy' : ''}`}>
      <canvas ref={ref} width={CARD_W} height={CARD_H} className="cqpp-souvenir-face" role="img" aria-label={back.status === 'ready' ? `Back of the card: an AI fashion sketch of ${nickname}` : 'Back of the card'}/>
      {back.status === 'pending' && <div className="cqpp-souvenir-veil" role="status" aria-live="polite"><div className="cqpp-loader" aria-hidden="true"><i/><i/><i/><i/><i/></div><span>Sketching you…</span></div>}
    </div>
    {back.status === 'failed' && <p className="cqpp-alert" role="alert">{back.error || 'The sketch could not be drawn.'}</p>}
    <div className="cqpp-actions">
      {back.status === 'ready' && <button type="button" className="cqpp-btn cqpp-btn-primary" onClick={save}>Save the back</button>}
      {back.status === 'failed' && onRetry && <button type="button" className="cqpp-btn" onClick={onRetry}>Try the sketch again</button>}
      <p className="cqpp-hint cqpp-center" role="status" aria-live="polite">{note || (back.status === 'ready' ? 'Drawn by AI from your photo. The photo itself is not saved.' : back.status === 'pending' ? 'This takes a few seconds.' : '')}</p>
    </div>
  </div>;
}
