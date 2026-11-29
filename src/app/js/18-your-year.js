/* ── "Your year in Soul Vault" (Nov 29, 2026) ──
   A private recap for each listener. Every song heard for at least 30 seconds (or to the end) is counted in THIS browser only
   (`sv_year_<year>`: counts per song, seconds, days listened). Nothing is sent anywhere and there is no account. A "Your year" link appears
   in the Home footer once there is something to show; it opens a sheet with the numbers and a 1080x1350 picture to share or save.
   Clearing the browser's data (or using another phone) starts the count again, and the sheet says so. */
const yrKey = y => 'sv_year_' + y;
const yrEmpty = () => ({ plays: 0, secs: 0, songs: {}, days: {} });
function yrRecord(trackId, heard) {
  if (!trackId) return;
  const now = new Date(), y = now.getFullYear(), d = ls.get(yrKey(y), null) || yrEmpty();
  d.plays = (d.plays || 0) + 1; d.secs = (d.secs || 0) + Math.round(heard);
  const s = d.songs[trackId] || (d.songs[trackId] = { n: 0, s: 0 }); s.n++; s.s += Math.round(heard);
  d.days[now.toISOString().slice(0, 10)] = 1;
  ls.set(yrKey(y), d);
}
const yrListenEnd = listenEnd;
listenEnd = function (finished) {
  const lt = S.lt;
  yrListenEnd(finished);
  try {
    if (!lt) return;
    const dur = audio.duration && isFinite(audio.duration) ? audio.duration : durSecs((ver(lt.v) || {}).duration) || 0;
    if (lt.heard >= 30 || (finished && lt.heard >= Math.min(30, dur * 0.5))) { const v = ver(lt.v); yrRecord(v && v.track_id, lt.heard); }
  } catch (e) { /* the recap is a nicety: never break playback */ }
};
function yrStats(y) {
  const d = ls.get(yrKey(y), null); if (!d || !d.plays) return null;
  const songs = Object.entries(d.songs || {}).map(([id, v]) => ({ id, n: v.n, s: v.s, t: (S.lib.tracks || []).find(x => x.track_id === id) })).filter(x => x.t);
  if (!songs.length) return null;
  songs.sort((a, b) => b.n - a.n || b.s - a.s);
  const byRel = {}; songs.forEach(x => { byRel[x.t.release_id] = (byRel[x.t.release_id] || 0) + x.n; });
  const relId = Object.keys(byRel).sort((a, b) => byRel[b] - byRel[a])[0];
  return { plays: d.plays, minutes: Math.round(d.secs / 60), unique: songs.length, days: Object.keys(d.days || {}).length, top: songs.slice(0, 3), rel: rel(relId) };
}
const yrOldFillHomeExtras = fillHomeExtras;
fillHomeExtras = function () {
  yrOldFillHomeExtras.apply(this, arguments);
  const a = $('[data-year-open]'); if (a) a.hidden = !yrStats(new Date().getFullYear());
};
async function yrDraw(canvas, st, year) {
  const W = 1080, H = 1350, ctx = canvas.getContext('2d'); canvas.width = W; canvas.height = H;
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#3a1458'); g.addColorStop(1, '#0d0a14'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; const F = 'system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.font = `700 40px ${F}`; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText('MY ' + year + ' IN SOUL VAULT', W / 2, 150);
  ctx.fillStyle = '#fff'; ctx.font = `800 190px ${F}`; ctx.fillText(String(st.minutes), W / 2, 380);
  ctx.font = `600 44px ${F}`; ctx.fillText(st.minutes === 1 ? 'minute listening' : 'minutes listening', W / 2, 440);
  ctx.font = `500 38px ${F}`; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillText(`${st.plays} plays · ${st.unique} songs · ${st.days} days`, W / 2, 520);
  ctx.fillStyle = '#f5c542'; ctx.font = `700 36px ${F}`; ctx.fillText('MY TOP SONGS', W / 2, 650);
  ctx.fillStyle = '#fff'; ctx.font = `700 52px ${F}`;
  st.top.forEach((x, i) => { let t = `${i + 1}. ${x.t.title}`; while (ctx.measureText(t).width > W - 160 && t.length > 8) t = t.slice(0, -2); ctx.fillText(t.length < `${i + 1}. ${x.t.title}`.length ? t + '…' : t, W / 2, 730 + i * 80); });
  if (st.rel) { ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = `500 36px ${F}`; ctx.fillText('Most played project: ' + String(st.rel.title).slice(0, 40), W / 2, 1010); }
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = `500 32px ${F}`; ctx.fillText('soulnicolas.com', W / 2, 1230);
}
function openYourYear() {
  const y = new Date().getFullYear(), st = yrStats(y), m = $('#modal'); if (!st) return toast('Listen to a few songs first, then your year shows up here');
  m.className = 'modal';
  m.innerHTML = `<div class="sheet yrsheet" role="dialog" aria-modal="true" aria-label="Your year in Soul Vault"><h2>Your ${y} in Soul Vault</h2>
    <div class="yrnums"><div><b>${st.minutes}</b><span>minutes</span></div><div><b>${st.plays}</b><span>plays</span></div><div><b>${st.unique}</b><span>songs</span></div><div><b>${st.days}</b><span>days</span></div></div>
    <ol class="yrtop">${st.top.map(x => `<li>${esc(x.t.title)} <span class="cs">· ${x.n} ${x.n === 1 ? 'play' : 'plays'}</span></li>`).join('')}</ol>
    ${st.rel ? `<p class="cs">Most played project: <b>${esc(st.rel.title)}</b></p>` : ''}
    <canvas class="yrcan" id="yrCan" width="1080" height="1350" aria-label="Your year as a picture"></canvas>
    <p class="cs">Counted on this device only, never sent anywhere. Another phone, or clearing this browser's data, starts from zero.</p>
    <div class="row3"><button class="pill main" data-yr-share>Share picture</button><button class="pill soft" data-yr-save>Save picture</button><button class="pill soft" data-close>Close</button></div></div>`;
  m.hidden = false; const can = m.querySelector('#yrCan'); yrDraw(can, st, y);
  m.onclick = async e => {
    const sh = e.target.closest && e.target.closest('[data-yr-share]'), sv = e.target.closest && e.target.closest('[data-yr-save]'); if (!sh && !sv) return;
    const blob = await new Promise(r => can.toBlob(r, 'image/png')); if (!blob) return toast('Could not make the picture here');
    const name = 'my-' + y + '-in-soul-vault.png';
    if (sh) shareOut({ title: 'My ' + y + ' in Soul Vault', text: 'My ' + y + ' in Soul Vault', url: siteBase(), file: new File([blob], name, { type: 'image/png' }) });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  };
}
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('[data-year-open]'); if (a) { e.preventDefault(); openYourYear(); } });
