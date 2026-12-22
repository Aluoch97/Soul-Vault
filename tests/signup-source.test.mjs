// Where a Soul Tribe sign-up came from: QR codes (/join?src=qr) and the merch NFC page (/soulkey, form at /join?src=merch).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withWorld, fixtureLib } from './_helpers.mjs';

// The fan list's labels live in the app code; take the two functions out of it and run them here.
const appSrc = readFileSync(new URL('../src/app/js/06-owner-tools-and-release-page.js', import.meta.url), 'utf8');
const grab = name => { const i = appSrc.indexOf('function ' + name + '('); assert.ok(i > -1, name + ' not found'); let d = 0, j = appSrc.indexOf('{', i); for (; j < appSrc.length; j++) { if (appSrc[j] === '{') d++; else if (appSrc[j] === '}' && --d === 0) break; } return appSrc.slice(i, j + 1); };
const { fanSrcLabel, fanSrcCounts } = new Function(grab('fanSrcLabel') + '\n' + grab('fanSrcCounts') + '\nreturn { fanSrcLabel, fanSrcCounts };')();

test('sign-up source: QR and merch sign-ups are saved with their tag and counted apart', () => withWorld(async (w) => {
  const join = (n, src, ip) => w.call('joinSubmit', [{ firstName: 'Fan' + n, email: `fan${n}@example.com`, emailConsent: true, source: src }], { ip });
  assert.equal((await join(1, 'https://soulnicolas.com/join?src=qr', '9.9.9.1')).result.ok, true);
  assert.equal((await join(2, 'https://soulnicolas.com/join?src=merch', '9.9.9.2')).result.ok, true);
  assert.equal((await join(3, 'https://soulnicolas.com/join?src=merch', '9.9.9.3')).result.ok, true);
  assert.equal((await join(4, 'https://soulnicolas.com/join', '9.9.9.4')).result.ok, true);
  const fans = (await w.owner('getFans')).result;
  assert.deepEqual(fanSrcCounts(fans), [['Merch tap (NFC)', 2], ['QR code', 1], ['Website form', 1]]);
}));

test('sign-up source labels', () => {
  assert.equal(fanSrcLabel('https://soulnicolas.com/join?src=merch'), 'Merch tap (NFC)');
  assert.equal(fanSrcLabel('https://soulnicolas.com/join?src=qr'), 'QR code');
  assert.equal(fanSrcLabel('https://soulnicolas.com/join?src=flyer-dec'), 'Link: flyer-dec');
  assert.equal(fanSrcLabel('https://soulnicolas.com/join'), 'Website form');
  assert.equal(fanSrcLabel('Imported contact (Gmail)'), 'Imported by hand');
  assert.equal(fanSrcLabel(''), 'Not recorded');
  assert.equal(fanSrcLabel('somewhere else'), 'Other');
});

test('join page keeps only a short plain ?src= word; merch page is hidden from search and uses src=merch', () => {
  const join = readFileSync(new URL('../public/join.html', import.meta.url), 'utf8');
  const re = new RegExp(join.match(/\/\^\[a-z0-9-\]\{1,32\}\$\//)[0].slice(1, -1));
  assert.ok(re.test('qr') && re.test('merch') && re.test('flyer-2027'));
  assert.ok(!re.test('<script>') && !re.test('QR') && !re.test('x'.repeat(33)) && !re.test(''));
  assert.match(join, /postMessage\(\{ type: 'sv-join', result: what, email: [^}]+\}, location\.origin\)/);   // only to this same site
  const key = readFileSync(new URL('../public/soulkey.html', import.meta.url), 'utf8');
  assert.match(key, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(key, /src="\/join\?embed=1&amp;src=merch"/);
  assert.match(key, /e\.origin !== location\.origin/);   // ignores messages from other sites
  const build = readFileSync(new URL('../build.js', import.meta.url), 'utf8');
  assert.match(build, /\['\/soulkey', '\/soulkey\.html'\][^\n]*X-Robots-Tag: noindex/);
  assert.ok(!/soulkey/.test(build.match(/const pages = \[[^\n]*/)[0]));   // not in the sitemap or crawler links
});

// ---------------------------------------------------------------- merch page unlock (functions/_lib/merch.js)
const kenyaLib = () => { const l = fixtureLib(); l.releases.find(r => r.release_id === 'rel_seal').title = 'A LOVE LETTER TO KENYA'; return l; };

test('merch unlock: only Soul Tribe emails get the link, it opens only the vaulted ALLTK release, one link reused, closes when turned off', () => withWorld({ lib: kenyaLib() }, async (w) => {
  assert.match((await w.call('merchUnlock', ['fan1@example.com'])).error, /not switched on/, 'needs share links on Cloudflare first');
  await w.owner('adoptDomain', 'activity');
  assert.match((await w.call('merchUnlock', ['nope'])).error, /email/);
  assert.match((await w.call('merchUnlock', ['fan1@example.com'])).error, /isn't in the Soul Tribe/);
  await w.call('joinSubmit', [{ firstName: 'Fan1', email: 'fan1@example.com', emailConsent: true, source: 'https://soulnicolas.com/join?src=merch' }], { ip: '9.9.9.1' });
  await w.call('joinSubmit', [{ firstName: 'Fan2', email: 'fan2@example.com', emailConsent: true }], { ip: '9.9.9.2' });
  const a = (await w.call('merchUnlock', ['FAN1@example.com '])).result;
  assert.equal(a.title, 'A LOVE LETTER TO KENYA');
  const token = /\?s=([A-Za-z0-9]+)$/.exec(a.url)[1];
  assert.deepEqual((await w.call('getShare', [token])).result.releases.map(r => r.release_id), ['rel_seal'], 'opens only the vaulted album');
  assert.ok(!(await w.call('getShare', ['PUB'])).result.releases.some(r => r.release_id === 'rel_seal' && !r.locked), 'the public site stays closed');
  assert.equal((await w.call('merchUnlock', ['fan2@example.com'])).result.url, a.url, 'everyone gets the same link (one row in Share links)');
  const shares = (await w.owner('getShares')).result || [];
  if (Array.isArray(shares) && shares.length) assert.equal(shares.filter(s => s.label === 'Merch owners (NFC)').length, 1);
  await w.owner('setShareActive', token, false);
  assert.match((await w.call('merchUnlock', ['fan1@example.com'])).error, /closed/, 'turning the link off in Settings closes it');
}));

test('merch unlock: no ALLTK release means a plain message, and too many tries are refused', () => withWorld(async (w) => {
  await w.owner('adoptDomain', 'activity');
  await w.call('joinSubmit', [{ firstName: 'Fan1', email: 'fan1@example.com', emailConsent: true }], { ip: '9.9.9.1' });
  assert.match((await w.call('merchUnlock', ['fan1@example.com'], { ip: '7.7.7.7' })).error, /not set up yet/);
  for (let i = 0; i < 19; i++) await w.call('merchUnlock', ['x@example.com'], { ip: '7.7.7.7' });
  assert.match((await w.call('merchUnlock', ['fan1@example.com'], { ip: '7.7.7.7' })).error, /Too many/);
}));
