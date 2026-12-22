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

// ---------------------------------------------------------------- merch tags (functions/_lib/merch.js, functions/merch-audio.js)
const kenyaLib = () => {
  const l = fixtureLib();
  l.releases.find(r => r.release_id === 'rel_seal').title = 'A LOVE LETTER TO KENYA';
  l.tracks.push({ track_id: 'trk_s2', release_id: 'rel_seal', track_no: 2, title: 'Drive Only', hidden: false, lyrics: '', category: 'Main', unreleased: false });
  l.versions.find(v => v.version_id === 'ver_s1').audio = 'r2:audio/kenya-1.mp3';
  l.versions.push({ version_id: 'ver_s2', track_id: 'trk_s2', label: 'Original', is_primary: true, hidden: false, audio: 'drive:abc', url: '' });
  return l;
};
const CODE_A = 'abcdefghjkmnpq23', CODE_B = 'zyxwvutsrqpnmk98';
async function setup(w) {
  for (const [code, n] of [[CODE_A, 901], [CODE_B, 902]]) await w.db.prepare('CREATE TABLE IF NOT EXISTS merch_codes (h TEXT PRIMARY KEY, n INTEGER NOT NULL UNIQUE)').run().then(() => w.t.merch.codeHash(code)).then(h => w.db.prepare('INSERT INTO merch_codes (h, n) VALUES (?, ?)').bind(h, n).run());
  await w.media.put('audio/kenya-1.mp3', new Uint8Array(Array.from({ length: 100 }, (_, i) => i)), { httpMetadata: { contentType: 'audio/mpeg' } });
  for (const [n, e] of [[1, 'fan1@example.com'], [2, 'fan2@example.com']]) await w.call('joinSubmit', [{ firstName: 'Fan' + n, email: e, emailConsent: true, source: 'https://soulnicolas.com/join?src=merch' }], { ip: '9.9.9.' + n });
}
const audio = (w, src, range) => w.t.merchAudioGet({ env: w.env, request: new Request('https://soulnicolas.com' + src, { headers: range ? { range } : {} }) });

test('merch tags: one tag, one email; the album streams only while signed in; no shared link', () => withWorld({ lib: kenyaLib() }, async (w) => {
  await setup(w);
  assert.match((await w.call('merchClaim', ['nottherightcode1', 'fan1@example.com'])).error, /isn't one of ours/);
  assert.match((await w.call('merchClaim', [CODE_A, 'stranger@example.com'])).error, /isn't in the Soul Tribe/);
  const a = (await w.call('merchClaim', [CODE_A.toUpperCase(), ' FAN1@example.com'])).result;
  assert.equal(a.tag, 901); assert.equal(a.album.title, 'A LOVE LETTER TO KENYA');
  assert.deepEqual(a.album.tracks.map(t => [t.title, !!t.src]), [['Song trk_s1', true], ['Drive Only', false]], 'only songs on our own storage play');
  assert.ok(!JSON.stringify(a).includes('kenya-1.mp3') && !JSON.stringify(a).includes('?s='), 'no storage address and no share link reach the phone');
  assert.match((await w.call('merchClaim', [CODE_A, 'fan2@example.com'])).error, /belongs to someone else/, 'the tag is taken');
  const again = (await w.call('merchClaim', [CODE_A, 'fan1@example.com'])).result;   // same email on a second phone
  assert.notEqual(again.sid, a.sid);
  assert.equal((await w.call('merchClaim', [CODE_B, 'fan2@example.com'])).result.tag, 902, 'another tag, another fan');

  const src = a.album.tracks[0].src;
  let r = await audio(w, src); assert.equal(r.status, 200); assert.equal((await r.arrayBuffer()).byteLength, 100);
  assert.match(r.headers.get('cache-control'), /no-store/);
  r = await audio(w, src, 'bytes=10-19'); assert.equal(r.status, 206); assert.equal(r.headers.get('content-range'), 'bytes 10-19/100'); assert.deepEqual([...new Uint8Array(await r.arrayBuffer())], [10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  assert.equal((await audio(w, '/merch-audio?t=' + 'f'.repeat(48))).status, 403);
  assert.equal((await w.call('merchAlbum', [a.sid])).result.tracks.length, 2);

  await w.call('merchSignOut', [a.sid]);
  assert.match((await w.call('merchAlbum', [a.sid])).error, /signed out/);
  assert.equal((await audio(w, src)).status, 403, 'signing out stops the song');

  assert.equal((await w.call('merchTags', ['wrong'])).ok, false);
  const tags = (await w.owner('merchTags')).result;
  assert.equal(tags.claimed, 2); assert.deepEqual(tags.tags.map(t => [t.n, t.email]), [[901, 'fan1@example.com'], [902, 'fan2@example.com']]);
  await w.owner('merchTagSet', 901, 'off');
  assert.match((await w.call('merchAlbum', [again.sid])).error, /signed out/, 'turning a tag off signs its phones out');
  assert.match((await w.call('merchClaim', [CODE_A, 'fan1@example.com'])).error, /turned off/);
  await w.owner('merchTagSet', 901, 'free');
  assert.equal((await w.call('merchClaim', [CODE_A, 'fan2@example.com'])).result.tag, 901, 'a freed tag can be claimed again');
}));

test('merch tags: no ALLTK release gives a plain message, and too many tries are refused', () => withWorld(async (w) => {
  await setup(w);
  assert.match((await w.call('merchClaim', [CODE_A, 'fan1@example.com'], { ip: '7.7.7.7' })).error, /not set up yet/);
  for (let i = 0; i < 19; i++) await w.call('merchClaim', ['x', 'x@example.com'], { ip: '7.7.7.7' });
  assert.match((await w.call('merchClaim', [CODE_A, 'fan1@example.com'], { ip: '7.7.7.7' })).error, /Too many/);
}));

test('merch codes file holds hashes only (no plain codes in this public repo)', () => {
  const f = JSON.parse(readFileSync(new URL('../merch-codes.json', import.meta.url), 'utf8'));
  assert.ok(f.codes.length >= 1);
  assert.ok(f.codes.every(c => /^[0-9a-f]{64}$/.test(c.h) && Number.isInteger(c.n) && Object.keys(c).length === 2));
  assert.equal(new Set(f.codes.map(c => c.n)).size, f.codes.length);
});
