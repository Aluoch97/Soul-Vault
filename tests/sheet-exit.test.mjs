// Step 6 of the move off Apps Script (Dec 20, 2026): once every area is Cloudflare's own, the Sheet is not read any more.
// The owner's library is answered here (no Apps Script call), the 5-minute copy from the Sheet stops, and switching an area back
// starts it again. Against a real SQLite database and a fake Apps Script (tests/_helpers.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { withWorld, APPS_URL } from './_helpers.mjs';

const AREAS = ['playlists', 'extras', 'settings', 'catalog', 'activity'];
const libraryCalls = w => w.log.filter(x => x.url === APPS_URL && x.body && x.body.fn === 'getLibrary').length;
async function adoptAll(w) { for (const a of AREAS) assert.equal((await w.owner('adoptDomain', a)).ok, true, a); }

test('with every area on Cloudflare, the owner\'s library is answered here and Apps Script is never asked', () => withWorld(async (w) => {
  const before = (await w.owner('getLibrary')).result;                       // still through Apps Script: not every area is owned yet
  assert.equal(before.source, undefined);
  await adoptAll(w);
  w.log.length = 0;
  const lib = await w.owner('getLibrary');
  assert.equal(lib.ok, true); assert.equal(lib.result.source, 'edge');
  assert.equal(libraryCalls(w), 0); assert.deepEqual(w.appsCalls(), []);
  assert.deepEqual(lib.result.releases.map(r => r.release_id).sort(), before.releases.map(r => r.release_id).sort(), 'the same releases as before');
  assert.deepEqual(lib.result.tracks.map(t => t.track_id).sort(), before.tracks.map(t => t.track_id).sort());
  assert.deepEqual(lib.result.versions.map(v => v.version_id).sort(), before.versions.map(v => v.version_id).sort());
  assert.equal(lib.result.base, 'https://soulnicolas.com/', 'share links copied from the app point at the site, not at Apps Script');
  assert.deepEqual(lib.result.commentCounts, {});
  assert.match((await w.call('getLibrary', ['wrong-key'])).error, /owner key/);
  assert.equal(libraryCalls(w), 0);
}));

test('an edit made here shows in the owner\'s next library at once', () => withWorld(async (w) => {
  await adoptAll(w);
  const made = await w.owner('savePlaylist', { title: 'Late night', tracks: [], fans: false });
  assert.equal(made.ok, true);
  assert.ok((await w.owner('getLibrary')).result.playlists.some(p => p.title === 'Late night'));
}));

test('the 5-minute copy from the Sheet stops, edgeSync says so, and switching an area back starts it again', () => withWorld(async (w) => {
  await adoptAll(w);
  await w.db.prepare("UPDATE kv SET v = json_set(v, '$.synced_at', 1) WHERE k = 'meta'").run();   // the copy looks hours old
  w.log.length = 0;
  await w.call('getShare', ['PUB']); await w.owner('getLibrary');
  assert.equal(libraryCalls(w), 0, 'an old copy no longer triggers a refresh');
  const sync = await w.owner('edgeSync');
  assert.equal(sync.ok, true); assert.equal(sync.result.frozen, true); assert.equal(libraryCalls(w), 0);
  assert.match((await w.call('edgeStatus')).result.sheet, /not read/);
  assert.equal((await w.owner('releaseDomain', 'playlists')).ok, true);
  w.log.length = 0;
  await w.owner('edgeSync');
  assert.equal(libraryCalls(w), 1, 'with an area back on the Sheet, it is read again');
  assert.match((await w.call('edgeStatus')).result.sheet, /every 5 minutes/);
}));

test('fans still get the same share answer after the switch', () => withWorld(async (w) => {
  const before = (await w.call('getShare', ['PUB'])).result;
  await adoptAll(w);
  w.log.length = 0;
  const after = (await w.call('getShare', ['PUB'])).result;
  assert.deepEqual(after.releases.map(r => r.release_id), before.releases.map(r => r.release_id));
  assert.deepEqual(after.versions.map(v => v.version_id), before.versions.map(v => v.version_id));
  assert.equal(libraryCalls(w), 0);
}));
