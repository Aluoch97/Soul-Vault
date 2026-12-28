// Early listen for the Soul Tribe (Nov 29, 2026): Nick picks a release (sealed, hidden or just not out yet), writes a line, and every fan who
// is on the newsletter list gets an email with a private listening link to THAT release only. The link is an ordinary share link
// (label "Soul Tribe early access", release scope, expires in EARLY_DAYS days, downloads never), so the public site stays closed.
// Sent through the same Resend sender and unsubscribe links as the newsletter, so the 100-a-day free tier is shared: it refuses when the day's
// newsletter plus these emails would pass the cap, and one release can be sent once (unless asked again on purpose).
import { subscribers, linksFor, sendMail, buildPlainEmailHtml, escapeHtml, DAILY_CAP, localParts } from './newsletter.js';

export const EARLY_DAYS = 14;
const DDL = ['CREATE TABLE IF NOT EXISTS early_sends (rel_id TEXT PRIMARY KEY, token TEXT NOT NULL, sent INTEGER NOT NULL, total INTEGER NOT NULL, at INTEGER NOT NULL)'];
const clean = (s, n) => String(s || '').replace(/\r/g, '').trim().slice(0, n);

async function usedToday(db) {
  try { const r = await db.prepare('SELECT sent FROM news_sends WHERE day = ?').bind(localParts(new Date()).ymd).first(); return Number(r && r.sent) || 0; } catch (e) { return 0; }
}

/** deps: { db, env, lib (owner's library), makeShare(opts) -> {token,url}, base }. send=false only looks (nothing is sent or created). */
export async function tribeEarly(deps, o) {
  const { db, env, lib, makeShare, base } = deps; o = o || {};
  await db.batch(DDL.map(s => db.prepare(s)));
  const r = (lib.releases || []).find(x => x.release_id === String(o.relId || ''));
  if (!r) throw new Error('Pick a release first.');
  const subs = await subscribers(db), used = await usedToday(db);
  const prior = await db.prepare('SELECT * FROM early_sends WHERE rel_id = ?').bind(r.release_id).first();
  const info = { title: r.title, fans: subs.length, usedToday: used, alreadySent: prior ? { sent: Number(prior.sent), at: Number(prior.at) } : null, days: EARLY_DAYS };
  if (!o.send) return info;
  if (!env.NEWSLETTER_SECRET) throw new Error('NEWSLETTER_SECRET is not set (it signs the unsubscribe links).');
  if (!env.RESEND_API_KEY) throw new Error('RESEND_API_KEY is not set, so email cannot be sent.');
  if (!subs.length) throw new Error('Nobody is on the Soul Tribe list yet.');
  if (prior && !o.again) throw new Error('This release already went out to the Tribe. Tick "Send again" if you really mean it.');
  if (subs.length + used > DAILY_CAP) throw new Error(`Not sent: ${subs.length} fans plus ${used} newsletter emails today is over the free email limit (about ${DAILY_CAP} a day). Try again tomorrow.`);
  const message = clean(o.message, 1500), subject = clean(o.subject, 150) || `Early listen: ${r.title}`;
  const made = prior && prior.token && o.again ? { token: prior.token, url: base + '/?s=' + prior.token } : await makeShare({ targetType: 'release', targetId: r.release_id, label: 'Soul Tribe early access', expiresDays: EARLY_DAYS });
  const url = made.url || base + '/?s=' + made.token;
  let sent = 0; const failed = [];
  for (const sub of subs) {
    try {
      const links = await linksFor(env.NEWSLETTER_SECRET, sub.email, null, base);
      const body = (message ? escapeHtml(message) + '\n\n' : '') + `You are hearing <b>${escapeHtml(r.title)}</b> before anyone else. This link is just for the Soul Tribe, so please keep it between us. It works for ${EARLY_DAYS} days.\n\n<a href="${escapeHtml(url)}" style="color:#a8241c;font-weight:bold;">Listen early</a>`;
      await sendMail(env, { to: sub.email, subject, html: buildPlainEmailHtml(body, sub.firstName, links, { kicker: 'Soul Tribe early listen', label: 'Early listen', issue: { date: new Date() } }), unsub: links.unsub }); sent++;
    } catch (e) { failed.push(sub.email); }
  }
  if (!sent) throw new Error('No email could be sent. Nothing was recorded; you can try again.');
  await db.prepare('INSERT OR REPLACE INTO early_sends (rel_id, token, sent, total, at) VALUES (?,?,?,?,?)').bind(r.release_id, made.token, sent, subs.length, Date.now()).run();
  return { ...info, sent, failed: failed.length, link: url, alreadySent: { sent, at: Date.now() } };
}
