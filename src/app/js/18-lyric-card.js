/* ── Lyric cards (Nov 29, 2026): share a favourite line as a picture ──
   While the lyrics are open in Now Playing, "Share a line" lets a fan tick up to four lines and get a 1080x1350 picture
   (the cover blurred behind the words, the song and artist underneath). It is drawn on this device; nothing is uploaded.
   Not offered for unreleased or sealed songs. The picture goes out through the phone's share sheet (as a file) or is saved. */
const LC_MAX = 4;
const lcAllowed = () => { const n = S.now; if (!n || !n.t) return false; const r = rel(n.t.release_id); return !!r && !isUnrel(r) && !isLocked(r) && !n.t.unreleased; };
const lcLines = t => plainLyrics(t.lyrics).split('\n').map(s => s.trim()).filter(Boolean);
const lcSyncHead = syncLyHead;
syncLyHead = function () {
  lcSyncHead();
  const h = $('#lyHead'); if (!h || !lcAllowed() || !lcLines(S.now.t).length) return;
  h.insertAdjacentHTML('beforeend', '<button class="pill soft lcbtn" data-lyric-card>Share a line</button>');
};
function lcWrap(ctx, text, max) {
  const words = text.split(/\s+/), out = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t).width > max) { out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur);
  return out;
}
async function lcCover() {
  const a = $('#npArt'), src = a && (a.currentSrc || a.src); if (!src) return null;
  try { const b = await (await fetch(src, { mode: 'cors' })).blob(); return await createImageBitmap(b); } catch (e) { return null; }
}
async function lcDraw(canvas, lines) {
  const W = 1080, H = 1350, ctx = canvas.getContext('2d'); canvas.width = W; canvas.height = H;
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2a1840'); g.addColorStop(1, '#0d0a14'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const img = await lcCover();
  if (img) {
    const s = Math.max(W / img.width, H / img.height); ctx.save(); ctx.filter = 'blur(40px)'; ctx.globalAlpha = .75;
    ctx.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s); ctx.restore();
  }
  ctx.fillStyle = 'rgba(8,5,14,.55)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff';
  const pad = 110, fs = lines.join(' ').length > 120 ? 58 : 70; ctx.font = `800 ${fs}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const wrapped = lines.flatMap(l => lcWrap(ctx, l, W - pad * 2)), lh = fs * 1.28, top = (H - wrapped.length * lh) / 2 - 20;
  wrapped.forEach((l, i) => ctx.fillText(l, W / 2, top + (i + 1) * lh));
  const t = S.now.t, r = rel(t.release_id), cs = 150, cy = H - 300;
  if (img) { ctx.save(); const x = W / 2 - cs / 2; ctx.beginPath(); ctx.roundRect(x, cy, cs, cs, 22); ctx.clip(); const s = Math.max(cs / img.width, cs / img.height); ctx.drawImage(img, x + (cs - img.width * s) / 2, cy + (cs - img.height * s) / 2, img.width * s, img.height * s); ctx.restore(); }
  ctx.font = '700 40px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.fillText(String(t.title || '').slice(0, 42), W / 2, cy + cs + 56);
  ctx.font = '500 30px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fillText([r && relArtist(r), 'soulnicolas.com'].filter(Boolean).join(' · ').slice(0, 60), W / 2, cy + cs + 100);
}
function openLyricCard() {
  if (!lcAllowed()) return;
  const t = S.now.t, all = lcLines(t), sel = new Set(), m = $('#modal'); m.className = 'modal';
  m.innerHTML = `<div class="sheet lcsheet" role="dialog" aria-modal="true" aria-label="Share a lyric"><h2>Share a line</h2>
    <p class="cs" style="margin:0 0 8px">Tap up to ${LC_MAX} lines.</p>
    <div class="lclist" role="group" aria-label="Lyric lines">${all.map((l, i) => `<button type="button" class="lcl" data-lcl="${i}" aria-pressed="false">${esc(l)}</button>`).join('')}</div>
    <canvas class="lccan" id="lcCan" width="1080" height="1350" hidden aria-label="Preview of the lyric picture"></canvas>
    <div class="row3"><button class="pill main" data-lc-share disabled>Share picture</button><button class="pill soft" data-lc-save disabled>Save picture</button><button class="pill soft" data-close>Close</button></div></div>`;
  m.hidden = false;
  const can = m.querySelector('#lcCan'), enable = () => { m.querySelectorAll('[data-lc-share],[data-lc-save]').forEach(b => { b.disabled = !sel.size; }); };
  const pic = () => new Promise(res => can.toBlob(b => res(b), 'image/png'));
  m.onclick = async e => {
    const b = e.target.closest && e.target.closest('[data-lcl]');
    if (b) {
      const i = +b.dataset.lcl;
      if (sel.has(i)) sel.delete(i); else if (sel.size >= LC_MAX) return toast('Pick up to ' + LC_MAX + ' lines');
      else sel.add(i);
      b.setAttribute('aria-pressed', String(sel.has(i))); b.classList.toggle('on', sel.has(i)); enable();
      can.hidden = !sel.size; if (sel.size) await lcDraw(can, [...sel].sort((x, y) => x - y).map(k => all[k]));
      return;
    }
    const share = e.target.closest && e.target.closest('[data-lc-share]'), save = e.target.closest && e.target.closest('[data-lc-save]');
    if (!share && !save) return;
    const blob = await pic(); if (!blob) return toast('Could not make the picture here. Try another browser.');
    const name = (String(t.title || 'lyric').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'lyric') + '-lyric.png';
    if (share) shareOut({ title: t.title, text: 'A line from ' + t.title, url: relShareUrl(t.release_id), file: new File([blob], name, { type: 'image/png' }) });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  };
}
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-lyric-card]')) { e.preventDefault(); openLyricCard(); } });
