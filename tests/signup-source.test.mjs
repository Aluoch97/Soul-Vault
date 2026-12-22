// Where a Soul Tribe sign-up came from: QR codes (/join?src=qr) and the merch NFC page (/soulkey, form at /join?src=merch).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withWorld } from './_helpers.mjs';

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
  assert.match(join, /postMessage\(\{ type: 'sv-join', result: what \}, location\.origin\)/);   // only to this same site
  const key = readFileSync(new URL('../public/soulkey.html', import.meta.url), 'utf8');
  assert.match(key, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(key, /src="\/join\?embed=1&amp;src=merch"/);
  assert.match(key, /e\.origin !== location\.origin/);   // ignores messages from other sites
  const build = readFileSync(new URL('../build.js', import.meta.url), 'utf8');
  assert.match(build, /\['\/soulkey', '\/soulkey\.html'\][^\n]*X-Robots-Tag: noindex/);
  assert.ok(!/soulkey/.test(build.match(/const pages = \[[^\n]*/)[0]));   // not in the sitemap or crawler links
});
