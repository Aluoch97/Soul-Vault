/* ── Playlist covers (Dec 19, 2026, Nick) ──
   Any playlist (Soul's Picks too) can have its own cover instead of the four-song mosaic. In the playlist editor: "Upload a picture", "Make a cover" (draws one right here
   in the browser: a colour style, the name, optionally the song covers blurred behind it) and "Remove" (back to the mosaic). The picture is stored as img/<id>/<t|400|1200>
   like every cover, and the playlist keeps only the id (`cover`, saved by savePlaylist at the edge). Nothing is uploaded until the owner taps a button. */
const plCoverBox = d => `<div class="plcoverbox" id="plCoverBox"><div class="plcprev">${d.cover ? `<img class="art" data-cover="${esc(d.cover)}" alt="Current cover">` : '<span class="cs">Four song covers</span>'}</div>
  <div class="plcbody"><b>Cover</b><span class="cs" id="plCoverSt">${d.cover ? 'Your own cover.' : 'Right now it shows four of its song covers. Pick your own if you like.'}</span>
    <div class="save"><button type="button" class="pill soft" data-plc-make>${I.edit}Make a cover</button><button type="button" class="pill soft" data-plc-up>${I.upload || I.plus}Upload a picture</button>${d.cover ? '<button type="button" class="pill soft" data-plc-rm>Remove</button>' : ''}</div>
    <input type="file" accept="image/*" data-plc-file hidden></div></div>`;
function plCoverRedraw(msg) {
  const old = $('#plCoverBox'); if (!old || !S.pldraft) return;
  old.outerHTML = plCoverBox(S.pldraft); loadCovers();
  if (msg) { const st = $('#plCoverSt'); if (st) st.textContent = msg; }
}
async function plCoverPut(blobOrFile) {
  const id = newImgId('c'), st = t => { const e = $('#plCoverSt'); if (e) e.textContent = t; };
  st('Uploading…');
  try { await uploadPicture(blobOrFile, id, ['t', '400', '1200'], p => st('Uploading… ' + Math.round(p * 100) + '%')); S.pldraft.cover = id; plCoverRedraw('Cover ready. Tap Save to keep it.'); }
  catch (e) { st((e && e.message) || 'The picture did not upload.'); }
}
// The looks the cover maker offers: two colours (top-left, bottom-right) and the ink for the words.
const PLC_STYLES = [
  { id: 'gold', name: 'Soul gold', a: '#2a1c05', b: '#c8901c', ink: '#fff6dc', glow: '#ffd75e' },
  { id: 'night', name: 'Midnight', a: '#0a0f24', b: '#3a2a78', ink: '#f2efff', glow: '#9a86ff' },
  { id: 'sunset', name: 'Sunset', a: '#4a0f2a', b: '#f08a3c', ink: '#fff3e6', glow: '#ffb27a' },
  { id: 'forest', name: 'Forest', a: '#06231a', b: '#2f8a5a', ink: '#eafff3', glow: '#7be0a8' },
  { id: 'ember', name: 'Ember', a: '#1a0505', b: '#c2321f', ink: '#fff0ec', glow: '#ff7a5e' },
  { id: 'ink', name: 'Black & white', a: '#050505', b: '#4a4a4a', ink: '#ffffff', glow: '#cfcfcf' }
];
function plcWrap(ctx, text, maxW) {
  const words = String(text).toUpperCase().split(/\s+/).filter(Boolean), lines = []; let cur = '';
  words.forEach(w => { const t = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t).width > maxW) { lines.push(cur); cur = w; } else cur = t; });
  if (cur) lines.push(cur); return lines;
}
// Draws the cover on a 1200 x 1200 canvas. `imgs` = loaded song covers (may be empty).
function plcDraw(cv, o) {
  const W = 1200, c = cv.getContext('2d'), st = PLC_STYLES.find(s => s.id === o.style) || PLC_STYLES[0];
  cv.width = cv.height = W;
  const g = c.createLinearGradient(0, 0, W, W); g.addColorStop(0, st.a); g.addColorStop(1, st.b); c.fillStyle = g; c.fillRect(0, 0, W, W);
  if (o.imgs && o.imgs.length) {   // song covers, blurred, as a soft collage behind everything
    c.save(); c.filter = 'blur(26px)'; c.globalAlpha = 0.55;
    const n = Math.min(4, o.imgs.length), cell = W / 2;
    for (let i = 0; i < Math.max(4, n); i++) { const im = o.imgs[i % o.imgs.length]; c.drawImage(im, (i % 2) * cell - 20, Math.floor(i / 2) * cell - 20, cell + 40, cell + 40); }
    c.restore();
    const sh = c.createLinearGradient(0, 0, 0, W); sh.addColorStop(0, 'rgba(0,0,0,.25)'); sh.addColorStop(1, 'rgba(0,0,0,.7)'); c.fillStyle = sh; c.fillRect(0, 0, W, W);
  }
  const rg = c.createRadialGradient(W * 0.78, W * 0.2, 10, W * 0.78, W * 0.2, W * 0.7); rg.addColorStop(0, st.glow + '66'); rg.addColorStop(1, 'transparent'); c.fillStyle = rg; c.fillRect(0, 0, W, W);
  c.strokeStyle = st.ink + '88'; c.lineWidth = 6; c.strokeRect(60, 60, W - 120, W - 120);   // thin frame
  c.fillStyle = st.ink; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  const font = px => '900 ' + px + 'px "Arial Black", Impact, Helvetica, Arial, sans-serif';
  c.font = '700 40px Helvetica, Arial, sans-serif'; if ('letterSpacing' in c) c.letterSpacing = '10px'; c.fillText(String(o.kicker || '').toUpperCase().slice(0, 28), 120, 190);
  let px = 190, lines; const maxW = W - 240;
  for (; px > 70; px -= 6) { c.font = font(px); lines = plcWrap(c, o.title || 'My playlist', maxW); if (lines.length <= 4 && lines.every(l => c.measureText(l).width <= maxW)) break; }
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  c.font = font(px); lines = plcWrap(c, o.title || 'My playlist', maxW);
  const lh = px * 1.02, top = W - 200 - lh * (lines.length - 1);
  lines.forEach((l, i) => c.fillText(l, 120, top + i * lh));
  c.font = '700 38px Helvetica, Arial, sans-serif'; if ('letterSpacing' in c) c.letterSpacing = '8px'; c.fillStyle = st.glow; c.fillText('NICÓLAS SOUL', 120, W - 110);
  if ('letterSpacing' in c) c.letterSpacing = '0px';
}
function openPlCoverMaker() {
  const d = S.pldraft, p = plOf(S.plId); if (!d || !p) return;
  const tr = d.tracks.map(trk).filter(Boolean), srcs = [...new Set(tr.map(artFor).filter(Boolean))].slice(0, 4);
  const o = { style: d.pick ? 'gold' : 'night', title: $('#plTitle') ? $('#plTitle').value : p.title, kicker: d.pick ? "Soul's Pick" : 'Playlist', collage: false, imgs: [] };
  const m = $('#modal'); m.className = 'modal';
  m.innerHTML = `<div class="sheet plcmaker" role="dialog" aria-modal="true" aria-labelledby="plcT"><h2 id="plcT">Make a cover</h2>
    <canvas id="plcCv" width="1200" height="1200" aria-label="Cover preview"></canvas>
    <div class="plcstyles" role="radiogroup" aria-label="Look">${PLC_STYLES.map(s => `<button type="button" class="plcsw" role="radio" data-plc-style="${s.id}" aria-checked="${s.id === o.style}" style="background:linear-gradient(135deg,${s.a},${s.b})" title="${esc(s.name)}"><span class="sr-only">${esc(s.name)}</span></button>`).join('')}</div>
    <label class="sf">Words on the cover<input class="field" id="plcTitle" maxlength="60" value="${esc(o.title)}"></label>
    <label class="sf">Small line on top<input class="field" id="plcKick" maxlength="28" value="${esc(o.kicker)}"></label>
    ${srcs.length ? '<label class="row2"><input type="checkbox" id="plcMix"> Blur the song covers behind it</label>' : ''}
    <p class="err" id="plcErr" hidden></p>
    <div class="end"><button class="pill soft" data-close>Cancel</button><button class="pill main" id="plcUse">Use this cover</button></div></div>`;
  m.hidden = false;
  const cv = $('#plcCv'), paint = () => plcDraw(cv, o);
  paint();
  const load = async () => {   // the song covers as pictures this page may draw (a picture that cannot be read is simply left out)
    const out = [];
    for (const id of srcs) { try { const u = S.covers[id] || await run('getCover', id, BOOT.key, BOOT.token, false); if (!u) continue; const im = new Image(); im.crossOrigin = 'anonymous'; await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = u; }); out.push(im); } catch (e) { /* skip it */ } }
    return out;
  };
  m.addEventListener('input', e => { if (e.target.id === 'plcTitle') { o.title = e.target.value; paint(); } if (e.target.id === 'plcKick') { o.kicker = e.target.value; paint(); } });
  m.addEventListener('change', async e => { if (e.target.id !== 'plcMix') return; o.collage = e.target.checked; o.imgs = o.collage ? await load() : []; paint(); });
  m.addEventListener('click', async e => {
    const sw = e.target.closest('[data-plc-style]');
    if (sw) { o.style = sw.dataset.plcStyle; m.querySelectorAll('[data-plc-style]').forEach(b => b.setAttribute('aria-checked', String(b === sw))); paint(); return; }
    if (!e.target.closest('#plcUse')) return;
    const b = e.target.closest('#plcUse'); b.disabled = true;
    const blob = await new Promise(r => { try { cv.toBlob(x => r(x), 'image/jpeg', 0.92); } catch (er) { r(null); } });
    if (!blob) { o.imgs = []; paint(); const er = $('#plcErr'); er.hidden = false; er.textContent = 'The song covers could not be used (the browser blocked them). The cover is drawn without them: tap Use this cover again.'; b.disabled = false; const mx = $('#plcMix'); if (mx) mx.checked = false; return; }
    closeModal(); await plCoverPut(blob);
  });
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-plc-make]')) { openPlCoverMaker(); return; }
  if (e.target.closest('[data-plc-up]')) { const f = $('[data-plc-file]'); if (f) f.click(); return; }
  if (e.target.closest('[data-plc-rm]') && S.pldraft) { S.pldraft.cover = ''; plCoverRedraw('Back to the four song covers. Tap Save to keep this.'); }
});
document.addEventListener('change', e => { const f = e.target.closest && e.target.closest('[data-plc-file]'); if (f && f.files[0]) { const file = f.files[0]; f.value = ''; plCoverPut(file); } });
