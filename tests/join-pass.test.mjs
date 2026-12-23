// The Soul Tribe pass on the sign-up form (Dec 23, 2026): it lists only what members really get, keeps the consent and privacy words,
// is skipped on the merch page, and talks only to this same site.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const join = readFileSync(new URL('../public/join.html', import.meta.url), 'utf8');
const gate = readFileSync(new URL('../src/app/js/18-tribe-gate.js', import.meta.url), 'utf8');
const home = readFileSync(new URL('../src/app/js/03-home-tour-press.js', import.meta.url), 'utf8');

test('the pass lists exactly the six things members get, in this order', () => {
  const names = [...join.matchAll(/<li class="perk"[^>]*>.*?<b>([^<]+)<\/b>/g)].map((m) => m[1]);
  assert.deepEqual(names, ['Unreleased vault', 'Early listens', 'Coming attractions', "Soul's Picks", 'The Lore', 'Inside the Tribe']);
  assert.doesNotMatch(join.slice(join.indexOf('id="perksIntro"'), join.indexOf('id="progress"')), /discount|presale|% off|gift|merch/i, 'no perks that do not exist');
});

test('consent and privacy words are unchanged', () => {
  assert.match(join, /Yes, keep me updated!\s*<span class="fine">You can unsubscribe from any email, any time\.<\/span>/);
  assert.match(join, /By joining, you agree to the <a href="https:\/\/www\.soulnicolas\.com\/privacy-policy"/);
  assert.match(join, /const consentOk = emailConsentInput\.checked;/);
});

test('the merch page keeps going straight to the form; ?intro=0 does too', () => {
  assert.match(join, /const SHOW_INTRO = SRC_TAG !== 'merch' && PARAMS\.get\('intro'\) !== '0';/);
});

test('numbers come only from this same site, and only numbers go back', () => {
  assert.match(join, /e\.origin !== location\.origin \|\| e\.source !== window\.parent/);
  assert.match(join, /postMessage\(\{ type: 'sv-tribe-ask' \}, location\.origin\)/);
  assert.match(gate, /e\.origin !== location\.origin \|\| !e\.data \|\| e\.data\.type !== 'sv-tribe-ask'/);
  assert.match(gate, /Math\.max\(0, Math\.min\(9999, Number\(c\[k\]\) \|\| 0\)\)/);
  assert.doesNotMatch(join, /innerHTML = e\.data/, 'nothing from a message is put on the page as it came');
});

test('the sign-in link goes out only on its own page or when the Home card asks; the locked cards and merch page send their own', () => {
  assert.match(join, /const SEND_KEY = \(function \(\) \{ try \{ return window\.top === window\.self; \} catch \(e\) \{ return false; \} \}\)\(\) \|\| PARAMS\.get\('link'\) === '1';/);
  assert.match(home, /\?embed=1\$\{BOOT\.api \? '&amp;link=1' : ''\}/);
  assert.match(gate, /src="\/join\?embed=1&amp;src=gate"/);
  assert.doesNotMatch(gate, /src=gate&amp;link=1/);
});
