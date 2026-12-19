// "Start here": the projects Nick picks, in order, for someone new to his music. Each has a release id and an optional short note
// ("Where I'd begin", "The one fans ask about"). Stored as one list in the kv table; anyone can read it, only the owner changes it.
// The app only shows an entry whose release that visitor can already see, so a hidden or sealed release never shows up here.
const cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
export const MAX_START = 12;
export function cleanStart(list) {
  if (!Array.isArray(list)) throw new Error('Send the list of projects.');
  if (list.length > MAX_START) throw new Error('Start here can hold up to ' + MAX_START + ' projects.');
  const seen = new Set(), out = [];
  list.forEach(x => {
    x = x || {};
    const id = cut(x.release_id, 64); if (!/^[A-Za-z0-9_.-]{1,64}$/.test(id)) throw new Error('One of the projects is not valid. Pick it again.');
    if (seen.has(id)) return; seen.add(id);
    out.push({ release_id: id, note: cut(x.note, 140) });
  });
  return out;
}
const kv = db => db.prepare('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run();
export async function getStart(db) {
  await kv(db);
  const r = await db.prepare("SELECT v FROM kv WHERE k = 'starthere'").first();
  try { const l = r && JSON.parse(r.v); return Array.isArray(l) ? l : []; } catch (e) { return []; }
}
export async function saveStart(db, list) {
  const items = cleanStart(list);
  await kv(db);
  await db.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES ('starthere', ?)").bind(JSON.stringify(items)).run();
  return items;
}
