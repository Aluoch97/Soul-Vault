// Booking requests (Dec 21, 2026, Nick): the form behind "Book Nicólas Soul" on Home. Anyone can send one; it is e-mailed to support@nrnszn.com
// (reply goes to the person who filled it in) and a copy is kept in D1 (`kv` key `booking:<time>-<random>`) so a request is never lost if mail is down.
import { sendMail } from './newsletter.js';
export const BOOKING_EMAIL = 'booking@soulnicolas.com';   // Cloudflare Email Routing forwards it to Nick's inbox (BOOKING_TO can override it)
export const BOOKING_FNS = ['bookingSubmit'];
export const BOOKING_TYPES = ['Live show', 'Festival', 'Private event', 'Corporate event', 'Feature or collaboration', 'Interview or press', 'Other'];
const cut = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PER_HOUR = 5;
const sha = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);

/** Cleans what the browser sent. Throws an Error with a plain message for something missing. */
export function cleanBooking(p) {
  p = p || {};
  const b = { name: cut(p.name, 80), email: cut(p.email, 120).toLowerCase(), phone: cut(p.phone, 40), type: cut(p.type, 40), date: cut(p.date, 60), where: cut(p.where, 140), budget: cut(p.budget, 100), details: cut(p.details, 3000) };
  if (!b.name) throw new Error('Please add your name.');
  if (!EMAIL.test(b.email)) throw new Error('Please add an email address I can reply to.');
  if (BOOKING_TYPES.indexOf(b.type) < 0) throw new Error('Please choose what you are booking me for.');
  return b;
}
export function bookingText(b) {
  return ['New booking request from ' + b.name + '.', '',
    'Booking: ' + b.type, 'When: ' + (b.date || '(not given)'), 'Where: ' + (b.where || '(not given)'), 'Budget: ' + (b.budget || '(not given)'),
    'Email: ' + b.email, 'Phone: ' + (b.phone || '(not given)'), '', 'Other details:', b.details || '(none)', '', 'Reply to this e-mail to answer ' + b.name + ' directly.'].join('\n');
}

/** The public call. `ip` is the visitor's address (only a hash is used, for the 5-per-hour limit). */
export async function bookingSubmit(env, db, payload, ip) {
  if (payload && cut(payload.company, 200)) return { ok: true };   // the hidden "company" box is a trap for robots: they get a thank-you and nothing is sent
  const b = cleanBooking(payload);
  const hour = Math.floor(Date.now() / 3600e3), key = 'bklim:' + hour + ':' + await sha(String(ip || 'unknown'));
  await db.prepare('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run();
  const row = await db.prepare('SELECT v FROM kv WHERE k = ?').bind(key).first(), n = row ? Number(row.v) || 0 : 0;
  if (n >= PER_HOUR) throw new Error('That is a lot of requests from one place. Please try again in an hour, or e-mail ' + BOOKING_EMAIL + '.');
  await db.prepare('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)').bind(key, String(n + 1)).run();
  await db.prepare('DELETE FROM kv WHERE k LIKE ? AND k < ?').bind('bklim:%', 'bklim:' + (hour - 3)).run().catch(() => {});
  const id = 'booking:' + new Date().toISOString() + '-' + Math.random().toString(36).slice(2, 7);
  await db.prepare('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)').bind(id, JSON.stringify({ ...b, at: Date.now() })).run();
  try { await sendMail(env, { to: env.BOOKING_TO || BOOKING_EMAIL, subject: 'Booking request: ' + b.type + ' (' + b.name + ')', text: bookingText(b), direct: true, reply_to: b.email }); }
  catch (e) { console.log('Soul Vault booking mail failed: ' + (e && e.message)); throw new Error('Your request was saved, but the e-mail to me did not go through. Please also e-mail ' + BOOKING_EMAIL + '.'); }
  return { ok: true };
}
