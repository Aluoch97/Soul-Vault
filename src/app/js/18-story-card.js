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
async function scDraw(canvas, r, t) {
  const W = 1080, H = 1920, ctx = canvas.getContext('2d'); canvas.width = W; canvas.height = H;
  const font = (w, px) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b1a3d'); g.addColorStop(1, '#0b0810'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const img = await scCover(r);
  if (img) { const s = Math.max(W / img.width, H / img.height); ctx.save(); ctx.filter = 'blur(70px) saturate(1.3)'; ctx.globalAlpha = .9; ctx.drawImage(img, (W - img.width * s) / 2 - 60, (H - img.height * s) / 2 - 60, img.width * s + 120, img.height * s + 120); ctx.restore(); }
  ctx.fillStyle = 'rgba(8,5,14,.38)'; ctx.fillRect(0, 0, W, H);
  // the card (kept clear of the top and bottom bands the Story apps cover with their own buttons)
  const cw = 840, cx = (W - cw) / 2, cy = 360, pad = 60, cover = cw - pad * 2, ch = 1040;
  ctx.save(); ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 44); ctx.fillStyle = 'rgba(10,7,14,.55)'; ctx.fill(); ctx.restore();
  const x = cx + pad, y = cy + pad;
  if (img) { ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, cover, cover, 24); ctx.clip(); const s = Math.max(cover / img.width, cover / img.height); ctx.drawImage(img, x + (cover - img.width * s) / 2, y + (cover - img.height * s) / 2, img.width * s, img.height * s); ctx.restore(); }
  else { ctx.fillStyle = '#3a2a4f'; ctx.beginPath(); ctx.roundRect(x, y, cover, cover, 24); ctx.fill(); }
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff';
  const title = t ? t.title : r.title; ctx.font = font(800, 62);
  const tl = scWrap(ctx, title, cover, 2); let ty = y + cover + 96; tl.forEach(l => { ctx.fillText(l, x, ty); ty += 72; });
  ctx.font = font(500, 40); ctx.fillStyle = 'rgba(255,255,255,.78)'; ctx.fillText(String((t && t.artist) || relArtist(r)).slice(0, 44), x, ty + 6);
  if (t) { ctx.font = font(500, 32); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillText(String(r.title).slice(0, 48), x, ty + 56); }
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = font(700, 36); ctx.fillText('NICÓLAS SOUL', W / 2, cy + ch + 120);
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = font(500, 30); ctx.fillText('Listen at soulnicolas.com', W / 2, cy + ch + 166);
}
function openStoryCard(r, t) {
  if (!r) return;
  if (!scAllowed(r, t)) { toast('Unreleased and sealed music can’t be shared as a Story.'); return; }
  const m = $('#modal'), url = t ? smartUrl(r, t) : relShareUrl(r.release_id), name = (String(t ? t.title : r.title).replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'story') + '-story.png';
  m.className = 'modal'; m.innerHTML = `<div class="sheet scsheet" role="dialog" aria-modal="true" aria-label="Share to a Story"><h2>Share to a Story</h2>
    <p class="cs" style="margin:0 0 8px">${esc(t ? t.title : r.title)}</p>
    <canvas class="sccan" id="scCan" width="1080" height="1920" aria-label="Preview of the Story picture"></canvas>
    <div class="scbtns"><button class="pill main" data-sc-share>${I.share}Share to Stories</button><button class="pill soft" data-sc-save>Save picture</button><button class="pill soft" data-sc-copy>${I.link}Copy link</button></div>
    <p class="cs">On a phone, tap Share and pick Instagram, Facebook, Snapchat or TikTok. To add the link, use the app's link sticker and paste (the link is copied when you share). Unlike Spotify's own app, a website can't put a playable music sticker on it.</p>
    <div class="end"><button class="pill soft" data-close>Close</button></div></div>`;
  m.hidden = false;
  const can = m.querySelector('#scCan'), ready = scDraw(can, r, t);
  const pic = async () => { await ready; return new Promise(res => can.toBlob(b => res(b), 'image/png')); };
  const copy = async () => { try { await navigator.clipboard.writeText(url); return true; } catch (e) { return false; } };
  m.onclick = async e => {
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
