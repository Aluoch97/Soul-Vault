// Soul Tribe only (Dec 22, 2026): Unreleased, Coming attractions, Soul's Picks and the Lore are left out of the PUBLIC site's answer
// unless the visitor is a signed-in Soul Tribe subscriber (emailed one-time link -> session). Runs the real functions/ code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { withWorld, fixtureLib, FUTURE } from './_helpers.mjs';

function lib() {
  const l = fixtureLib();
  l.releases.push({ release_id: 'rel_unrel', title: 'Vault Tape', year: '2023', type: 'Mixtape', cover_file_id: 'cover_rel_unrel_xx', hidden: false, unreleased: true, unlock_at: '' });
  l.tracks.push({ track_id: 'trk_u1', release_id: 'rel_unrel', track_no: 1, title: 'Secret One', hidden: false, lyrics: 'secret words', category: 'Main', unreleased: false });
  l.tracks.push({ track_id: 'trk_a3', release_id: 'rel_pub', track_no: 3, title: 'Leftover', hidden: false, lyrics: 'leftover words', category: 'Main', unreleased: true });
  l.versions.push({ version_id: 'ver_u1', track_id: 'trk_u1', label: 'Original', is_primary: true, hidden: false, audio: 'r2:songs/u1.mp3', url: '' });
  l.versions.push({ version_id: 'ver_a3', track_id: 'trk_a3', label: 'Original', is_primary: true, hidden: false, audio: 'r2:songs/a3.mp3', url: '' });
  l.playlists.push({ playlist_id: 'pl_pick', title: 'My Hardest Verses', tracks: ['trk_a1'], fans: true, pick: true });
  l.playlists.push({ playlist_id: 'pl_mix', title: 'Mixed', tracks: ['trk_a1', 'trk_a3', 'trk_u1'], fans: true });
  return l;
}
const world = fn => withWorld({ lib: lib() }, async (w) => { w.env.PUBLIC_TOKEN = 'PUB'; return fn(w); });
const join = (w, email, extra = {}) => w.call('joinSubmit', [{ firstName: 'Amani', email, emailConsent: true, ...extra }]);
const linkIn = m => (String(m.text || '').match(/\/\?tribe=([0-9a-f]{48})/) || [])[1];
async function signIn(w, email) {
  const before = w.mail.length;
  assert.equal((await w.call('tribeLink', [email])).ok, true);
  const code = linkIn(w.mail[before]); assert.ok(code, 'a link was emailed');
  const v = await w.call('tribeVerify', [code]); assert.equal(v.ok, true, v.error);
  return v.result.sid;
}

test('tribe: a stranger on the public site gets no Unreleased, no Coming attractions, no Soul\'s Picks and no Lore bio; only counts', () => world(async (w) => {
  const d = (await w.call('getShare', ['PUB'])).result;
  const ids = d.tracks.map(t => t.track_id), rels = d.releases.map(r => r.release_id);
  assert.ok(ids.includes('trk_a1') && ids.includes('trk_sg'), 'ordinary songs stay');
  assert.ok(!ids.includes('trk_a3') && !ids.includes('trk_u1'), 'no Unreleased song');
  assert.ok(!rels.includes('rel_unrel') && !rels.includes('rel_seal'), 'no Unreleased project, no sealed release');
  assert.ok(!d.versions.some(v => v.version_id === 'ver_u1' || v.version_id === 'ver_a3'), 'no Unreleased audio');
  assert.equal(d.artist_bio, '', 'no bio');
  assert.ok(!d.playlists.some(p => p.pick), "no Soul's Picks");
  assert.deepEqual(d.playlists.find(p => p.playlist_id === 'pl_mix').tracks, ['trk_a1'], 'Unreleased songs leave ordinary playlists too');
  assert.deepEqual(d.tribe, { member: false, counts: { unreleased_songs: 2, unreleased_projects: 2, picks: 1, coming: 1 } });
  const raw = JSON.stringify(d);
  for (const secret of ['Secret One', 'secret words', 'Leftover', 'Sealed Album', 'My Hardest Verses', 'The bio', 'songs/u1.mp3']) assert.ok(!raw.includes(secret), secret + ' is not in the answer');
  const home = (await w.call('getHome', ['PUB'])).result; assert.ok(home && !JSON.stringify(home).includes('Vault Tape'));
}));

test('tribe: other links are untouched (a personal fan link, a release link)', () => world(async (w) => {
  const fan = (await w.call('getShare', ['FAN'])).result;
  assert.ok(fan.tracks.some(t => t.track_id === 'trk_u1') && fan.releases.some(r => r.release_id === 'rel_seal') && fan.artist_bio === 'The bio');
  assert.equal(fan.tribe, undefined);
  assert.equal((await w.call('getShare', ['REL'])).result.tribe, undefined);
}));

test('tribe: sign-in link -> session -> everything; links work once; same answer for non-members', () => world(async (w) => {
  assert.equal((await join(w, 'amani@example.com')).ok, true);
  const n = w.mail.length;
  const out = await w.call('tribeLink', ['stranger@example.com']);
  assert.deepEqual(out.result, { sent: true, minutes: 30 }, 'same answer for someone not on the list');
  assert.equal(w.mail.length, n, 'and nothing is emailed to them');
  assert.equal((await w.call('tribeLink', ['nope'])).ok, false);
  const before = w.mail.length;
  assert.deepEqual((await w.call('tribeLink', ['Amani@Example.com'])).result, { sent: true, minutes: 30 });
  const m = w.mail[before]; assert.equal(m.to[0], 'amani@example.com'); assert.match(m.subject, /sign-in link/);
  const code = linkIn(m); assert.ok(code);
  assert.match(m.html, new RegExp('https://soulnicolas.com/\\?tribe=' + code));
  assert.ok(!(await w.db.prepare('SELECT 1 AS x FROM tribe_links WHERE h = ?').bind(code).first()), 'the link code itself is not stored');
  const v = (await w.call('tribeVerify', [code])).result; assert.match(v.sid, /^[0-9a-f]{48}$/); assert.equal(v.first, 'Amani');
  assert.equal((await w.call('tribeVerify', [code])).ok, false, 'a link works once');
  const d = (await w.call('getShare', ['PUB', v.sid])).result;
  assert.deepEqual(d.tribe, { member: true, first: 'Amani' });
  assert.ok(d.tracks.some(t => t.track_id === 'trk_u1') && d.releases.some(r => r.release_id === 'rel_seal') && d.artist_bio === 'The bio' && d.playlists.some(p => p.pick));
  assert.deepEqual((await w.call('tribeMe', [v.sid])).result, { member: true, first: 'Amani' });
  assert.equal((await w.owner('saveMilestones', [{ title: 'First show' }])).ok, true);
  assert.equal((await w.call('getMilestones', [v.sid])).result.length, 1, 'members read the milestones');
  assert.deepEqual((await w.call('getMilestones', ['f'.repeat(48)])).result, [], 'a made-up session gets none');
  assert.deepEqual((await w.call('getMilestones', ['', 'PUB'])).result, [], 'the public link alone gets none');
  assert.equal((await w.call('getMilestones', ['', 'FAN'])).result.length, 1, 'a personal fan link sees them');
  assert.equal((await w.call('getShare', ['PUB', 'f'.repeat(48)])).result.tribe.member, false);
  assert.equal((await w.call('tribeSignOut', [v.sid])).ok, true);
  assert.equal((await w.call('getShare', ['PUB', v.sid])).result.tribe.member, false, 'signed out');
}));

test('tribe: an expired link fails; unsubscribing or being removed closes the door at once', () => world(async (w) => {
  await join(w, 'amani@example.com');
  assert.equal((await w.call('tribeLink', ['amani@example.com'])).ok, true);
  await w.db.prepare('UPDATE tribe_links SET expires = ?').bind(Date.now() - 1).run();
  assert.match((await w.call('tribeVerify', [linkIn(w.mail.at(-1))])).error, /expired/);
  await w.db.prepare('DELETE FROM tribe_tries').run();
  const sid = await signIn(w, 'amani@example.com');
  await w.db.prepare("UPDATE fans SET news = 0 WHERE email = 'amani@example.com'").run();
  assert.equal((await w.call('getShare', ['PUB', sid])).result.tribe.member, false, 'unsubscribed');
  await w.db.prepare("UPDATE fans SET news = 1 WHERE email = 'amani@example.com'").run();
  assert.equal((await w.call('getShare', ['PUB', sid])).result.tribe.member, true);
  const id = (await w.db.prepare("SELECT id FROM fans WHERE email = 'amani@example.com'").first()).id;
  assert.equal((await w.owner('deleteFan', id)).ok, true);
  assert.equal((await w.call('getShare', ['PUB', sid])).result.tribe.member, false, 'removed from the list');
}));

test('tribe: limits on sign-in emails (per address quietly, per connection with a message)', () => world(async (w) => {
  await join(w, 'amani@example.com');
  for (let i = 0; i < 5; i++) assert.equal((await w.call('tribeLink', ['amani@example.com'], { ip: '198.51.100.' + i })).ok, true);
  assert.equal(w.mail.filter(m => m.to[0] === 'amani@example.com' && /sign-in/.test(m.subject)).length, 3, 'three an hour per address');
  for (let i = 0; i < 10; i++) await w.call('tribeLink', ['x' + i + '@example.com'], { ip: '203.0.113.50' });
  assert.match((await w.call('tribeLink', ['y@example.com'], { ip: '203.0.113.50' })).error, /Too many tries/);
}));

test('tribe: playlists poll gives strangers no picks and no Unreleased songs', () => world(async (w) => {
  for (const area of ['catalog', 'extras', 'activity', 'playlists', 'settings']) await w.owner('adoptDomain', area);
  const p = (await w.call('getPlaylists', ['', 'PUB'])).result;
  assert.ok(!p.playlists.some(x => x.pick));
  const mix = p.playlists.find(x => x.playlist_id === 'pl_mix'); assert.deepEqual(mix.tracks, ['trk_a1']);
  await join(w, 'amani@example.com'); const sid = await signIn(w, 'amani@example.com');
  const pm = (await w.call('getPlaylists', ['', 'PUB', sid])).result;
  assert.ok(pm.playlists.some(x => x.pick)); assert.equal(pm.playlists.find(x => x.playlist_id === 'pl_mix').tracks.length, 3);
}));

test('tribe: the public library is never asked of Apps Script (the spare does not know the rules)', () => withWorld({ lib: lib(), seed: false }, async (w) => {
  w.env.PUBLIC_TOKEN = 'PUB'; delete w.env.OWNER_KEY;   // no copy yet and no way to make one
  const r = await w.call('getShare', ['PUB']);
  assert.equal(r.ok, false);
  assert.ok(!w.log.some(x => x.body && x.body.fn === 'getShare'), 'Apps Script was not asked');
  assert.ok(!w.log.some(x => x.body && x.body.fn === 'getMilestones'));
  await w.call('getMilestones', []); assert.ok(!w.log.some(x => x.body && x.body.fn === 'getMilestones'));
}));

test('tribe: sealed counts follow the clock; the link points at the preview it was asked from', () => world(async (w) => {
  assert.equal(FUTURE.slice(0, 4), '2099');
  await join(w, 'amani@example.com');
  const request = new Request('https://tribe-gate.soul-vault.pages.dev/api', { method: 'POST', body: JSON.stringify({ fn: 'tribeLink', args: ['amani@example.com'] }), headers: { 'CF-Connecting-IP': '203.0.113.9' } });
  await (await w.t.onRequestPost(w.ctx(request))).json(); await w.settle();
  assert.match(w.mail.at(-1).text, /https:\/\/tribe-gate\.soul-vault\.pages\.dev\/\?tribe=/);
  const evil = new Request('https://evil.example/api', { method: 'POST', body: JSON.stringify({ fn: 'tribeLink', args: ['amani@example.com'] }), headers: { 'CF-Connecting-IP': '203.0.113.9' } });
  await (await w.t.onRequestPost(w.ctx(evil))).json(); await w.settle();
  assert.match(w.mail.at(-1).text, /https:\/\/soulnicolas\.com\/\?tribe=/);
}));

test('tribe split (Dec 22): a signed-in member\'s listen is marked member, anyone else\'s is not, the owner\'s is neither; Insights shows counts only', () => world(async (w) => {
  await w.owner('adoptDomain', 'activity'); await w.owner('getInsights', 30, false);
  assert.equal((await join(w, 'amani@example.com')).ok, true);
  const sid = await signIn(w, 'amani@example.com');
  const ev = (v, o = 'complete') => ({ v, o, s: 120, p: 100, ago: 5, d: 'phone' });
  assert.equal((await w.call('logListens', ['', 'PUB', 'dev-m', [ev('ver_u1'), ev('ver_a1'), ev('ver_a1')], sid])).result, 3);
  assert.equal((await w.call('logListens', ['', 'PUB', 'dev-x', [ev('ver_a1'), ev('ver_sg', 'skip')]])).result, 2);
  assert.equal((await w.call('logListens', ['', 'PUB', 'dev-y', [ev('ver_a1')], 'f'.repeat(48)])).result, 1, 'a made-up session counts as not a member');
  assert.equal((await w.owner('logListens', 'x', 'dev-o', [ev('ver_a1')], sid)).result, 1);
  const rows = (await w.db.prepare('SELECT device_id, member FROM listens ORDER BY id').all()).results;
  assert.deepEqual(rows.map(r => [r.device_id, r.member]), [['dev-m', 1], ['dev-m', 1], ['dev-m', 1], ['dev-x', 0], ['dev-x', 0], ['dev-y', 0], ['dev-o', null]]);
  assert.ok(!JSON.stringify(rows).includes('amani'), 'no email in the listening history');
  const d = (await w.owner('getInsights', 30, false)).result;
  assert.deepEqual([d.tribe.members.plays, d.tribe.members.listeners, d.tribe.others.plays, d.tribe.others.listeners], [3, 1, 2, 2]);
  assert.deepEqual(d.tribe.songs.map(s => [s.track_id, s.plays, s.listeners]), [['trk_a1', 2, 1], ['trk_u1', 1, 1]]);
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(d.tribe.since));
  assert.ok(!JSON.stringify(d).includes('amani'), 'Insights holds no email');
  await w.db.prepare('UPDATE listens SET member = NULL').run();
  assert.equal((await w.owner('getInsights', 30, false)).result.tribe, undefined, 'listens from before the split are left out of it');
}));

test('tribe split: an older listens table gets the member column once', () => withWorld(async (w) => {
  await w.db.prepare('CREATE TABLE listens (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, track_id TEXT, version_id TEXT, release_id TEXT, share_token TEXT, device_id TEXT, seconds INTEGER, pct INTEGER, outcome TEXT, device TEXT)').run();
  await w.db.prepare("INSERT INTO listens (at, track_id, version_id, release_id, share_token, device_id, seconds, pct, outcome, device) VALUES (1, 'trk_a1', 'ver_a1', 'rel_pub', 'PUB', 'd', 60, 100, 'complete', 'phone')").run();
  await w.owner('adoptDomain', 'activity'); await w.owner('getInsights', 30, false); await w.owner('getInsights', 30, false);
  const cols = (await w.db.prepare('PRAGMA table_info(listens)').all()).results.map(c => c.name);
  assert.equal(cols.filter(c => c === 'member').length, 1);
  assert.equal((await w.db.prepare('SELECT member FROM listens').first()).member, null);
}));
