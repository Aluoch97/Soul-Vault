// The owner key check (security pass, Dec 23, 2026): compared without stopping at the first wrong character, never true without a key set,
// and the upload door refuses anything but the exact key. No network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ownerKeyOk } from '../functions/_lib/auth.js';
import { onRequestPut } from '../functions/upload.js';

test('ownerKeyOk: only the exact key, and never when no key is set', () => {
  const k = 'a-long-owner-key-0123456789';
  assert.equal(ownerKeyOk(k, k), true);
  for (const bad of ['', k + ' ', k.slice(0, -1), k.toUpperCase(), null, undefined, 42]) assert.equal(ownerKeyOk(k, bad), false, String(bad));
  for (const none of ['', null, undefined]) { assert.equal(ownerKeyOk(none, ''), false); assert.equal(ownerKeyOk(none, none), false); }
});

test('uploads need the exact owner key', async () => {
  const puts = [];
  const env = { OWNER_KEY: 'a-long-owner-key-0123456789', MEDIA: { head: async () => null, put: async (k) => { puts.push(k); } } };
  const req = (key) => new Request('https://soulnicolas.com/upload?key=img/abcdef1/400', { method: 'PUT', body: 'x', headers: { 'content-type': 'image/jpeg', 'content-length': '1', ...(key === undefined ? {} : { 'x-owner-key': key }) } });
  for (const bad of [undefined, '', 'nope', env.OWNER_KEY + 'x']) assert.equal((await onRequestPut({ request: req(bad), env })).status, 401);
  assert.equal(puts.length, 0);
  assert.equal((await onRequestPut({ request: req(env.OWNER_KEY), env })).status, 200);
  assert.deepEqual(puts, ['img/abcdef1/400']);
});
