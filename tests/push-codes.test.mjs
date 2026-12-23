// Phone notifications keep only the address, the two keys and the time (privacy policy, Dec 23, 2026): the scrambled connection code used for
// the 10 sign-ups an hour limit is wiped once it is an hour old. Runs on Node's built-in SQLite (the same SQL engine D1 uses); no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import * as P from '../functions/_lib/push.js';

function fakeD1() {
  const db = new DatabaseSync(':memory:');
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { const r = db.prepare(sql).run(...args); return { success: true, meta: { changes: Number(r.changes) } }; },
    all: async () => ({ results: db.prepare(sql).all(...args).map(x => ({ ...x })) }),
    first: async () => { const r = db.prepare(sql).get(...args); return r ? { ...r } : null; },
    _run: () => db.prepare(sql).run(...args),
  });
  return { prepare: sql => stmt(sql), batch: async list => { list.forEach(s => s._run()); return []; } };
}
const env = { VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv' };
const phone = n => ({ endpoint: 'https://push.test/' + n + '-abcdefghijkl', p256dh: 'A'.repeat(87), auth: 'B'.repeat(22) });

test('the scrambled connection code is wiped once it is an hour old; the phone itself stays', async () => {
  const db = fakeD1();
  await P.pushSubscribe(db, env, phone('old'), '203.0.113.7');
  await P.pushSubscribe(db, env, phone('new'), '203.0.113.8');
  const codes = async () => (await db.prepare('SELECT endpoint, ip_hash FROM push_subs ORDER BY endpoint').all()).results.map(r => r.ip_hash);
  assert.ok((await codes()).every(Boolean));
  await db.prepare("UPDATE push_subs SET at = ? WHERE endpoint LIKE '%old-%'").bind(Date.now() - P.PUSH_CODE_MS - 1000).run();
  await P.pushStatus(db, env);
  const [n, o] = await codes(); assert.ok(n); assert.equal(o, null);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM push_subs').first()).n, 2);
});

test('the flood limit still works within the hour', async () => {
  const db = fakeD1();
  for (let i = 0; i < 10; i++) await P.pushSubscribe(db, env, phone('f' + i), '198.51.100.9');
  await assert.rejects(P.pushSubscribe(db, env, phone('f10'), '198.51.100.9'), /Too many/);
  await P.pushSubscribe(db, env, phone('f10'), '198.51.100.10');
});
