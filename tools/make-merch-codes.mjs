// Makes new codes for the NFC tags on merch (soulkey): node tools/make-merch-codes.mjs <how many> <csv file OUTSIDE this repo>
// Adds the SHA-256 hash of each code to merch-codes.json (commit that) and writes the plain codes + tag addresses to the CSV
// (keep it private, never commit it: anyone with a code can claim that tag). Tag numbers carry on from the last one.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash, randomInt } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const count = Number(process.argv[2]), out = process.argv[3];
if (!(count > 0 && count <= 1000) || !out) { console.error('Use: node tools/make-merch-codes.mjs <1-1000> <csv path outside the repo>'); process.exit(1); }
if (resolve(out).startsWith(ROOT + '/')) { console.error('Write the CSV outside the repo: it holds the secret codes.'); process.exit(1); }
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
const file = resolve(ROOT, 'merch-codes.json');
const data = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { codes: [] };
const seen = new Set(data.codes.map(c => c.h));
let next = data.codes.reduce((m, c) => Math.max(m, c.n), 0) + 1;
const rows = ['tag,code,address'];
for (let i = 0; i < count; i++) {
  let code, h;
  do { code = Array.from({ length: 16 }, () => ALPHA[randomInt(ALPHA.length)]).join(''); h = createHash('sha256').update('soulkey|' + code).digest('hex'); } while (seen.has(h));
  seen.add(h); data.codes.push({ n: next, h });
  rows.push(`${next},${code},https://soulnicolas.com/soulkey?t=${code}`); next++;
}
writeFileSync(file, JSON.stringify(data, null, 0).replace(/\},\{/g, '},\n{') + '\n');
writeFileSync(out, rows.join('\n') + '\n', { flag: 'wx' });
console.log(`made ${count} codes (tags ${next - count}-${next - 1}); hashes in merch-codes.json, codes in ${out}`);
