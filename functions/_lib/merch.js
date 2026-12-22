// Merch NFC page (/soulkey). Dec 22, 2026, Nick: the NFC tags on merch unlock "the ALLTK page that's vaulted" and a thank-you video,
// then (same day) "Build it that way": ONE code per tag, claimed by the first Soul Tribe email that uses it (after that the tag works for that
// email only), the album streams on the page only while that email is signed in, no downloads, and NO shared link.
//
// How:
// - Each tag holds https://soulnicolas.com/soulkey?t=<code>. Only SHA-256 hashes of the codes are in the repo (merch-codes.json, made by
//   `node tools/make-merch-codes.mjs <count> <csv path>`, which prints the plain codes to a CSV that must NOT be committed).
// - merchClaim(code, email): the email must be on the Soul Tribe list (fans). The first email claims the tag (merch_claims); the same email can
//   claim again on another phone; any other email is refused. It starts a "signed in" session (merch_sessions, a random id kept on the phone).
// - merchAlbum(sid): while the session is good, lists the sealed release whose title matches MERCH_TITLE, each song with a short-lived ticket
//   address /merch-audio?t=<ticket> (functions/merch-audio.js). The storage address of a song never reaches the phone.
// - Codes can also sit in the D1 table merch_codes (same hash, own tag number); the tests use that.
// - Owner: merchTags (claimed tags + count), merchTagSet(n, 'off' | 'on' | 'free').
// Honest limits: anyone can join the Tribe with any email, so a tag's first tapper decides who it belongs to; someone can record what plays;
// songs that only live on Google Drive (not on our own storage) are listed as "not ready" because they cannot be streamed safely from here.
import { ensureFans } from './fans.js';
import CODES from '../../merch-codes.json';

export const MERCH_PUBLIC = ['merchClaim', 'merchAlbum', 'merchSignOut'];
export const MERCH_OWNER = ['merchTags', 'merchTagSet'];
export const MERCH_TITLE = /love\s+letter\s+to\s+kenya/i;
export const SESSION_DAYS = 180;
export const TICKET_HOURS = 6;
export const CODE_RE = /^[a-hj-km-np-z2-9]{16}$/;   // 16 characters, no 0/o/1/i/l

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DDL = [
  'CREATE TABLE IF NOT EXISTS merch_claims (n INTEGER PRIMARY KEY, email TEXT NOT NULL, at INTEGER NOT NULL, off INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS merch_sessions (sid TEXT PRIMARY KEY, n INTEGER NOT NULL, email TEXT NOT NULL, at INTEGER NOT NULL, expires INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS merch_audio (tid TEXT PRIMARY KEY, sid TEXT NOT NULL, rkey TEXT NOT NULL, expires INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS merch_tries (ip_hash TEXT, at INTEGER)',
  'CREATE TABLE IF NOT EXISTS merch_codes (h TEXT PRIMARY KEY, n INTEGER NOT NULL UNIQUE)',   // extra codes kept in the database (same hashes); the file's codes are the main list
];
const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n))).map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(b => b.toString(16).padStart(2, '0')).join('');
export const codeHash = code => sha('soulkey|' + code);
const BY_HASH = new Map((CODES.codes || []).map(c => [c.h, c.n]));

export async function ensureMerch(db) { await db.batch(DDL.map(s => db.prepare(s))); }

async function tooMany(db, ip) {
  const h = (await sha('merch|' + (ip || 'unknown'))).slice(0, 24), now = Date.now();
  const n = Number((await db.prepare('SELECT COUNT(*) AS n FROM merch_tries WHERE ip_hash = ? AND at > ?').bind(h, now - 3600e3).first()).n) || 0;
  await db.prepare('INSERT INTO merch_tries (ip_hash, at) VALUES (?, ?)').bind(h, now).run();
  await db.prepare('DELETE FROM merch_tries WHERE at < ?').bind(now - 864e5).run();
  return n >= 20;
}

function albumRelease(lib) { return ((lib && lib.releases) || []).find(r => MERCH_TITLE.test(String(r.title || ''))) || null; }

/** A session that is still good: exists, not expired, and its tag still belongs to that email and is not turned off. */
export async function goodSession(db, sid) {
  if (!/^[0-9a-f]{48}$/.test(String(sid || ''))) return null;
  const s = await db.prepare('SELECT * FROM merch_sessions WHERE sid = ?').bind(sid).first();
  if (!s || s.expires < Date.now()) return null;
  const c = await db.prepare('SELECT * FROM merch_claims WHERE n = ?').bind(s.n).first();
  if (!c || c.off || c.email !== s.email) return null;
  return s;
}

async function albumFor(db, lib, sid, base) {
  const rel = albumRelease(lib);
  if (!rel) throw new Error('The vaulted album is not set up yet. Check back soon.');
  const now = Date.now(), until = now + TICKET_HOURS * 3600e3;
  await db.prepare('DELETE FROM merch_audio WHERE expires < ?').bind(now).run();
  const tracks = ((lib && lib.tracks) || []).filter(t => t.release_id === rel.release_id && !t.hidden).sort((a, b) => (Number(a.track_no) || 0) - (Number(b.track_no) || 0));
  const out = [];
  for (const t of tracks) {
    const vs = ((lib && lib.versions) || []).filter(v => v.track_id === t.track_id && !v.hidden);
    const v = vs.find(x => x.is_primary && /^r2:/.test(String(x.audio || ''))) || vs.find(x => /^r2:/.test(String(x.audio || '')));
    let src = '';
    if (v) { const tid = hex(24); await db.prepare('INSERT INTO merch_audio (tid, sid, rkey, expires) VALUES (?,?,?,?)').bind(tid, sid, String(v.audio).slice(3), until).run(); src = '/merch-audio?t=' + tid; }
    out.push({ title: String(t.title || ''), no: Number(t.track_no) || out.length + 1, duration: String((v && v.duration) || ''), src });
  }
  const cover = /^[A-Za-z0-9_-]{6,80}$/.test(String(rel.cover_file_id || '')) ? base + 'img/' + rel.cover_file_id + '/400' : '';
  return { title: String(rel.title || ''), cover, tracks: out };
}

/** deps: { db, lib (owner's library), mediaBase }. */
export async function merchClaim(deps, code, email, ip) {
  const { db, lib, mediaBase } = deps;
  await ensureFans(db); await ensureMerch(db);
  if (await tooMany(db, ip)) throw new Error('Too many tries from here. Try again later.');
  code = String(code || '').trim().toLowerCase();
  let n;
  if (CODE_RE.test(code)) { const h = await codeHash(code); n = BY_HASH.get(h); if (!n) { const r = await db.prepare('SELECT n FROM merch_codes WHERE h = ?').bind(h).first(); n = r && r.n; } }
  if (!n) throw new Error("That tag code isn't one of ours. Tap the tag on your merch again.");
  email = String(email || '').trim().toLowerCase().slice(0, 200);
  if (!EMAIL.test(email)) throw new Error("That email doesn't look right.");
  if (!(await db.prepare('SELECT 1 AS x FROM fans WHERE email = ?').bind(email).first())) throw new Error("That email isn't in the Soul Tribe yet. Join above, then it opens.");
  if (!albumRelease(lib)) throw new Error('The vaulted album is not set up yet. Check back soon.');
  await db.prepare('INSERT OR IGNORE INTO merch_claims (n, email, at, off) VALUES (?, ?, ?, 0)').bind(n, email, Date.now()).run();
  const c = await db.prepare('SELECT * FROM merch_claims WHERE n = ?').bind(n).first();
  if (c.off) throw new Error('This tag has been turned off. Reach out at booking@soulnicolas.com if that seems wrong.');
  if (c.email !== email) throw new Error('This tag already belongs to someone else. Each tag opens the album for one person.');
  const sid = hex(24), now = Date.now();
  await db.prepare('INSERT INTO merch_sessions (sid, n, email, at, expires) VALUES (?,?,?,?,?)').bind(sid, n, email, now, now + SESSION_DAYS * 864e5).run();
  return { sid, tag: n, album: await albumFor(db, lib, sid, mediaBase) };
}

export async function merchAlbum(deps, sid) {
  const { db, lib, mediaBase } = deps;
  await ensureMerch(db);
  const s = await goodSession(db, sid);
  if (!s) throw new Error('signed out');
  return { ...(await albumFor(db, lib, s.sid, mediaBase)), tag: s.n };
}

export async function merchSignOut(db, sid) {
  await ensureMerch(db);
  await db.prepare('DELETE FROM merch_audio WHERE sid = ?').bind(String(sid || '')).run();
  await db.prepare('DELETE FROM merch_sessions WHERE sid = ?').bind(String(sid || '')).run();
  return { ok: true };
}

/** Owner: which tags are claimed, by whom. */
export async function merchTags(db) {
  await ensureMerch(db);
  const rows = (await db.prepare('SELECT n, email, at, off FROM merch_claims ORDER BY n').all()).results;
  const extra = Number((await db.prepare('SELECT COUNT(*) AS n FROM merch_codes').first()).n) || 0;
  return { total: BY_HASH.size + extra, claimed: rows.length, tags: rows.map(r => ({ n: r.n, email: r.email, at: r.at, off: !!r.off })) };
}
/** Owner: 'off' stops a tag (and signs its phones out), 'on' turns it back on, 'free' lets the next email claim it. */
export async function merchTagSet(db, n, what) {
  await ensureMerch(db); n = Number(n);
  if (!(await db.prepare('SELECT 1 AS x FROM merch_claims WHERE n = ?').bind(n).first())) throw new Error('That tag has not been claimed.');
  if (what === 'off' || what === 'free') {
    await db.prepare('DELETE FROM merch_audio WHERE sid IN (SELECT sid FROM merch_sessions WHERE n = ?)').bind(n).run();
    await db.prepare('DELETE FROM merch_sessions WHERE n = ?').bind(n).run();
  }
  if (what === 'off') await db.prepare('UPDATE merch_claims SET off = 1 WHERE n = ?').bind(n).run();
  else if (what === 'on') await db.prepare('UPDATE merch_claims SET off = 0 WHERE n = ?').bind(n).run();
  else if (what === 'free') await db.prepare('DELETE FROM merch_claims WHERE n = ?').bind(n).run();
  else throw new Error('Pick off, on or free.');
  return merchTags(db);
}

/** GET /merch-audio?t=<ticket>: streams one song from our storage while the ticket and its session are good. */
export async function merchAudio(env, request) {
  const bad = (s, m) => new Response(m, { status: s, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  if (!env.DB || !env.MEDIA) return bad(503, 'Not set up.');
  await ensureMerch(env.DB);
  const tid = new URL(request.url).searchParams.get('t') || '';
  if (!/^[0-9a-f]{48}$/.test(tid)) return bad(404, 'Not found.');
  const tk = await env.DB.prepare('SELECT * FROM merch_audio WHERE tid = ?').bind(tid).first();
  if (!tk || tk.expires < Date.now() || !(await goodSession(env.DB, tk.sid))) return bad(403, 'Signed out. Tap your merch tag again.');
  const obj = await env.MEDIA.get(tk.rkey, { range: request.headers });
  if (!obj) return bad(404, 'Not found.');
  const h = new Headers({ 'cache-control': 'private, no-store', 'accept-ranges': 'bytes', 'content-disposition': 'inline', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff' });
  h.set('content-type', (obj.httpMetadata && obj.httpMetadata.contentType) || 'audio/mpeg');
  const r = obj.range, size = obj.size;
  if (request.headers.get('range') && r && (typeof r.offset === 'number' || typeof r.suffix === 'number')) {
    const off = typeof r.suffix === 'number' ? Math.max(0, size - r.suffix) : r.offset;
    const len = typeof r.suffix === 'number' ? size - off : typeof r.length === 'number' ? r.length : size - off;
    r.offset = off;
    h.set('content-range', `bytes ${r.offset}-${r.offset + len - 1}/${size}`); h.set('content-length', String(len));
    return new Response(obj.body, { status: 206, headers: h });
  }
  h.set('content-length', String(size));
  return new Response(obj.body, { status: 200, headers: h });
}
