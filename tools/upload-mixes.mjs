#!/usr/bin/env node
// Replace the songs of a release with new streaming files, matching each file to the song with the same name.
//
//   node tools/upload-mixes.mjs --release "love letter to kenya" --dir ~/Documents/LLTK-streaming-copies          (looks only, changes nothing)
//   node tools/upload-mixes.mjs --release "love letter to kenya" --dir ~/Documents/LLTK-streaming-copies --go     (uploads and swaps)
//
// Options: --base https://soulnicolas.com   --key-file ~/.soulvault-key   --only 3,5 (file numbers)   --go
//          --map 4=4,9=7   pair file number = song number yourself (for a file whose name differs from its song)
//          --rename 4=THE CALL   give song number 4 a new title after its file is replaced (repeat with commas is NOT supported: use | between items)
//          --add 7,8,10   ADD these files (by file number) as NEW songs at the end of the release; the title comes from the file name unless --title 8=Name is given
//          --password   the file holds your owner PASSWORD instead of the long owner key; the tool signs in with it (ownerLogin) to get the key for this run only
//
// The owner key is read from a private file (default ~/.soulvault-key, must be readable by you only: chmod 600). It is never printed, never taken from the command line, and never written anywhere else.
// What it does for each matched song: studioReplaceAudio (preflight) -> studioPlanUpload -> PUT /upload -> studioReplaceAudio. That is exactly what Studio's "replace audio" does, so the song keeps its name, order, share links and plays.
// It only REPLACES the song that plays first. A file with no matching song is listed and left alone (it never creates songs unless you say --add). Earlier files are never deleted. A link-only song (YouTube / SoundCloud) is skipped.
// Files must already be streaming copies (.m4a .mp3 .aac .ogg, under 90 MB): make them from your masters first (for example: afconvert -f m4af -d aac -b 256000 in.wav out.m4a).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join, basename, extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const AUDIO_EXT = ['m4a', 'mp3', 'aac', 'ogg'];
const MIME = { m4a: 'audio/mp4', aac: 'audio/mp4', mp3: 'audio/mpeg', ogg: 'audio/ogg' };

/** "03 HOLD ME TIGHTER (mix v6 bus).m4a" and "Hold Me Tighter" both become "holdmetighter" */
export function normName(s, { stripVersion = true } = {}) {
  let t = String(s || '').replace(/\.[A-Za-z0-9]{2,4}$/, '').replace(/^\s*\d{1,3}\s*[-._)]?\s+/, '');
  if (stripVersion) t = t.replace(/\((?:[^)]*\b(?:mix|master|bus|sidechain|vocals?|warm|v\d+)\b[^)]*)\)/gi, ' ').replace(/\b(?:mix|master)\s*v\d+\b.*$/i, ' ');
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}
const noParens = s => normName(String(s || '').replace(/\([^)]*\)/g, ' '), { stripVersion: false });

/** Which song does each file belong to? Returns { matched: [{ file, track, version }], unmatched: [file], untouched: [track], skipped: [{ file, track, why }] } */
export function matchFiles(files, tracks, versions, map = {}) {
  const idx = fn => { const m = new Map(); for (const t of tracks) { const k = fn(t.title); if (k) { if (!m.has(k)) m.set(k, []); m.get(k).push(t); } } return m; };
  const exact = idx(x => normName(x, { stripVersion: false })), loose = idx(noParens);   // a full-name match always wins over a "name without the brackets" match
  const matched = [], unmatched = [], skipped = [], used = new Set();
  for (const f of files) {
    const forced = map[f.no] != null ? tracks.filter(t => Number(t.track_no) === Number(map[f.no]) && !used.has(t.track_id)) : null;
    if (forced && !forced.length) { unmatched.push({ file: f, why: 'song number ' + map[f.no] + ' does not exist' }); continue; }
    const tries = [[exact, normName(f.name)], [exact, normName(f.name, { stripVersion: false })], [loose, noParens(f.name)], [loose, normName(f.name)]];
    let hits = forced || []; if (!forced) for (const [m, k] of tries) { hits = k ? (m.get(k) || []).filter(t => !used.has(t.track_id)) : []; if (hits.length) break; }
    if (hits.length !== 1) { unmatched.push({ file: f, why: hits.length ? 'more than one song has that name' : 'no song with that name' }); continue; }
    const track = hits[0], vs = versions.filter(v => v.track_id === track.track_id);
    const v = vs.find(x => x.is_primary) || vs[0];
    if (!v) { skipped.push({ file: f, track, why: 'the song has no version yet' }); continue; }
    if (/^(YOUTUBE|SOUNDCLOUD)$/i.test(v.format || '')) { skipped.push({ file: f, track, why: 'it is a YouTube/SoundCloud link song (add the file in Studio instead)' }); continue; }
    used.add(track.track_id); matched.push({ file: f, track, version: v });
  }
  return { matched, unmatched, skipped, untouched: tracks.filter(t => !used.has(t.track_id)) };
}

/** Finds the release by (part of) its title and returns its songs and versions from the owner's library. */
export function pickRelease(lib, wanted) {
  const w = normName(wanted, { stripVersion: false }), rels = (lib.releases || []).filter(r => normName(r.title, { stripVersion: false }).includes(w));
  if (!rels.length) throw new Error('No release has "' + wanted + '" in its title.');
  if (rels.length > 1) throw new Error('More than one release matches "' + wanted + '": ' + rels.map(r => r.title).join(', ') + '. Be more exact.');
  const rel = rels[0], tracks = (lib.tracks || []).filter(t => t.release_id === rel.release_id).sort((a, b) => (Number(a.track_no) || 0) - (Number(b.track_no) || 0));
  const ids = new Set(tracks.map(t => t.track_id));
  return { rel, tracks, versions: (lib.versions || []).filter(v => ids.has(v.track_id)) };
}

export function readAudioFolder(dir, read = f => ({ size: statSync(f).size })) {
  return readdirSync(dir).filter(n => !n.startsWith('.') && AUDIO_EXT.includes(extname(n).slice(1).toLowerCase())).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map(n => ({ name: n, path: join(dir, n), ext: extname(n).slice(1).toLowerCase(), ...read(join(dir, n)) }));
}

/** Seconds of audio, from ffprobe or macOS afinfo; null when neither can tell (the song then has no length shown). */
export function audioSeconds(path) {
  try { const o = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path], { encoding: 'utf8' }).trim(); const n = Math.round(parseFloat(o)); if (n > 0) return n; } catch (e) { /* try the next one */ }
  try { const o = execFileSync('afinfo', [path], { encoding: 'utf8' }), m = o.match(/estimated duration:\s*([\d.]+)/i); if (m) return Math.round(parseFloat(m[1])); } catch (e) { /* no luck */ }
  return null;
}

/**
 * The work itself. io = { call(fn, ...args) -> result (throws on an error answer), put(key, bytes, type) -> void (throws), seconds(path) }.
 * Without go: true it only reports the plan.
 */
export function songTitle(name) { return String(name).replace(/\.[A-Za-z0-9]{2,4}$/, '').replace(/^\s*\d{1,3}\s*[-._)]?\s+/, '').replace(/\((?:[^)]*\b(?:mix|master|bus|sidechain|vocals?|warm|v\d+)\b[^)]*)\)/gi, ' ').replace(/\b(?:mix|master)\s*v\d+\b.*$/i, ' ').replace(/\s*_\s*/g, ' / ').replace(/\s+/g, ' ').trim(); }

export async function replaceSongs({ io, release, files, go = false, only = null, map = {}, rename = {}, add = [], titles = {}, log = console.log }) {
  const lib = await io.call('getLibrary');
  const { rel, tracks, versions } = pickRelease(lib, release);
  const picked = only ? files.filter((f, i) => only.includes(i + 1)) : files;
  const addFiles = picked.filter(f => add.includes(f.no)), plan = matchFiles(picked.filter(f => !add.includes(f.no)), tracks, versions, map);
  log('Release: ' + rel.title + (rel.unlock_at ? '  (sealed until ' + String(rel.unlock_at).slice(0, 10) + ')' : '') + (rel.hidden ? '  (hidden)' : ''));
  for (const m of plan.matched) log('  ✓ ' + pad(m.file.name, 44) + ' → track ' + m.track.track_no + ' "' + m.track.title + '" (' + (m.version.label || 'Original') + ', now ' + (m.version.format || '?') + ')');
  for (const m of plan.skipped) log('  – ' + pad(m.file.name, 44) + ' skipped: ' + m.why);
  for (const m of plan.unmatched) log('  ✗ ' + pad(m.file.name, 44) + ' left alone: ' + m.why);
  for (const f of addFiles) log('  + ' + pad(f.name, 44) + ' → NEW song "' + (titles[f.no] || songTitle(f.name)) + '"');
  for (const [n, t] of Object.entries(rename)) { if (!tracks.some(x => Number(x.track_no) === Number(n))) throw new Error('--rename: there is no song number ' + n + '.'); log('  ✎ song ' + n + ' will be renamed to "' + t + '"'); }
  if (plan.untouched.length) log('Songs with no new file (not touched): ' + plan.untouched.map(t => t.track_no + ' ' + t.title).join(' | '));
  if (!go) { log(plan.matched.length + ' song(s) would be replaced, ' + addFiles.length + ' added, ' + Object.keys(rename).length + ' renamed. Nothing was changed. Add --go to do it.'); return { ...plan, done: [] }; }
  const done = [];
  for (const m of plan.matched) {
    const bytes = readFileSync(m.file.path);
    if (bytes.length > 90 * 1048576) throw new Error(m.file.name + ' is over 90 MB. Make a smaller copy.');
    await io.call('studioReplaceAudio', { versionId: m.version.version_id, preflight: true });
    const p = await io.call('studioPlanUpload', { relId: rel.release_id, trackId: m.track.track_id, label: m.version.label, ext: m.file.ext });
    await io.put(p.key, bytes, MIME[m.file.ext]);
    const seconds = io.seconds ? io.seconds(m.file.path) : null;
    const v = await io.call('studioReplaceAudio', { versionId: m.version.version_id, key: p.key, seconds: seconds || undefined });
    done.push({ track: m.track.title, key: p.key, url: v.url, duration: v.duration });
    log('  ✔ ' + m.track.track_no + ' "' + m.track.title + '" now plays ' + p.key + (v.duration ? ' (' + v.duration + ')' : ''));
  }
  for (const [n, t] of Object.entries(rename)) {
    const tr = tracks.find(x => Number(x.track_no) === Number(n));
    await io.call('studioSaveTrack', tr.track_id, { fields: { title: t } }); log('  ✎ song ' + n + ' is now called "' + t + '"');
  }
  const added = [];
  for (const f of addFiles) {   // in file order, so the new songs follow each other at the end of the release
    const bytes = readFileSync(f.path), title = titles[f.no] || songTitle(f.name);
    if (bytes.length > 90 * 1048576) throw new Error(f.name + ' is over 90 MB. Make a smaller copy.');
    const p = await io.call('studioPlanUpload', { relId: rel.release_id, title, label: 'Original', ext: f.ext });
    await io.put(p.key, bytes, MIME[f.ext]);
    const r = await io.call('studioAddSong', { relId: rel.release_id, title, label: 'Original', seconds: (io.seconds && io.seconds(f.path)) || undefined, key: p.key });
    added.push({ title, key: p.key, track: r.track }); log('  ✔ added "' + title + '" as song ' + (r.track && r.track.track_no));
  }
  log(done.length + ' song(s) replaced, ' + added.length + ' added.');
  return { ...plan, done, added };
}
const pad = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s.padEnd(n));

// ───────────────────────────────── the command line ─────────────────────────────────
function arg(name, def) { const i = process.argv.indexOf('--' + name); return i < 0 ? def : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); }
export function readKey(file) {
  const p = file.replace(/^~(?=\/|$)/, homedir()); let st;
  try { st = statSync(p); } catch (e) { throw new Error('No key file at ' + p + '. Make one with:  umask 077; read -s -p "Owner key: " K; echo; printf %s "$K" > ' + file + '; unset K'); }
  if (st.mode & 0o077) throw new Error(p + ' can be read by other accounts. Run:  chmod 600 ' + file);
  const k = readFileSync(p, 'utf8').trim(); if (!k) throw new Error(p + ' is empty.');
  return k;
}
async function main() {
  const release = arg('release'), dir = arg('dir'), base = String(arg('base', 'https://soulnicolas.com')).replace(/\/$/, ''), go = process.argv.includes('--go');
  if (!release || release === true || !dir || dir === true) { console.error('Usage: node tools/upload-mixes.mjs --release "<title>" --dir <folder of .m4a/.mp3 files> [--go] [--only 1,2] [--base url] [--key-file path]'); process.exit(2); }
  let key = readKey(String(arg('key-file', '~/.soulvault-key')));
  if (process.argv.includes('--password')) {
    const pw = key, r = await fetch(base + '/api', { method: 'POST', body: JSON.stringify({ fn: 'ownerLogin', args: [pw] }) }), j = await r.json().catch(() => null);
    if (!j || !j.ok || !j.result || !j.result.key) throw new Error(String((j && j.error) || 'Sign-in failed.').split(pw).join('«password»'));
    key = j.result.key;
  }
  const only = arg('only') && arg('only') !== true ? String(arg('only')).split(',').map(Number).filter(Boolean) : null;
  const scrub = s => String(s).split(key).join('«key»');   // (the password, when used, is scrubbed at sign-in above)
  const files = readAudioFolder(resolve(String(dir).replace(/^~(?=\/|$)/, homedir())));
  if (!files.length) throw new Error('No .m4a / .mp3 / .aac / .ogg files in ' + dir + '. Make streaming copies of your masters first.');
  files.forEach((f, i) => { f.no = i + 1; });
  console.log('Files (number: name)\n' + files.map(f => '  ' + f.no + ': ' + f.name + '  ' + (f.size / 1048576).toFixed(1) + ' MB').join('\n'));
  const io = {
    async call(fn, ...args) {
      const r = await fetch(base + '/api', { method: 'POST', body: JSON.stringify({ fn, args: [key, ...args] }) }), j = await r.json().catch(() => null);
      if (!j || !j.ok) throw new Error(scrub((j && j.error) || 'The site did not answer (' + r.status + ').'));
      return j.result;
    },
    async put(k, bytes, type) {
      const r = await fetch(base + '/upload?key=' + encodeURIComponent(k), { method: 'PUT', body: bytes, headers: { 'content-type': type, 'x-owner-key': key } }), j = await r.json().catch(() => ({}));
      if (r.status !== 200 || !j.ok) throw new Error(scrub(j.error || 'The upload failed (' + r.status + ').'));
    },
    seconds: audioSeconds,
  };
  const map = {}; if (arg('map') && arg('map') !== true) for (const kv of String(arg('map')).split(',')) { const [a, b] = kv.split('=').map(Number); if (a && b) map[a] = b; }
  const pairs = name => { const o = {}; const v = arg(name); if (v && v !== true) for (const kv of String(v).split('|')) { const i = kv.indexOf('='); if (i > 0) o[Number(kv.slice(0, i))] = kv.slice(i + 1).trim(); } return o; };
  const add = arg('add') && arg('add') !== true ? String(arg('add')).split(',').map(Number).filter(Boolean) : [];
  await replaceSongs({ io, release: String(release), files, go, only, map, rename: pairs('rename'), add, titles: pairs('title') });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error('Stopped: ' + e.message); process.exit(1); });
