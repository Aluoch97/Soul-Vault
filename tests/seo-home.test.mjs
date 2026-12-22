// The homepage the server sends (dist/index.html): title, description, canonical, bio, "Listen and follow" links and JSON-LD must be in the
// raw HTML, not added later by JavaScript. Also: the other pages are not affected (one canonical each, no homepage JSON-LD).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

execFileSync('node', ['build.js'], { stdio: 'pipe' });
const home = fs.readFileSync('dist/index.html', 'utf8');
const tag = (h, re) => { const m = re.exec(h); return m ? m[1] : null; };
const TITLE = 'Nicólas Soul | Kenyan Heal Hop Artist';
const DESC = 'Nick Aluoch (Nicólas Soul) is a Kenyan heal hop artist making R&amp;B and hip-hop about healing, self-work and reinvention.';
const BIO = 'Nick Aluoch, known as Nicólas Soul, is a Kenyan heal hop artist blending R&amp;B and hip-hop. Born in Homa Bay, Kenya, and raised in Tennessee from age six, he has been writing and recording since 2012. He calls his sound heal hop: songs about healing, self-work and reinvention. He also founded NuRenaissance, a creative production company.';
const LINKS = [['Spotify', 'https://open.spotify.com/artist/0trticneQHmkSeVLyPSIuH'], ['Apple Music', 'https://music.apple.com/us/artist/nic%C3%B3las-soul/1224416995'],
  ['YouTube', 'https://www.youtube.com/channel/UCbmmYh6O9kaXltKu5pazb6g'], ['Bandcamp', 'https://nrnszn.bandcamp.com/music'], ['SoundCloud', 'https://soundcloud.com/nrnszn'],
  ['Instagram', 'https://www.instagram.com/soulnicolas'], ['TikTok', 'https://www.tiktok.com/@soulnicolas'], ['Threads', 'https://www.threads.com/@soulnicolas'],
  ['Facebook', 'https://www.facebook.com/soulnicolas'], ['Bandsintown', 'https://www.bandsintown.com/a/15507350-nicolas-soul']];

test('homepage head: title, og/twitter titles and descriptions, one canonical', () => {
  assert.equal(tag(home, /<title>([^<]*)<\/title>/), TITLE);
  assert.equal(tag(home, /<meta property="og:title" content="([^"]*)">/), TITLE);
  assert.equal(tag(home, /<meta name="twitter:title" content="([^"]*)">/), TITLE);
  assert.equal(tag(home, /<meta name="description" content="([^"]*)">/), DESC);
  assert.equal(tag(home, /<meta property="og:description" content="([^"]*)">/), DESC);
  assert.equal(tag(home, /<meta name="twitter:description" content="([^"]*)">/), DESC);
  assert.deepEqual(home.match(/<link rel="canonical"[^>]*>/g), ['<link rel="canonical" href="https://soulnicolas.com/">']);
});

test('homepage body the server sends: the bio under the heading, and the Listen and follow links (new tab, rel noopener me) in the shared footer', () => {
  assert.ok(home.includes('<h1>Nicólas Soul</h1><p>' + BIO + '</p>'), 'bio under the heading');
  const foot = /<footer class="sfoot" id="sfoot">([\s\S]*?)<\/footer>/.exec(home);
  assert.ok(foot, 'shared footer');
  const anchors = [...foot[1].matchAll(/<a class="soc lf-ic" href="([^"]*)" target="_blank" rel="noopener me" aria-label="([^"]*)" title="[^"]*"><svg[^>]*><path d="[^"]+"\/><\/svg><span class="sr-only">([^<]*)<\/span><\/a>/g)].map((m) => { assert.equal(m[2], m[3], 'name and hidden text agree'); return [m[3], m[1]]; });
  assert.deepEqual(anchors, LINKS);
  assert.match(foot[1], /Listen and follow/);
});

test('the homepage has ONE JSON-LD block: the requested MusicGroup fields exactly, plus the extras the shared block had (Nashville, the other profiles), no repeats', () => {
  assert.equal((home.match(/application\/ld\+json/g) || []).length, 1, 'one JSON-LD block');
  const m = /<script type="application\/ld\+json" id="home-jsonld">([\s\S]*?)<\/script>/.exec(home);
  assert.ok(m, 'home JSON-LD block');
  const ld = JSON.parse(m[1]);
  assert.deepEqual({ ...ld, sameAs: undefined, foundingLocation: undefined }, {
    '@context': 'https://schema.org', '@type': 'MusicGroup', '@id': 'https://soulnicolas.com/#artist', name: 'Nicólas Soul', alternateName: 'Nicolas Soul',
    url: 'https://soulnicolas.com/', image: 'https://soulnicolas.com/og-image.png',
    description: 'Nick Aluoch (Nicólas Soul) is a Kenyan heal hop artist making R&B and hip-hop about healing, self-work and reinvention.',
    genre: ['Heal hop', 'R&B', 'Hip-Hop'], sameAs: undefined, foundingLocation: undefined,
  });
  assert.deepEqual(ld.foundingLocation, { '@type': 'Place', name: 'Nashville, TN' });
  assert.deepEqual(ld.sameAs.slice(0, 5), ['https://www.youtube.com/@NicolasSoul', 'https://open.spotify.com/artist/0trticneQHmkSeVLyPSIuH', 'https://music.apple.com/us/artist/nic%C3%B3las-soul/1224416995', 'https://www.instagram.com/soulnicolas', 'https://www.bandsintown.com/a/15507350-nicolas-soul'], 'the requested five come first');
  assert.equal(new Set(ld.sameAs).size, ld.sameAs.length, 'no link twice');
  for (const u of ['https://nrnszn.bandcamp.com/music', 'https://www.tiktok.com/@soulnicolas', 'https://soundcloud.com/nrnszn']) assert.ok(ld.sameAs.includes(u), u + ' kept');
});

test('the other pages keep their own head: one canonical each, their own title, no homepage JSON-LD; the footer is on every page', () => {
  for (const [file, route, title] of [['vault', '/vault', 'Music | Nicólas Soul'], ['lore', '/lore', 'Lore | Nicólas Soul'], ['press', '/press', 'Press | Nicólas Soul']]) {
    const h = fs.readFileSync(`dist/${file}.html`, 'utf8');
    assert.deepEqual(h.match(/<link rel="canonical"[^>]*>/g), [`<link rel="canonical" href="https://soulnicolas.com${route}">`], file);
    assert.equal(tag(h, /<title>([^<]*)<\/title>/), title);
    assert.ok(!h.includes('home-jsonld'), file + ' has no homepage JSON-LD');
    assert.ok(h.includes('<footer class="sfoot" id="sfoot">'), file + ' has the shared footer');
  }
});

test('the sitemap is as before (homepage and tab addresses, no new entries)', () => {
  const sm = fs.readFileSync('dist/sitemap.xml', 'utf8');
  assert.ok(sm.includes('<loc>https://soulnicolas.com/</loc>') && sm.includes('<loc>https://soulnicolas.com/vault</loc>'));
});

test('the footer carries every icon Home shows, same address and same order (Dec 22, 2026)', () => {
  const js = fs.readFileSync('src/app/js/03-home-tour-press.js', 'utf8');
  const homeLinks = [...(/^  links: \[([\s\S]*?)^  \],/m.exec(js)[1]).matchAll(/\['([^']+)', '([^']+)'\]/g)].map((m) => [m[1], m[2]]);
  assert.ok(homeLinks.length >= 9, 'Home links found');
  assert.deepEqual(LINKS.slice(0, homeLinks.length), homeLinks);
});
