// Soul Tribe fan list downloads (Dec 25, 2026, Nick: "Add that to every app with a subscriber list"): src/app/js/18-list-export.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../src/app/js/18-list-export.js', import.meta.url), 'utf8');
const ctx = vm.createContext({}); vm.runInContext(src + ';this.LX = LX;', ctx);
const { LX } = ctx;

test('CSV: UTF-8 mark, quoted cells, CRLF, formulas defused', () => {
  const out = LX.csvText(['email', 'name'], [['=x@y.com', 'José "J"'], ['+1', '@a']]);
  assert.ok(out.startsWith('\ufeff'));
  assert.deepEqual(out.slice(1).split('\r\n'), ['"email","name"', `"'=x@y.com","José ""J"""`, `"'+1","'@a"`, '']);
});

test('PDF: well formed, every fan in it, accents kept, several pages', () => {
  const rows = Array.from({ length: 100 }, (_, i) => [`Fan ${i}`, `fan${i}@example.com`, 'Nashville', i % 2 ? 'On' : 'Off', '2026-12-01']);
  rows[0][0] = 'Nicólas';
  const pdf = LX.listPdf({ title: 'Soul Tribe fan list', lines: ['100 fans'], cols: [{ head: 'Name', w: 110 }, { head: 'Email', w: 170 }, { head: 'Location', w: 90 }, { head: 'Newsletter', w: 60 }, { head: 'Signed up', w: 70 }], rows });
  assert.ok(pdf.startsWith('%PDF-1.4\n') && !/[^\x00-\x7f]/.test(pdf));
  const xref = Number(/startxref\n(\d+)\n/.exec(pdf)[1]); assert.equal(pdf.slice(xref, xref + 5), 'xref\n');
  const size = Number(/\/Size (\d+)/.exec(pdf)[1]);
  pdf.slice(xref).split('\n').slice(3, 2 + size).forEach((l, i) => assert.ok(pdf.startsWith(`${i + 1} 0 obj\n`, Number(l.slice(0, 10)))));
  for (const m of pdf.matchAll(/<< \/Length (\d+) >>\nstream\n/g)) { const at = m.index + m[0].length; assert.equal(pdf.slice(at + Number(m[1]), at + Number(m[1]) + 10), '\nendstream'); }
  for (let i = 0; i < 100; i += 9) assert.ok(pdf.includes(`(fan${i}@example.com)`));
  assert.ok(pdf.includes('(Nic\\363las)')); assert.ok(Number(/\/Count (\d+)/.exec(pdf)[1]) >= 2);
});

test('the fan list wires both buttons and nothing in the export fetches or stores', () => {
  const app = fs.readFileSync(new URL('../src/app/js/06-owner-tools-and-release-page.js', import.meta.url), 'utf8');
  assert.match(app, /id="fnPdf"/); assert.match(app, /wireFanDownloads\(picked/);
  assert.ok(!/\brun\(|fetch\(|localStorage|sessionStorage|indexedDB/.test(src));
});
