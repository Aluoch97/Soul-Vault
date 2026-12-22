// Merch NFC page (/soulkey, Dec 22, 2026, Nick: the NFC tags on merch unlock "the ALLTK page that's vaulted" plus a thank-you video).
// A fan who is on the Soul Tribe list (checked by email) gets ONE shared share link to the sealed A LOVE LETTER TO KENYA release.
// The link is an ordinary release-scope share link (label "Merch owners (NFC)", no end date, no downloads), made the first time someone
// unlocks and reused after that, so Nick sees it in Settings > Share links and can turn it off there (then the unlock says it is closed).
// Honest limit: anyone can join the list with any email, and the link can be passed on; turning it off is the only way to close it.
import { ensureFans } from './fans.js';

export const MERCH_FNS = ['merchUnlock'];
export const MERCH_LABEL = 'Merch owners (NFC)';
export const MERCH_TITLE = /love\s+letter\s+to\s+kenya/i;
const KEY = 'merch_share';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const sha = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);

/** deps: { db, lib (owner's library), makeShare(opts) -> {token,url}, base }. Returns { url, title }; throws a plain message otherwise. */
export async function merchUnlock(deps, email, ip) {
  const { db, lib, makeShare, base } = deps;
  await ensureFans(db);
  await db.prepare('CREATE TABLE IF NOT EXISTS merch_unlocks (ip_hash TEXT, at INTEGER)').run();
  const h = await sha('merch|' + (ip || 'unknown')), now = Date.now();
  const recent = Number((await db.prepare('SELECT COUNT(*) AS n FROM merch_unlocks WHERE ip_hash = ? AND at > ?').bind(h, now - 3600e3).first()).n) || 0;
  if (recent >= 20) throw new Error('Too many tries from here. Try again later.');
  await db.prepare('INSERT INTO merch_unlocks (ip_hash, at) VALUES (?, ?)').bind(h, now).run();
  await db.prepare('DELETE FROM merch_unlocks WHERE at < ?').bind(now - 864e5).run();

  email = String(email || '').trim().toLowerCase().slice(0, 200);
  if (!EMAIL.test(email)) throw new Error("That email doesn't look right.");
  if (!(await db.prepare('SELECT 1 AS x FROM fans WHERE email = ?').bind(email).first())) throw new Error("That email isn't in the Soul Tribe yet. Join above and it opens.");

  const rel = ((lib && lib.releases) || []).find(r => MERCH_TITLE.test(String(r.title || '')));
  if (!rel) throw new Error('The vaulted album is not set up yet. Check back soon.');
  const kept = await db.prepare('SELECT v FROM kv WHERE k = ?').bind(KEY).first();
  let saved = null; try { saved = kept ? JSON.parse(kept.v) : null; } catch (e) {}
  if (saved && saved.token && saved.relId === rel.release_id) {
    const s = ((lib && lib.shares) || []).find(x => x.token === saved.token);
    if (s && s.active !== true) throw new Error('The vaulted album is closed right now. Check back soon.');
    if (s) return { url: base + '/?s=' + saved.token, title: rel.title };
    // The link was deleted in Settings: make a fresh one below.
  }
  const made = await makeShare({ targetType: 'release', targetId: rel.release_id, label: MERCH_LABEL });
  await db.prepare('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)').bind(KEY, JSON.stringify({ token: made.token, relId: rel.release_id, at: now })).run();
  return { url: made.url || base + '/?s=' + made.token, title: rel.title };
}
