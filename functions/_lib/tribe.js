// Soul Tribe only (Dec 22, 2026, Nick: "make the unreleased content, souls picks, coming attractions section, and lore section only
// available to the soul tribe subscribers").
//
// What is locked: on the PUBLIC site's link (cfg.publicToken) the server leaves out, for anyone who is not a signed-in Soul Tribe subscriber,
//   - Unreleased: every song marked Unreleased (or on a release marked Unreleased, or of the old type "Unreleased"), with its versions,
//   - Coming attractions: the sealed releases (unlock date still ahead),
//   - Soul's Picks: playlists with `pick: true`,
//   - Lore: the bio (artist_bio) and the milestones (getMilestones).
// What stays out of the answer cannot be read by looking at the page: it is never sent. In its place the answer carries only counts
// (`tribe.counts`) so the page can say what joining opens. Personal "all" links Nick made for one person, release/song links (early listens)
// and the owner's own library are not touched.
//
// Who counts as a subscriber: a row in `fans` with consent = 1 and news = 1 (on the newsletter list). Unsubscribing, or Nick deleting the fan,
// closes it again at once (checked on every request).
//
// How a fan proves it: an emailed one-time sign-in link (tribeLink). The link (`/?tribe=<48 hex>`) works once, for LINK_MINUTES; opening it
// starts a session on that phone or computer (tribeVerify -> sid kept in localStorage `sv_tribe_sid`, SESSION_DAYS). Only SHA-256 hashes of the
// link codes and session ids are stored. tribeLink answers the same whether or not the email is on the list, so it cannot be used to find out
// who is a member. Mail goes one-to-one through sendMail(direct) (Cloudflare Email Sending first, Resend as the spare).
// Honest limits: a signed-in fan can still record or screenshot what they see; an audio address a fan already had keeps working.
import { ensureFans } from './fans.js';
import { sendMail, buildOwnerNoteHtml } from './newsletter.js';

export const TRIBE_PUBLIC = ['tribeLink', 'tribeVerify', 'tribeMe', 'tribeSignOut'];
export const LINK_MINUTES = 30;
export const SESSION_DAYS = 180;
export const LIMITS = { perIpHour: 10, perEmailHour: 3, perDay: 60 };   // sign-in emails; the free email tiers are small and shared with the newsletter
const SID_RE = /^[0-9a-f]{48}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DDL = [
  'CREATE TABLE IF NOT EXISTS tribe_links (h TEXT PRIMARY KEY, email TEXT NOT NULL, at INTEGER NOT NULL, expires INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS tribe_sessions (h TEXT PRIMARY KEY, email TEXT NOT NULL, at INTEGER NOT NULL, expires INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS tribe_tries (k TEXT NOT NULL, at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS ix_tribe_tries ON tribe_tries (k, at)',
];
const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n))).map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(b => b.toString(16).padStart(2, '0')).join('');
const flag = v => v === true || String(v) === 'true';
export const isUnrel = x => !!x && (flag(x.unreleased) || x.type === 'Unreleased');

export async function ensureTribe(db) { await db.batch(DDL.map(s => db.prepare(s))); }

async function subscriber(db, email) {
  await ensureFans(db);
  return db.prepare('SELECT first_name AS first FROM fans WHERE email = ? AND consent = 1 AND news = 1').bind(String(email || '').toLowerCase()).first();
}

/** The signed-in subscriber for a session id, or null (no session, expired, or no longer on the list). */
export async function member(db, sid) {
  if (!db || !SID_RE.test(String(sid || ''))) return null;
  await ensureTribe(db);
  const s = await db.prepare('SELECT email, expires FROM tribe_sessions WHERE h = ?').bind(await sha('tribe-sid|' + sid)).first();
  if (!s || s.expires < Date.now()) return null;
  const f = await subscriber(db, s.email);
  return f ? { email: s.email, first: String(f.first || '') } : null;
}

async function count(db, k, since) { return Number((await db.prepare('SELECT COUNT(*) AS n FROM tribe_tries WHERE k = ? AND at > ?').bind(k, since).first()).n) || 0; }

/** deps: { db, env, base }. Emails a one-time sign-in link when `email` is a subscriber; answers the same either way. */
export async function tribeLink(deps, email, ip) {
  const { db, env, base } = deps;
  const cf = String(env.CF_EMAIL_TOKEN || '').trim() && String(env.CF_ACCOUNT_ID || '').trim();
  if (!cf && !env.RESEND_API_KEY) throw new Error("Sign-in emails aren't set up yet. Try again soon.");
  email = String(email || '').trim().toLowerCase().slice(0, 200);
  if (!EMAIL.test(email)) throw new Error("That email doesn't look right.");
  await ensureTribe(db);
  const now = Date.now(), hour = now - 3600e3, ipK = 'ip|' + (await sha('tribe-ip|' + (ip || 'unknown'))).slice(0, 24), emK = 'em|' + (await sha('tribe-em|' + email)).slice(0, 24);
  await db.prepare('DELETE FROM tribe_tries WHERE at < ?').bind(now - 2 * 864e5).run();
  if (await count(db, ipK, hour) >= LIMITS.perIpHour) throw new Error('Too many tries from here. Try again in an hour.');
  await db.prepare('INSERT INTO tribe_tries (k, at) VALUES (?, ?)').bind(ipK, now).run();
  const out = { sent: true, minutes: LINK_MINUTES };
  if (await count(db, emK, hour) >= LIMITS.perEmailHour) return out;   // quietly: a link already went to this address a few times this hour
  const f = await subscriber(db, email);
  if (!f) return out;
  if (await count(db, 'day', now - 864e5) >= LIMITS.perDay) throw new Error('Too many sign-in emails went out today. Try again tomorrow.');
  const code = hex(24);
  await db.prepare('DELETE FROM tribe_links WHERE expires < ?').bind(now).run();
  await db.prepare('INSERT INTO tribe_links (h, email, at, expires, used) VALUES (?,?,?,?,0)').bind(await sha('tribe-link|' + code), email, now, now + LINK_MINUTES * 60e3).run();
  const url = String(base || 'https://soulnicolas.com').replace(/\/$/, '') + '/?tribe=' + code;
  const hi = f.first ? 'Hi ' + f.first + ',' : 'Hi,';
  const text = `${hi}\n\nHere is your sign-in link for soulnicolas.com. It opens the Soul Tribe parts of the site (Unreleased, Soul's Picks, Coming attractions and the Lore) on the phone or computer where you open it:\n\n${url}\n\nIt works once, for the next ${LINK_MINUTES} minutes. If you didn't ask for it, you can ignore this email.\n\nNicólas Soul`;
  await sendMail(env, { to: email, subject: 'Your Soul Tribe sign-in link', html: buildOwnerNoteHtml('Your Soul Tribe sign-in link', text).replace('Inside the Tribe · for you', 'Soul Tribe · sign in'), text, direct: true });
  await db.prepare('INSERT INTO tribe_tries (k, at) VALUES (?, ?), (?, ?)').bind(emK, now, 'day', now).run();
  return out;
}

/** Opens a sign-in link once: returns { sid, first } and starts a session, or throws a plain message. */
export async function tribeVerify(db, code) {
  await ensureTribe(db);
  if (!SID_RE.test(String(code || ''))) throw new Error('That sign-in link is not right. Ask for a new one.');
  const h = await sha('tribe-link|' + code), now = Date.now();
  const l = await db.prepare('SELECT * FROM tribe_links WHERE h = ?').bind(h).first();
  if (!l || l.used || l.expires < now) throw new Error('That sign-in link has expired or was already used. Ask for a new one.');
  const r = await db.prepare('UPDATE tribe_links SET used = 1 WHERE h = ? AND used = 0').bind(h).run();
  if (!(r.meta && r.meta.changes)) throw new Error('That sign-in link has expired or was already used. Ask for a new one.');
  const f = await subscriber(db, l.email);
  if (!f) throw new Error("That email isn't on the Soul Tribe list any more. Join again to open it.");
  const sid = hex(24);
  await db.prepare('DELETE FROM tribe_sessions WHERE expires < ?').bind(now).run();
  await db.prepare('INSERT INTO tribe_sessions (h, email, at, expires) VALUES (?,?,?,?)').bind(await sha('tribe-sid|' + sid), l.email, now, now + SESSION_DAYS * 864e5).run();
  return { sid, first: String(f.first || '') };
}

export async function tribeSignOut(db, sid) {
  if (!SID_RE.test(String(sid || ''))) return { ok: true };
  await ensureTribe(db);
  await db.prepare('DELETE FROM tribe_sessions WHERE h = ?').bind(await sha('tribe-sid|' + sid)).run();
  return { ok: true };
}

/** The public answer for someone who is not signed in: the four Soul Tribe parts left out, counts in their place. `body` is not changed. */
export function lockBody(body) {
  const relBy = {}; (body.releases || []).forEach(r => { relBy[r.release_id] = r; });
  const hasVer = {}; (body.versions || []).forEach(v => { hasVer[v.track_id] = true; });
  const locked = (body.releases || []).filter(r => r.locked);
  const unrel = t => isUnrel(t) || isUnrel(relBy[t.release_id]);
  const keep = {}, unrelSongs = [], unrelProjects = {};
  (body.tracks || []).forEach(t => {
    const r = relBy[t.release_id];
    if (!r || r.locked) return;
    if (unrel(t)) { if (hasVer[t.track_id]) { unrelSongs.push(t); unrelProjects[t.release_id] = 1; } return; }
    keep[t.track_id] = true;
  });
  const tracks = (body.tracks || []).filter(t => keep[t.track_id]);
  const relIds = {}; tracks.forEach(t => { relIds[t.release_id] = true; });
  const releases = (body.releases || []).filter(r => !r.locked && !isUnrel(r) && relIds[r.release_id]);
  const relOk = {}; releases.forEach(r => { relOk[r.release_id] = true; });
  const pls = body.playlists || [], picks = pls.filter(p => p.pick);
  const out = Object.assign({}, body, {
    releases, tracks,
    versions: (body.versions || []).filter(v => keep[v.track_id]),
    extras: (body.extras || []).filter(x => relOk[x.release_id]),
    playlists: pls.filter(p => !p.pick).map(p => Object.assign({}, p, { tracks: (p.tracks || []).filter(t => keep[t]) })).filter(p => p.tracks.length),
    artist_bio: '',
    tribe: { member: false, counts: { unreleased_songs: unrelSongs.length, unreleased_projects: Object.keys(unrelProjects).length, picks: picks.length, coming: locked.length } },
  });
  if (body.overlay) {
    const ov = body.overlay, pick = (m, ok) => { const o = {}; Object.keys(m || {}).forEach(k => { if (ok[k]) o[k] = m[k]; }); return o; };
    out.overlay = Object.assign({}, ov, { releases: pick(ov.releases, relOk), sr: pick(ov.sr, keep), tl: pick(ov.tl, keep) });
  }
  return out;
}
