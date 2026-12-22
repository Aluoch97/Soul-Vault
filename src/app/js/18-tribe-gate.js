/* ── Soul Tribe only (Dec 22, 2026, Nick): Unreleased, Soul's Picks, Coming attractions and the Lore open only for signed-in Soul Tribe
   subscribers on the public site. The server leaves those parts out of the library for everyone else (functions/_lib/tribe.js) and sends
   counts instead (`S.tribe = { member: false, counts }`); here the page shows a locked card in their place with "Join the Soul Tribe"
   (the /join form inside the card, source "gate") and "I'm already in" (email -> a one-time sign-in link). Opening the link
   (/?tribe=<code>) signs this phone or computer in: the session id is kept in localStorage `sv_tribe_sid` and sent with getShare,
   getPlaylists and getMilestones. The owner never sees any of this. ── */
const TRIBE_SID = 'sv_tribe_sid';
function tribeSid() { try { const v = localStorage.getItem(TRIBE_SID) || ''; return /^[0-9a-f]{48}$/.test(v) ? v : ''; } catch (e) { return ''; } }
const tribeLocked = () => !OWNER && !!(S.tribe && S.tribe.member === false);
const tribeCount = k => Number(((S.tribe && S.tribe.counts) || {})[k]) || 0;

// Every library call from the public site carries the session (only the session: the server decides).
const __runFetchTribe = runFetch;
runFetch = function (fn, ...a) {
  if (!OWNER) {
    const sid = tribeSid();
    if (fn === 'getShare' && sid) a = [a[0], sid];
    else if (fn === 'getPlaylists' && sid) a = [a[0], a[1], sid];
    else if (fn === 'getMilestones') a = [sid, BOOT.token || ''];
  } else if (fn === 'getMilestones') a = [BOOT.key];
  return __runFetchTribe(fn, ...a);
};
const __normalizeLibTribe = normalizeLib;
normalizeLib = function (lib) { if (lib && 'tribe' in lib) S.tribe = lib.tribe || null; return __normalizeLibTribe(lib); };

function tribeForget() {
  try { localStorage.removeItem(TRIBE_SID); } catch (e) {}
  try { Object.keys(localStorage).filter(k => k.indexOf('sv_lib_cache:share:') === 0).forEach(k => localStorage.removeItem(k)); } catch (e) {}
}
// Arriving from the emailed link: sign this device in before the library is loaded, then take the code out of the address.
async function tribeArrive() {
  let code = '';
  try { code = new URLSearchParams(location.search).get('tribe') || ''; } catch (e) {}
  if (!code || OWNER || !BOOT.token) return;
  try { const u = new URL(location.href); u.searchParams.delete('tribe'); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) {}
  try {
    const r = await runFetch('tribeVerify', code);
    tribeForget(); localStorage.setItem(TRIBE_SID, r.sid);
    S.tribeHello = "You're in" + (r.first ? ', ' + r.first : '') + '. Welcome to the Soul Tribe.';
  } catch (e) { S.tribeHello = String((e && e.message) || 'That sign-in link did not work. Ask for a new one.'); S.tribeHelloBad = true; }
}
const __initTribe = init;
init = async function () {
  await tribeArrive();
  const out = await __initTribe.apply(this, arguments);
  if (S.tribe && S.tribe.member === false && tribeSid()) { try { localStorage.removeItem(TRIBE_SID); } catch (e) {} }   // the server no longer knows this session (expired, unsubscribed): forget it
  if (S.tribeHello) setTimeout(() => toast(S.tribeHello, S.tribeHelloBad ? 'long' : 'badge'), 400);
  return out;
};

/* the locked card */
const TRIBE_WHAT = {
  unreleased: () => { const n = tribeCount('unreleased_songs'), p = tribeCount('unreleased_projects'); return { kicker: 'Unreleased vault', title: '<b>Unreleased</b>', line: `${plural(n, 'song')} that never came out${p ? `, in ${plural(p, 'project')}` : ''}. They open for the Soul Tribe.` }; },
  picks: () => ({ kicker: "Soul's Picks", title: "<b>Soul's</b> Picks", line: `${plural(tribeCount('picks'), 'playlist')} I put together myself: the verses I'm proudest of and the songs where I sing my hardest. For the Soul Tribe.` }),
  coming: () => ({ kicker: 'Coming attractions', title: '<b>Coming</b> attractions', line: `${plural(tribeCount('coming'), 'project')} on the way, with a countdown to the drop. The Soul Tribe sees what's next first.` }),
  lore: () => ({ kicker: 'The Lore', title: '<b>The</b> Lore', line: 'The story so far: the full bio, the numbers, every year and milestone, and the people behind the music. Open for the Soul Tribe.' }),
  release: () => ({ kicker: 'Soul Tribe only', title: '<b>For the</b> Soul Tribe', line: "This page is for the Soul Tribe, or it isn't here any more. Unreleased and upcoming projects open once you're in." }),
};
function tribeGate(kind, opts) {
  const w = TRIBE_WHAT[kind]();
  return `<section class="vsec ${kind === 'picks' ? 'picks' : 'secret'} tgate" data-tgate="${esc(kind)}" aria-label="${esc(w.kicker)}, for the Soul Tribe">
    <div class="vs-ribbon${kind === 'picks' ? ' pickribbon' : ''}"><span class="vs-lock">${I.lock}</span><span class="vs-acc">Soul Tribe only</span><i class="vs-dot" aria-hidden="true"></i><span class="vs-sub">${esc(w.kicker)}</span></div>
    ${opts && opts.noTitle ? '' : `<div class="vs-head"><h2 class="sh"><span>${w.title}</span></h2></div>`}
    <p class="cs vs-blurb tg-line">${w.line}</p>
    <div class="tg-acts"><button type="button" class="pill main" data-tg-join>${I.mail}Join the Soul Tribe</button><button type="button" class="pill soft" data-tg-in aria-expanded="false">I'm already in</button></div>
    <form class="tg-form" data-tg-form hidden novalidate>
      <label class="tg-lab" for="tg-email-${esc(kind)}">The email you joined with</label>
      <div class="tg-row"><input class="field" id="tg-email-${esc(kind)}" type="email" name="email" autocomplete="email" inputmode="email" maxlength="200" required placeholder="you@example.com">
      <button type="submit" class="pill main">Email me a link</button></div>
    </form>
    <p class="cs tg-msg" role="status" aria-live="polite"></p>
  </section>`;
}
const tgMsg = (g, t, bad) => { const m = g.querySelector('.tg-msg'); if (m) { m.textContent = t; m.classList.toggle('bad', !!bad); } };
async function tgSendLink(g, email) {
  tgMsg(g, 'Sending…');
  try {
    const r = await runFetch('tribeLink', email);
    tgMsg(g, `If ${email} is in the Soul Tribe, a sign-in link is on its way. Open it on the phone or computer you want to use. It works once, for ${r.minutes || 30} minutes.`);
    return true;
  } catch (e) { tgMsg(g, String((e && e.message) || 'That did not send. Try again.'), true); return false; }
}
document.addEventListener('click', e => {
  const g = e.target.closest && e.target.closest('.tgate'); if (!g) return;
  if (e.target.closest('[data-tg-in]')) {
    const f = g.querySelector('[data-tg-form]'), b = e.target.closest('[data-tg-in]'); f.hidden = !f.hidden; b.setAttribute('aria-expanded', String(!f.hidden));
    if (!f.hidden) f.querySelector('input').focus();
  } else if (e.target.closest('[data-tg-join]')) {
    const acts = g.querySelector('.tg-acts'), f = g.querySelector('[data-tg-form]');
    if (g.querySelector('.tribeframe')) return;
    if (f) f.hidden = true;
    acts.insertAdjacentHTML('beforebegin', `<iframe class="tribeframe tg-frame" title="Join the Soul Tribe" src="/join?embed=1&amp;src=gate"></iframe>`);
    acts.querySelector('[data-tg-join]').hidden = true;   // "I'm already in" stays, in case they are
    const fr = g.querySelector('.tg-frame');
    const fit = () => { try { const d = fr.contentDocument; if (d && d.body) fr.style.height = Math.max(420, Math.ceil(d.documentElement.scrollHeight)) + 'px'; } catch (x) {} };
    fr.addEventListener('load', () => { fit(); try { if (window.ResizeObserver) new ResizeObserver(fit).observe(fr.contentDocument.body); } catch (x) {} });
  }
});
document.addEventListener('submit', e => {
  const f = e.target.closest && e.target.closest('[data-tg-form]'); if (!f) return;
  e.preventDefault();
  const g = f.closest('.tgate'), inp = f.querySelector('input'), email = String(inp.value || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { tgMsg(g, "That email doesn't look right.", true); inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
  inp.removeAttribute('aria-invalid');
  tgSendLink(g, email);
});
// Joined (or already on the list) inside a locked card: send the sign-in link to that address right away.
window.addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data || e.data.type !== 'sv-join' || !/^(joined|already)$/.test(e.data.result || '')) return;
  const fr = [...document.querySelectorAll('.tg-frame')].find(x => x.contentWindow === e.source); if (!fr) return;
  const g = fr.closest('.tgate'), email = String(e.data.email || '').trim().toLowerCase(); if (!g || !email) return;
  fr.remove();
  tgMsg(g, (e.data.result === 'joined' ? "You're in the Soul Tribe. " : "You're already in. ") + 'One more step:');
  setTimeout(() => tgSendLink(g, email).then(ok => { if (ok) { const m = g.querySelector('.tg-msg'); m.textContent = (e.data.result === 'joined' ? "You're in the Soul Tribe. " : '') + `Check ${email} for your sign-in link and open it on this ${/Mobi|iPhone|Android/i.test(navigator.userAgent) ? 'phone' : 'device'}. It works once, for 30 minutes.`; } }), 600);
});

/* the four places */
const __unreleasedSectionTribe = unreleasedSection;
unreleasedSection = function () { return tribeLocked() ? (tribeCount('unreleased_songs') ? tribeGate('unreleased', { noTitle: true }) : '') : __unreleasedSectionTribe(); };
const __picksRowTribe = picksRow;
picksRow = function () { return tribeLocked() ? (tribeCount('picks') ? tribeGate('picks', { noTitle: true }) : '') : __picksRowTribe(); };
const __dropsRowTribe = dropsRow;
dropsRow = function () { return tribeLocked() ? (tribeCount('coming') ? `<h2 class="sh"><span><b>Coming</b> attractions</span></h2>${tribeGate('coming', { noTitle: true })}` : '') : __dropsRowTribe(); };
const __renderLoreTribe = renderLore;
renderLore = function () {
  if (!tribeLocked()) return __renderLoreTribe.apply(this, arguments);
  clearPageBg(); S.view = 'lore'; renderChrome();
  $('#main').innerHTML = `<div class="wrap lore">${homeHeader(true)}${tribeGate('lore')}
    <ul class="tg-list" aria-label="What is inside">${['The story, in full', 'By the numbers', 'Year by year, with the milestones', 'The people behind it'].map(x => `<li>${I.lock}<span>${x}</span></li>`).join('')}</ul></div>`;
  window.scrollTo(0, 0);
};
// A release page a stranger cannot see (an Unreleased or upcoming project): say who it is for instead of jumping back to Music.
const __routeToTribe = routeTo;
routeTo = function (r) {
  if (r && r.v === 'release' && S.lib && tribeLocked() && !S.lib.releases.some(q => relSlug(q.release_id) === r.slug)) {
    clearPageBg(); S.view = 'library'; renderChrome(true);
    $('#main').innerHTML = `<div class="wrap tgpage"><button class="back" data-nav="library">${I.back}Music</button>${tribeGate('release')}</div>`;
    window.scrollTo(0, 0); return;
  }
  return __routeToTribe.apply(this, arguments);
};
// Home: a signed-in fan sees that they're in (and can sign this device out) instead of the sign-up card.
const __renderHomeTribe = renderHome;
renderHome = function () {
  const out = __renderHomeTribe.apply(this, arguments);
  const card = $('#tribe');
  if (card && !OWNER && S.tribe && S.tribe.member) {
    card.innerHTML = `<div><div class="tt2">You're in the <b>Soul Tribe</b>${S.tribe.first ? ', ' + esc(S.tribe.first) : ''}</div>
      <p class="cs">Unreleased, Soul's Picks, Coming attractions and the Lore are open on this device.</p></div>
      <button type="button" class="pill soft" data-tribe-out>Sign out on this device</button>`;
  }
  return out;
};
document.addEventListener('click', async e => {
  if (!e.target.closest || !e.target.closest('[data-tribe-out]')) return;
  const sid = tribeSid();
  try { if (sid) await runFetch('tribeSignOut', sid); } catch (x) {}
  tribeForget(); location.reload();
});
// DEMO BRANCH ONLY (never merge): ?insdemo=1 draws the Studio's Insights with MADE-UP numbers, for screenshots.
if (/[?&]insdemo=1/.test(location.search)) {
  const fake = () => {
    const now = Date.now(), dk = ms => new Date(ms).toISOString().slice(0, 10), perDay = [];
    for (let i = 29; i >= 0; i--) perDay.push({ d: dk(now - i * 864e5), n: [3, 5, 2, 8, 6, 4, 9][i % 7], l: [2, 3, 2, 4, 3, 2, 5][i % 7] });
    const h = new Array(24).fill(0).map((_, i) => (i > 17 ? 9 : i > 11 ? 5 : i > 7 ? 2 : 1)), wd = [12, 6, 7, 8, 9, 18, 21];
    return { days: 30, totals: { plays: 164, skips: 21, listeners: 58, seconds: 164 * 170, finishRate: 61, perListener: 2.8 }, prev: { plays: 140, listeners: 51, seconds: 140 * 165, finishRate: 57, perListener: 2.7 },
      audience: { newListeners: 37, returning: 21 }, perDay, hours: h, weekdays: wd, devices: { phone: 121, desktop: 43 },
      songs: [{ title: 'QLC', release: 'soulLESS', plays: 31, listeners: 19, finish: 72 }, { title: 'IDK WHAT U NEED', release: 'IDK WHAT U NEED', plays: 24, listeners: 15, finish: 66 }, { title: 'SAIL AWAY!', release: 'Single', plays: 18, listeners: 12, finish: 58 }],
      skipped: [], releases: [{ title: 'soulLESS', plays: 52 }, { title: 'IDK WHAT U NEED', plays: 24 }], links: [{ label: 'Fan club link', plays: 150, listeners: 54, active: true }],
      tribe: { since: dk(now), members: { plays: 41, listeners: 6, seconds: 41 * 190, finishRate: 78, perListener: 6.8 }, others: { plays: 123, listeners: 52, seconds: 123 * 160, finishRate: 55, perListener: 2.4 },
        songs: [{ title: 'HOLD ME TIGHTER', release: 'Unreleased', plays: 12, listeners: 5 }, { title: 'PASSION', release: 'Unreleased', plays: 9, listeners: 4 }, { title: 'QLC', release: 'soulLESS', plays: 7, listeners: 3 }, { title: 'IDK WHAT U NEED', release: 'IDK WHAT U NEED', plays: 6, listeners: 4 }] } };
  };
  const go = () => { const m = document.getElementById('main'); if (!S.lib || !m) return setTimeout(go, 500);
    m.innerHTML = '<div class="wrap insights"><p style="background:#222;color:#fff;padding:8px 10px;border-radius:8px;font-size:13px">Demo with made-up numbers. The real Insights is in your Studio.</p><h1 class="page-h"><b>Insights</b></h1><div id="insBody"></div></div>';
    try { insightsBody(fake()); } catch (e) { m.insertAdjacentHTML('beforeend', '<pre>' + String(e) + '</pre>'); } };
  setTimeout(go, 1500);
}
