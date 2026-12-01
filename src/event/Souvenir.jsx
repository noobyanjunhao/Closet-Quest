// The AI-drawn souvenir: one photo becomes a two-sided card, pixel art on the
// front and a fashion sketch on the back. Visitors can try a stylist's outfit
// or a new setting; each change redraws both sides within a per-visitor limit.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SIDES, encodePhoto, requestPortrait } from './portrait.js';
import { CARD_W, CARD_H, drawSouvenir, renderSouvenirBlob, souvenirFilename } from './souvenir-card.js';
import { requestDownload } from './export-card.js';

const loadImage = url => new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('The drawing could not be shown. Try again.')); img.src = url; });

function CardFace({ image, side, nickname, outfit, scene, hidden }) {
  const ref = useRef(null);
  useEffect(() => { const ctx = ref.current?.getContext('2d'); if (ctx) drawSouvenir(ctx, image, { side, nickname, outfit, scene }); }, [image, side, nickname, outfit, scene]);
  return <canvas ref={ref} width={CARD_W} height={CARD_H} className="cqpp-souvenir-face" hidden={hidden} role="img" aria-label={`${side === 'fashion' ? 'Fashion sketch' : 'Pixel art'} side of the souvenir card for ${nickname}`}/>;
}

export default function Souvenir({ photo, nickname, info, onHand, onStartOver }) {
  const [look, setLook] = useState({ outfit: info.outfits[0].id, scene: info.scenes[0].id });   // what the card shows
  const [pick, setPick] = useState(look);                                                        // what the chips show
  const [images, setImages] = useState({ pixel: null, fashion: null });
  const [busy, setBusy] = useState(true), [error, setError] = useState(''), [left, setLeft] = useState(info.perVisitor), [side, setSide] = useState('pixel'), [note, setNote] = useState('');
  const encoded = useRef(null), abort = useRef(null), alive = useRef(true);
  const label = (list, id) => list.find(o => o.id === id)?.label || '';

  const draw = useCallback(async next => {
    abort.current?.abort(); const controller = new AbortController(); abort.current = controller;
    setBusy(true); setError(''); setNote('');
    try {
      encoded.current ||= await encodePhoto(photo);
      // Both sides are requested together so the card changes as one object.
      const results = await Promise.all(SIDES.map(s => requestPortrait(encoded.current, { style: s.id, ...next }, { signal: controller.signal })));
      const loaded = await Promise.all(results.map(r => loadImage(r.url)));
      if (!alive.current || controller.signal.aborted) return;
      setImages(Object.fromEntries(SIDES.map((s, i) => [s.id, loaded[i]]))); setLook(next);
      const remaining = results.map(r => r.left).filter(Number.isInteger); if (remaining.length) setLeft(Math.min(...remaining));
    } catch (e) { if (alive.current && !controller.signal.aborted) { setError(e.message); setPick(current => current); } }
    finally { if (alive.current && !controller.signal.aborted) setBusy(false); }
  }, [photo]);
  useEffect(() => { alive.current = true; draw(look); return () => { alive.current = false; abort.current?.abort(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = Boolean(images.pixel && images.fashion), changed = pick.outfit !== look.outfit || pick.scene !== look.scene;
  const canRedraw = left === null || left >= SIDES.length;
  async function save(which) {
    try {
      const blob = await renderSouvenirBlob(images[which], { side: which, nickname, outfit: label(info.outfits, look.outfit), scene: label(info.scenes, look.scene) });
      const url = URL.createObjectURL(blob); const ok = requestDownload(url, document, souvenirFilename(which)); setTimeout(() => URL.revokeObjectURL(url), 60000);
      setNote(ok ? `Download requested for the ${which === 'fashion' ? 'sketch' : 'pixel'} side. Check your downloads.` : 'The download could not start. Press and hold the card to save it.');
    } catch (e) { setNote(e.message); }
  }
  const outfitLabel = label(info.outfits, look.outfit), sceneLabel = label(info.scenes, look.scene);

  return <main className="cqpp-screen cqpp-souvenir">
    <h1 tabIndex={-1}>{!ready && busy ? 'Drawing your souvenir…' : ready ? 'Your Pitch Night souvenir' : 'That did not work.'}</h1>
    {!ready && busy && <div className="cqpp-building" role="status" aria-live="polite">
      <div className="cqpp-loader" aria-hidden="true"><i/><i/><i/><i/><i/></div>
      <p className="cqpp-lead">Two artists are at work: one in pixels, one with a fashion sketchbook. This takes about ten seconds.</p>
    </div>}
    {error && <p className="cqpp-alert" role="alert">{error}</p>}
    {!ready && !busy && <div className="cqpp-actions">
      <button type="button" className="cqpp-btn cqpp-btn-primary" onClick={() => draw(pick)}>Try again</button>
      <button type="button" className="cqpp-btn" onClick={onHand}>Build by hand instead</button>
    </div>}
    {ready && <>
      <div className={`cqpp-souvenir-card ${busy ? 'is-busy' : ''}`} data-side={side}>
        {SIDES.map(s => <CardFace key={s.id} image={images[s.id]} side={s.id} nickname={nickname} outfit={outfitLabel} scene={sceneLabel} hidden={side !== s.id}/>)}
        {busy && <div className="cqpp-souvenir-veil" role="status" aria-live="polite"><div className="cqpp-loader" aria-hidden="true"><i/><i/><i/><i/><i/></div><span>Redrawing both sides…</span></div>}
      </div>
      <div className="cqpp-souvenir-flip" role="group" aria-label="Card side">
        {SIDES.map(s => <button key={s.id} type="button" className={`cqpp-chip ${side === s.id ? 'is-on' : ''}`} aria-pressed={side === s.id} onClick={() => setSide(s.id)}>{s.id === 'pixel' ? 'Front · Pixel' : 'Back · Fashion sketch'}</button>)}
      </div>
      <section className="cqpp-field" aria-label="Stylist outfit picks">
        <h2 className="cqpp-label">Try a stylist pick</h2>
        <div className="cqpp-chips">{info.outfits.map(o => <button key={o.id} type="button" className={`cqpp-chip ${pick.outfit === o.id ? 'is-on' : ''}`} aria-pressed={pick.outfit === o.id} disabled={busy} onClick={() => setPick(p => ({ ...p, outfit: o.id }))}>{o.label}</button>)}</div>
      </section>
      <section className="cqpp-field" aria-label="Setting">
        <h2 className="cqpp-label">Change the setting</h2>
        <div className="cqpp-chips">{info.scenes.map(o => <button key={o.id} type="button" className={`cqpp-chip ${pick.scene === o.id ? 'is-on' : ''}`} aria-pressed={pick.scene === o.id} disabled={busy} onClick={() => setPick(p => ({ ...p, scene: o.id }))}>{o.label}</button>)}</div>
      </section>
      <div className="cqpp-actions">
        {changed && <button type="button" className="cqpp-btn cqpp-btn-primary" disabled={busy || !canRedraw} onClick={() => draw(pick)}>Redraw with this look</button>}
        <button type="button" className={`cqpp-btn ${changed ? '' : 'cqpp-btn-primary'}`} disabled={busy} onClick={() => save('pixel')}>Save front</button>
        <button type="button" className="cqpp-btn" disabled={busy} onClick={() => save('fashion')}>Save back</button>
        <button type="button" className="cqpp-btn cqpp-btn-quiet" onClick={onStartOver}>Start over</button>
      </div>
      <p className="cqpp-hint cqpp-center" aria-live="polite">{note || (left === null ? 'Each redraw makes two new drawings.' : canRedraw ? `Each redraw makes two new drawings. You have ${Math.floor(left / SIDES.length)} redraw${Math.floor(left / SIDES.length) === 1 ? '' : 's'} left.` : 'You have used all your redraws. Save the card you like best.')}</p>
      <p className="cqpp-hint cqpp-center">Drawn by AI from your photo. The photo is not saved, and the card exists only on this screen until you save it.</p>
    </>}
  </main>;
}
