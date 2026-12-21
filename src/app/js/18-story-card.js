/* ── Story pictures (Dec 21, 2026, Nick: "like Spotify"): any project or song can be shared to Instagram, Facebook, Snapchat or TikTok Stories ──
   A web page cannot open an app's Story camera with a music sticker the way Spotify's own app can. What it CAN do, on a phone, is make a
   1080x1920 Story picture (cover card on the cover's own blurred colours, title, artist, the site address) on the device and hand it to the
   phone's share sheet as a file, where Instagram, Facebook, Snapchat and TikTok appear. The link is copied too, to paste as a link sticker.
   Nothing is uploaded. Not offered for unreleased or sealed projects/songs (same rule as the lyric cards). */
const scAllowed = (r, t) => !!r && !isUnrel(r) && !isLocked(r) && !(t && t.unreleased);
async function scCover(r) {
  const id = r && r.cover_file_id; if (!id) return null;
  // (a picture that never arrives must not hold the Story back: after 5 seconds it is made without the cover)
  return Promise.race([scCoverLoad(id), new Promise(res => setTimeout(() => res(null), 5000))]);
}
async function scCoverLoad(id) {
  try { const u = await ourImage(id, true); if (!u) return null; const b = await (await fetch(u, { mode: 'cors' })).blob(); return await createImageBitmap(b); } catch (e) { return null; }
}
function scWrap(ctx, text, max, lines) {
  const out = []; let cur = '';
  for (const w of String(text).split(/\s+/)) { const t = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t).width > max) { out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur);
  if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].replace(/\s*\S{0,3}$/, '') + '…'; }
  return out;
}
// The QR code: the small "qrcode-generator" file (MIT, public/vendor/qrcode.js) is only fetched when a Story picture is made.
let scQrP = null;
function scQrLib() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  if (!scQrP) scQrP = new Promise(res => { const s = document.createElement('script'); s.src = '/vendor/qrcode.js'; s.onload = () => res(window.qrcode || null); s.onerror = () => res(null); document.head.appendChild(s); setTimeout(() => res(window.qrcode || null), 4000); });
  return scQrP;
}
async function scQrMatrix(url) {
  try { const lib = await scQrLib(); if (!lib) return null; const q = lib(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); return { n, dark: (r, c) => q.isDark(r, c) }; } catch (e) { return null; }
}
let scFontP = null;
function scFont() {
  if (!scFontP) scFontP = Promise.race([
    new FontFace('Anton', 'url(/fonts/anton-latin-400-normal.ttf)').load().then(f => { document.fonts.add(f); return true; }),
    new Promise(res => setTimeout(() => res(false), 2500))]).catch(() => false);
  return scFontP;
}
/* three looks (Nick picks one in the sheet): Poster (paper), Kenya (the flag's colours), Vinyl (a record) */
const SC_STYLES = [['poster', 'Poster'], ['kenya', 'Kenya'], ['vinyl', 'Vinyl']];
function scStyle() { let v = ''; try { v = localStorage.getItem('sv_story_style') || ''; } catch (e) {} return SC_STYLES.some(x => x[0] === v) ? v : 'poster'; }
async function scDraw(canvas, r, t, url, style) {
  style = style || scStyle();
  const W = 1080, H = 1920, ctx = canvas.getContext('2d'); canvas.width = W; canvas.height = H;
  const hasAnton = await scFont(), HEAD = hasAnton ? 'Anton, Impact, sans-serif' : 'Impact, "Arial Narrow Bold", sans-serif';
  const font = (w, px) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const INK = '#15110D', PAPER = '#EFE4CF', RED = '#C8102E', GOLD = '#D9A441';
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const K = { black: '#0A0A0A', red: '#BB0000', green: '#006600', white: '#FFFFFF' };
  // theme: text colour, small-line colour, accent bar, strip colours
  const th = style === 'kenya' ? { txt: '#fff', sub: 'rgba(255,255,255,.85)', bar: '#fff', strip: '#0A0A0A', stripTxt: '#fff', stripSub: 'rgba(255,255,255,.75)', edge: '#fff', qrBg: '#fff', qrInk: '#0A0A0A' }
    : style === 'vinyl' ? { txt: '#fff', sub: 'rgba(255,255,255,.85)', bar: GOLD, strip: GOLD, stripTxt: INK, stripSub: 'rgba(21,17,13,.75)', edge: '#fff3', qrBg: INK, qrInk: GOLD }
    : { txt: INK, sub: 'rgba(21,17,13,.6)', bar: RED, strip: INK, stripTxt: PAPER, stripSub: GOLD, edge: GOLD, qrBg: PAPER, qrInk: INK };
  if (style === 'kenya') {
    ctx.fillStyle = K.black; ctx.fillRect(0, 0, W, 620); ctx.fillStyle = K.white; ctx.fillRect(0, 620, W, 22);
    ctx.fillStyle = K.red; ctx.fillRect(0, 642, W, 660); ctx.fillStyle = K.white; ctx.fillRect(0, 1302, W, 22);
    ctx.fillStyle = K.green; ctx.fillRect(0, 1324, W, H - 1324);
  } else if (style === 'vinyl') {
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2a0f3d'); g.addColorStop(.55, '#6b1d4f'); g.addColorStop(1, '#e8743b'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
    const pg = ctx.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 1250); pg.addColorStop(0, 'rgba(255,250,235,0)'); pg.addColorStop(1, 'rgba(120,85,40,.28)'); ctx.fillStyle = pg; ctx.fillRect(0, 0, W, H);
  }
  if (style !== 'vinyl') for (let i = 0; i < 2600; i++) { ctx.fillStyle = style === 'poster' ? `rgba(60,40,20,${(rnd() * .09).toFixed(3)})` : `rgba(255,255,255,${(rnd() * .05).toFixed(3)})`; ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1 + rnd() * 3); }
  const img = await scCover(r);
  const fw = 700, fx = (W - fw) / 2, fy = 280, pad = 30, cover = fw - pad * 2;
  if (style === 'vinyl' || style === 'kenya') {
    // a record: grooves, the cover as its label, a gold rim
    const cx = W / 2, cy = fy + fw / 2 + 10, R = 370;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 24; ctx.fillStyle = '#0b0710'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 2; for (let rr = 250; rr < R - 6; rr += 11) { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 7); ctx.stroke(); }
    ctx.strokeStyle = style === 'kenya' ? '#fff' : GOLD; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, R - 3, 0, 7); ctx.stroke();
    const L = 232; ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, L, 0, 7); ctx.clip();
    if (img) { const sc = Math.max(L * 2 / img.width, L * 2 / img.height); ctx.drawImage(img, cx - img.width * sc / 2, cy - img.height * sc / 2, img.width * sc, img.height * sc); } else { ctx.fillStyle = GOLD; ctx.fillRect(cx - L, cy - L, L * 2, L * 2); }
    ctx.restore(); ctx.fillStyle = '#0b0710'; ctx.beginPath(); ctx.arc(cx, cy, 20, 0, 7); ctx.fill();
  } else {
    ctx.save(); ctx.translate(W / 2, fy + fw / 2); ctx.rotate(style === 'kenya' ? 0.03 : -0.035); ctx.translate(-W / 2, -(fy + fw / 2));
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; ctx.fillStyle = '#FBF7EC'; ctx.fillRect(fx, fy, fw, fw); ctx.shadowColor = 'transparent';
    if (img) { ctx.save(); ctx.beginPath(); ctx.rect(fx + pad, fy + pad, cover, cover); ctx.clip(); const sc = Math.max(cover / img.width, cover / img.height); ctx.drawImage(img, fx + pad + (cover - img.width * sc) / 2, fy + pad + (cover - img.height * sc) / 2, img.width * sc, img.height * sc); ctx.restore(); }
    else { ctx.fillStyle = INK; ctx.fillRect(fx + pad, fy + pad, cover, cover); }
    [[fx + 40, fy - 6, -0.5], [fx + fw - 40, fy - 6, 0.5]].forEach(([tx0, ty0, a]) => { ctx.save(); ctx.translate(tx0, ty0); ctx.rotate(a); ctx.fillStyle = style === 'kenya' ? 'rgba(255,255,255,.8)' : 'rgba(217,164,65,.82)'; ctx.fillRect(-80, -24, 160, 48); ctx.restore(); });
    ctx.restore();
  }
  // title: big stencil letters
  const title = String(t ? t.title : r.title).toUpperCase();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = th.txt; let fs = 128; ctx.font = `${fs}px ${HEAD}`;
  let tl = scWrap(ctx, title, fw, 2); while (fs > 70 && tl.some(l => ctx.measureText(l).width > fw)) { fs -= 8; ctx.font = `${fs}px ${HEAD}`; tl = scWrap(ctx, title, fw, 2); }
  let ty = fy + fw + (style === 'poster' ? 170 : 200); tl.forEach(l => { ctx.fillText(l, fx, ty); ty += fs * 1.02; });
  const lb = ty - fs * 1.02; ctx.fillStyle = th.bar; ctx.fillRect(fx, lb + 26, 150, 10);
  ctx.fillStyle = th.txt; ctx.font = font(800, 38); ctx.fillText(String((t && t.artist) || relArtist(r)).toUpperCase().slice(0, 40), fx, lb + 96);
  if (t) { ctx.fillStyle = th.sub; ctx.font = font(600, 30); ctx.fillText(String(r.title).slice(0, 48), fx, lb + 140); }
  // strip: QR (a picture cannot be tapped, but it can be scanned) and the address in words
  const sy = 1470, sh = 230, qr = await scQrMatrix(url), shown = String(url).replace(/^https?:\/\//, '');
  ctx.fillStyle = th.strip; ctx.fillRect(0, sy, W, sh); ctx.fillStyle = th.edge; ctx.fillRect(0, sy - 8, W, 8);
  let tx = fx;
  if (qr) {
    const box = 190, qx = fx, qy = sy + (sh - box) / 2; ctx.fillStyle = th.qrBg; ctx.fillRect(qx, qy, box, box);
    const m = 12, cell = (box - m * 2) / qr.n; ctx.fillStyle = th.qrInk;
    for (let rr = 0; rr < qr.n; rr++) for (let c = 0; c < qr.n; c++) if (qr.dark(rr, c)) ctx.fillRect(qx + m + c * cell, qy + m + rr * cell, Math.ceil(cell), Math.ceil(cell));
    tx = qx + box + 36;
  }
  const tw = fx + fw - tx;
  ctx.fillStyle = th.stripTxt; ctx.font = `64px ${HEAD}`; ctx.fillText(qr ? 'SCAN TO LISTEN' : 'LISTEN AT', tx, sy + 98);
  ctx.fillStyle = th.stripSub; ctx.font = font(500, 26);
  let u = shown; while (u.length > 8 && ctx.measureText(u).width > tw) u = u.slice(0, -2); if (u !== shown) u = u.replace(/[\/_-]*$/, '') + '…';
  ctx.fillText(u, tx, sy + 152);
}
function openStoryCard(r, t) {
  if (!r) return;
  if (!scAllowed(r, t)) { toast('Unreleased and sealed music can’t be shared as a Story.'); return; }
  const m = $('#modal'), url = t ? smartUrl(r, t) : relShareUrl(r.release_id), name = (String(t ? t.title : r.title).replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'story') + '-story.png';
  m.className = 'modal'; m.innerHTML = `<div class="sheet scsheet" role="dialog" aria-modal="true" aria-label="Share to a Story"><h2>Share to a Story</h2>
    <p class="cs" style="margin:0 0 8px">${esc(t ? t.title : r.title)}</p>
    <div class="scstyles" role="group" aria-label="Picture style">${SC_STYLES.map(x => `<button type="button" class="chip${x[0] === scStyle() ? ' on' : ''}" data-sc-style="${x[0]}" aria-pressed="${x[0] === scStyle()}">${x[1]}</button>`).join('')}</div>
    <canvas class="sccan" id="scCan" width="1080" height="1920" aria-label="Preview of the Story picture"></canvas>
    <div class="scbtns"><button class="pill main" data-sc-share>${I.share}Share to Stories</button><button class="pill soft" data-sc-save>Save picture</button><button class="pill soft" data-sc-copy>${I.link}Copy link</button></div>
    <p class="cs">On a phone, tap Share and pick Instagram, Facebook, Snapchat or TikTok. To add the link, use the app's link sticker and paste (the link is copied when you share). Unlike Spotify's own app, a website can't put a playable music sticker on it.</p>
    <div class="end"><button class="pill soft" data-close>Close</button></div></div>`;
  m.hidden = false;
  const can = m.querySelector('#scCan'); let ready = scDraw(can, r, t, url);
  const pic = async () => { await ready; return new Promise(res => can.toBlob(b => res(b), 'image/png')); };
  const copy = async () => { try { await navigator.clipboard.writeText(url); return true; } catch (e) { return false; } };
  m.onclick = async e => {
    const sb = e.target.closest && e.target.closest('[data-sc-style]');
    if (sb) { try { localStorage.setItem('sv_story_style', sb.dataset.scStyle); } catch (er) {} m.querySelectorAll('[data-sc-style]').forEach(x => { const on = x === sb; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); ready = scDraw(can, r, t, url, sb.dataset.scStyle); return; }
    const share = e.target.closest && e.target.closest('[data-sc-share]'), save = e.target.closest && e.target.closest('[data-sc-save]'), cp = e.target.closest && e.target.closest('[data-sc-copy]');
        if (cp) { toast(await copy() ? 'Link copied' : url); return; }
    if (!share && !save) return;
    if (share) copy();   // (the link, to paste as a link sticker; not waited for)
    const blob = await pic(); if (!blob) return toast('Could not make the picture here. Try another browser.');
    if (share) { const file = new File([blob], name, { type: 'image/png' }); shareOut({ title: t ? t.title : r.title, text: `Listen to ${t ? t.title : r.title} by ${relArtist(r)}`, url, file }); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Picture saved. Add it to your Story from your photos.'); }
  };
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-story-card]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const song = b.dataset.storyCard === 'song', r = song ? (S.now && S.now.r) : rel(S.releaseId), t = song ? (S.now && S.now.t) : null;
  openStoryCard(r, t);
});
