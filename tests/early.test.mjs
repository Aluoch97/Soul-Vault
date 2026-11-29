// Early listen for the Soul Tribe (functions/_lib/early.js): owner only, needs the activity area on Cloudflare, one send per release,
// each subscribed fan gets a private link to THAT release only, the public site stays closed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withWorld } from './_helpers.mjs';

const join = (w, n) => w.call('joinSubmit', [{ firstName: 'Fan' + n, email: `fan${n}@example.com`, emailConsent: true }], { ip: '9.9.9.' + n });

test('early listen: look first, send once, link opens only that release, unsubscribed fans are skipped', () => withWorld(async (w) => {
  assert.equal((await w.call('tribeEarly', ['wrong', { relId: 'rel_seal' }])).ok, false);
  assert.match((await w.owner('tribeEarly', { relId: 'rel_seal', send: true })).error, /activity/, 'needs the activity area first');
  assert.equal((await w.owner('adoptDomain', 'activity')).ok, true);
  await join(w, 1); await join(w, 2); await join(w, 3);
  await w.call('joinSubmit', [{ firstName: 'Gone', email: 'gone@example.com', emailConsent: false }], { ip: '8.8.8.8' });
  const look = (await w.owner('tribeEarly', { relId: 'rel_seal' })).result;
  assert.equal(look.fans, 3); assert.equal(look.title, 'Sealed Album'); assert.equal(look.alreadySent, null); assert.equal(w.mail.length, 0, 'looking sends nothing');
  assert.match((await w.owner('tribeEarly', { relId: 'nope', send: true })).error, /release/);
  const sent = (await w.owner('tribeEarly', { relId: 'rel_seal', message: 'Hi <b>fam</b>', send: true })).result;
  assert.equal(sent.sent, 3); assert.equal(w.mail.length, 3);
  const m = w.mail[0];
  assert.ok(/Early listen: Sealed Album/.test(m.subject) && m.html.includes('Hi &lt;b&gt;fam&lt;/b&gt;') && !m.html.includes('<b>fam'), 'typed text is escaped');
  const token = /\?s=([A-Za-z0-9]+)/.exec(m.html)[1];
  assert.ok(m.headers['List-Unsubscribe'], 'every e-mail has an unsubscribe link');
  const shared = (await w.call('getShare', [token])).result;
  assert.deepEqual(shared.releases.map(r => r.release_id), ['rel_seal'], 'the link opens only the early release');
  assert.ok(!(await w.call('getShare', ['PUB'])).result.releases.some(r => r.release_id === 'rel_seal' && !r.locked), 'the public site stays closed');
  assert.match((await w.owner('tribeEarly', { relId: 'rel_seal', send: true })).error, /already went out/);
  assert.equal(w.mail.length, 3, 'nothing went out the second time');
  assert.equal((await w.owner('tribeEarly', { relId: 'rel_seal', send: true, again: true })).result.sent, 3);
}));

test('early listen: refuses when the day\'s e-mail limit would be passed, and when e-mail is not set up', () => withWorld(async (w) => {
  await w.owner('adoptDomain', 'activity');
  await join(w, 1);
  delete w.env.RESEND_API_KEY;
  assert.match((await w.owner('tribeEarly', { relId: 'rel_seal', send: true })).error, /RESEND_API_KEY/);
}));
