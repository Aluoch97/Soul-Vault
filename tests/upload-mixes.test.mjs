import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withWorld, fixtureLib, FUTURE, OWNER_KEY } from './_helpers.mjs';
import { songTitle, normName, matchFiles, readAudioFolder, replaceSongs, readKey } from '../tools/upload-mixes.mjs';

test('upload-mixes: file names and song titles are compared without numbers, mix notes, capitals, accents or punctuation', () => {
  assert.equal(normName('03 HOLD ME TIGHTER (mix v6 bus).m4a'), 'holdmetighter');
  assert.equal(normName('05 WE JUST FRIENDS mix v4.m4a'), 'wejustfriends');
  assert.equal(normName('11 SUNSET IN NAIROBI (master v6 warm).m4a'), 'sunsetinnairobi');
  assert.equal(normName('12 SAIL AWAY! (mix v3).m4a'), 'sailaway');
  assert.equal(normName('08 RETROGRADE _ DONE WITH ME.m4a'), normName('RETROGRADE / DONE WITH ME', { stripVersion: false }));
  assert.equal(normName('Hold Me Tighter'), 'holdmetighter');
});

test('upload-mixes: the key file must be private and is never taken from the command line', () => {
  const d = mkdtempSync(join(tmpdir(), 'uk-')), f = join(d, 'key');
  try {
    assert.throws(() => readKey(f), /No key file/);
    writeFileSync(f, 'secret-key\n'); chmodSync(f, 0o644);
    assert.throws(() => readKey(f), /chmod 600/);
    chmodSync(f, 0o600); assert.equal(readKey(f), 'secret-key');
    writeFileSync(f, ''); assert.throws(() => readKey(f), /empty/);
  } finally { rmSync(d, { recursive: true }); }
});

function world() {
  const lib = fixtureLib();
  lib.releases.push({ release_id: 'rel_kenya', title: 'A LOVE LETTER TO KENYA', year: '2027', type: 'Album', cover_file_id: 'cover_kenya_xx', hidden: false, unreleased: false, unlock_at: FUTURE });
  const t = (id, no, title) => ({ track_id: id, release_id: 'rel_kenya', track_no: no, title, hidden: false, lyrics: '', category: 'Main', unreleased: false });
  lib.tracks.push(t('trk_k1', 1, 'PASSION'), t('trk_k2', 2, 'RETROGRADE / DONE WITH ME'), t('trk_k3', 3, 'KENYAN KANYE'), t('trk_k4', 4, 'ON A LINK'), t('trk_k5', 5, 'NOT ON DISK'));
  const v = (id, tid, extra = {}) => ({ version_id: id, track_id: tid, label: 'Original', is_primary: true, hidden: false, audio: 'drive:' + id, url: '', format: 'WAV', ...extra });
  lib.versions.push(v('ver_k1', 'trk_k1'), v('ver_k2', 'trk_k2'), v('ver_k3', 'trk_k3'), v('ver_k4', 'trk_k4', { format: 'YOUTUBE', audio: '' }), v('ver_k5', 'trk_k5'));
  return lib;
}
const API = w => ({
  async call(fn, ...args) { const r = await w.owner(fn, ...args); if (!r.ok) throw new Error(r.error); return r.result; },
  async put(key, bytes, type) { const r = await w.put(key, { type, bytes }); if (r.status !== 200) throw new Error(r.body.error); },
  seconds: () => 125,
});

test('upload-mixes: replaces the matching songs of a sealed release in place, leaves the rest alone, never prints the key', () => withWorld({ lib: world() }, async (w) => {
  const d = mkdtempSync(join(tmpdir(), 'mx-'));
  try {
    for (const n of ['01 PASSION (mix v7 bus).m4a', '02 RETROGRADE _ DONE WITH ME.m4a', '03 KENYAN KANYE.m4a', '04 ON A LINK.m4a', '05 NOT IN THE ALBUM (mix v1).m4a']) writeFileSync(join(d, n), new Uint8Array(4000).fill(7));
    writeFileSync(join(d, 'notes.txt'), 'ignored'); writeFileSync(join(d, '06 MASTER.wav'), 'wav is not a streaming copy');
    assert.equal((await w.owner('adoptDomain', 'catalog')).ok, true);
    const files = readAudioFolder(d); assert.equal(files.length, 5);
    const lines = [], io = API(w);
    const before = (await w.owner('getLibrary')).result.versions;
    // looking changes nothing
    const dry = await replaceSongs({ io, release: 'love letter to kenya', files, go: false, log: s => lines.push(s) });
    assert.equal(dry.matched.length, 3); assert.equal(dry.done.length, 0);
    assert.deepEqual(dry.unmatched.map(x => x.file.name), ['05 NOT IN THE ALBUM (mix v1).m4a']);
    assert.deepEqual(dry.skipped.map(x => x.track.title), ['ON A LINK']);
    assert.deepEqual(dry.untouched.map(t => t.title), ['ON A LINK', 'NOT ON DISK']);
    assert.deepEqual((await w.owner('getLibrary')).result.versions.map(v => v.audio), before.map(v => v.audio));
    // doing it
    const out = await replaceSongs({ io, release: 'love letter to kenya', files, go: true, log: s => lines.push(s) });
    assert.equal(out.done.length, 3);
    const after = (await w.owner('getLibrary')).result.versions, by = id => after.find(v => v.version_id === id);
    for (const id of ['ver_k1', 'ver_k2', 'ver_k3']) { assert.match(by(id).audio, /^r2:.+\.m4a$/); assert.equal(by(id).duration, '2:05'); assert.equal(by(id).is_primary, true); assert.equal(by(id).label, 'Original'); }
    assert.equal(by('ver_k4').format, 'YOUTUBE'); assert.equal(by('ver_k5').audio, 'drive:ver_k5');   // link song and a song with no file are untouched
    assert.equal(after.length, before.length);                                                  // replaced in place: no extra versions
    assert.ok(!lines.join('\n').includes(OWNER_KEY), 'the owner key is never printed');
    assert.deepEqual(w.appsCalls().filter(c => /^studio/.test(c.fn)), []);
  } finally { rmSync(d, { recursive: true }); }
}));

test('upload-mixes: asks first, refuses a release that is not on Cloudflare yet, and stops with a clear message on a wrong or missing release', () => withWorld({ lib: world() }, async (w) => {
  const d = mkdtempSync(join(tmpdir(), 'mx-')); writeFileSync(join(d, '01 PASSION.m4a'), new Uint8Array(100));
  try {
    const files = readAudioFolder(d), io = API(w);
    await assert.rejects(replaceSongs({ io, release: 'nothing like this', files, log() {} }), /No release has/);
    await assert.rejects(replaceSongs({ io, release: 'love letter to kenya', files, go: true, log() {} }), /Switch the catalog/);   // catalog still on the Sheet: nothing was uploaded
    assert.equal(w.media ? (await w.media.head?.('a-love-letter-to-kenya/01-passion-original-0000.m4a')) ?? null : null, null);
  } finally { rmSync(d, { recursive: true }); }
}));

test('upload-mixes: matching never pairs two files with one song, and a name that fits two songs is refused', () => {
  const tracks = [{ track_id: 'a', title: 'Twin' }, { track_id: 'b', title: 'Twin (Reprise)' }, { track_id: 'c', title: 'Solo' }];
  const versions = tracks.map(t => ({ version_id: 'v' + t.track_id, track_id: t.track_id, is_primary: true, format: 'MP3' }));
  const r = matchFiles([{ name: '01 Solo.m4a' }, { name: '02 SOLO (mix v2).m4a' }, { name: '03 Twin.m4a' }], tracks, versions);
  assert.deepEqual(r.matched.map(m => m.track.track_id), ['c', 'a']);
  assert.equal(r.unmatched.length, 1);   // the second "Solo" file has no song left
  const tw = [{ track_id: 'x', title: 'Foo (Part 1)' }, { track_id: 'y', title: 'Foo (Part 2)' }];
  const r2 = matchFiles([{ name: '01 Foo.m4a' }], tw, tw.map(t => ({ version_id: 'v' + t.track_id, track_id: t.track_id, is_primary: true, format: 'MP3' })));
  assert.equal(r2.matched.length, 0); assert.match(r2.unmatched[0].why, /more than one/);
});

test('upload-mixes: the real command line talks to /api and /upload the way the site expects (looks first, then --go)', () => withWorld({ lib: world() }, async (w) => {
  const { createServer } = await import('node:http'), { execFile } = await import('node:child_process'), { promisify } = await import('node:util');
  const run = promisify(execFile);
  const srv = createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c); const body = Buffer.concat(chunks);
    const u = new URL(req.url, 'http://x'); let out;
    if (req.method === 'POST' && u.pathname === '/api') { const j = JSON.parse(body.toString()); out = await w.call(j.fn, j.args); }
    else if (req.method === 'PUT' && u.pathname === '/upload') { const r = await w.put(u.searchParams.get('key'), { ownerKey: req.headers['x-owner-key'], type: req.headers['content-type'], bytes: new Uint8Array(body) }); out = r.body; res.statusCode = r.status; }
    res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(out));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const d = mkdtempSync(join(tmpdir(), 'cli-')), kf = join(d, 'key'); writeFileSync(kf, OWNER_KEY + '\n'); chmodSync(kf, 0o600);
  const songs = join(d, 'songs'); (await import('node:fs')).mkdirSync(songs); writeFileSync(join(songs, '01 PASSION (mix v7 bus).m4a'), new Uint8Array(3000).fill(1));
  const cli = (...a) => run(process.execPath, ['tools/upload-mixes.mjs', '--release', 'love letter to kenya', '--dir', songs, '--base', 'http://127.0.0.1:' + srv.address().port, '--key-file', kf, ...a], { cwd: new URL('..', import.meta.url).pathname });
  try {
    assert.equal((await w.owner('adoptDomain', 'catalog')).ok, true);
    const dry = await cli(); assert.match(dry.stdout, /would be replaced/); assert.match(dry.stdout, /track 1 "PASSION"/);
    const lib0 = (await w.owner('getLibrary')).result.versions.find(v => v.version_id === 'ver_k1'); assert.match(lib0.audio, /^drive:/);
    const go = await cli('--go'); assert.match(go.stdout, /1 song\(s\) replaced/); assert.ok(!(go.stdout + go.stderr).includes(OWNER_KEY));
    assert.match((await w.owner('getLibrary')).result.versions.find(v => v.version_id === 'ver_k1').audio, /^r2:kenya\/.*\.m4a$/);
    chmodSync(kf, 0o644); await assert.rejects(cli(), e => /chmod 600/.test(e.stderr) && !e.stderr.includes(OWNER_KEY));
  } finally { srv.close(); rmSync(d, { recursive: true }); }
}));

test('upload-mixes --password: signs in with the owner password for this run and never prints it', () => withWorld({ lib: world() }, async (w) => {
  const { createServer } = await import('node:http'), { execFile } = await import('node:child_process'), { promisify } = await import('node:util'), run = promisify(execFile);
  const srv = createServer(async (req, res) => { const c = []; for await (const x of req) c.push(x); const j = JSON.parse(Buffer.concat(c).toString()); res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(await w.call(j.fn, j.args))); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const d = mkdtempSync(join(tmpdir(), 'pw-')), kf = join(d, 'pw'), songs = join(d, 's'); (await import('node:fs')).mkdirSync(songs);
  writeFileSync(join(songs, '01 PASSION.m4a'), new Uint8Array(100)); writeFileSync(kf, 'a long enough password\n'); chmodSync(kf, 0o600);
  const cli = (pw) => run(process.execPath, ['tools/upload-mixes.mjs', '--release', 'love letter to kenya', '--dir', songs, '--base', 'http://127.0.0.1:' + srv.address().port, '--key-file', kf, '--password'], { cwd: new URL('..', import.meta.url).pathname });
  try {
    assert.equal((await w.owner('setOwnerPassword', 'a long enough password')).ok, true);
    const ok = await cli(); assert.match(ok.stdout, /would be replaced/); assert.ok(!(ok.stdout + ok.stderr).includes('long enough'));
    writeFileSync(kf, 'a wrong password here\n'); await assert.rejects(cli(), e => /not right/.test(e.stderr) && !e.stderr.includes('wrong password here'));
  } finally { srv.close(); rmSync(d, { recursive: true }); }
}));

test('upload-mixes: --map pairs a file with a song whose name differs, and a wrong song number is refused', () => {
  const tracks = [{ track_id: 'a', track_no: 4, title: 'YOUR LOVE IS CALLING / SUMMER 18' }], versions = [{ version_id: 'v', track_id: 'a', is_primary: true, format: 'WAV' }];
  const r = matchFiles([{ name: '04 THE CALL.m4a', no: 4 }, { name: '05 X.m4a', no: 5 }], tracks, versions, { 4: 4, 5: 9 });
  assert.deepEqual(r.matched.map(m => m.track.track_id), ['a']); assert.match(r.unmatched[0].why, /does not exist/);
});

test('upload-mixes: --add makes NEW songs at the end of the release, --rename retitles a song, both only with --go', () => withWorld({ lib: world() }, async (w) => {
  const d = mkdtempSync(join(tmpdir(), 'ad-'));
  try {
    for (const n of ['01 PASSION.m4a', '02 THE CALL (mix v19 vocals).m4a', '03 RETROGRADE _ DONE WITH ME.m4a', '04 SAIL AWAY! (mix v3).m4a']) writeFileSync(join(d, n), new Uint8Array(500).fill(3));
    assert.equal((await w.owner('adoptDomain', 'catalog')).ok, true);
    const files = readAudioFolder(d); files.forEach((f, i) => { f.no = i + 1; });
    const io = API(w), lines = [], tracks = async () => (await w.owner('getLibrary')).result.tracks.filter(t => t.release_id === 'rel_kenya');
    assert.equal(songTitle('03 RETROGRADE _ DONE WITH ME.m4a'), 'RETROGRADE / DONE WITH ME'); assert.equal(songTitle('04 SAIL AWAY! (mix v3).m4a'), 'SAIL AWAY!');
    const args = { io, release: 'love letter to kenya', files, map: { 2: 4 }, rename: { 4: 'THE CALL' }, add: [3, 4], titles: { 4: 'SAIL AWAY 2' }, log: s => lines.push(s) };
    await replaceSongs({ ...args, go: false }); assert.equal((await tracks()).length, 5); assert.ok(lines.some(l => /NEW song "RETROGRADE \/ DONE WITH ME"/.test(l)));
    const out = await replaceSongs({ ...args, go: true });
    const after = await tracks(); assert.equal(after.length, 7);
    assert.equal(after.find(t => t.track_no === 4).title, 'THE CALL');
    assert.deepEqual(after.filter(t => t.track_no > 5).map(t => t.title), ['RETROGRADE / DONE WITH ME', 'SAIL AWAY 2']);
    const vs = (await w.owner('getLibrary')).result.versions; assert.match(vs.find(v => v.track_id === out.added[0].track.track_id).audio, /^r2:kenya\/.*\.m4a$/);
  } finally { rmSync(d, { recursive: true }); }
}));
