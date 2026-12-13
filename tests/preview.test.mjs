// Link previews for releases (functions/_lib/preview.js): only open releases get their own share tags, text is escaped, anything odd falls back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePath, previewFor, rewriteHead, previewResponse, attr } from '../functions/_lib/preview.js';

const PAGE = '<!doctype html><html><head><title>Nicólas Soul</title>\n<meta name="description" content="general">\n<meta property="og:title" content="general">\n<meta property="og:description" content="general">\n<meta property="og:url" content="https://soulnicolas.com/">\n<meta property="og:image" content="https://soulnicolas.com/og-image.png">\n<meta property="og:image:type" content="image/png">\n<meta name="twitter:title" content="general">\n<meta name="twitter:image" content="https://soulnicolas.com/og-image.png">\n</head><body>app</body></html>';
const LIB = {
  releases: [
    { release_id: 'rel_2023_sin_city', title: 'SIN <CITY>', type: 'Album', year: 2023, tagline: 'A "dark" one', cover_file_id: 'COVER123abc', locked: false },
    { release_id: 'rel_2027_sealed', title: 'Sealed', locked: true, cover_file_id: 'SEALED12345' },
    { release_id: 'rel_2026_secret', title: 'Secret', unreleased: true },
  ],
  tracks: [{ track_id: 'trk_9', release_id: 'rel_2023_sin_city', title: 'Song "9"' }, { track_id: 'trk_u', release_id: 'rel_2023_sin_city', title: 'Hidden', unreleased: true }],
};
const SITE = 'https://soulnicolas.com';

test('paths: vault and link addresses parse; anything else does not', () => {
  assert.deepEqual(parsePath('/vault/2023-sin-city'), { kind: 'vault', slug: '2023-sin-city', track: '' });
  assert.deepEqual(parsePath('/link/2023-sin-city/TRK_9'), { kind: 'link', slug: '2023-sin-city', track: 'trk_9' });
  for (const bad of ['/vault', '/vault/', '/vault/a/b/c', '/vault/<x>', '/vault/%00', '/other/x']) assert.equal(parsePath(bad), null, bad);
});

test('visible releases (unreleased ones too) get their own tags; sealed, hidden and unknown keep the general ones', () => {
  const o = previewFor(parsePath('/vault/2023-sin-city'), LIB, SITE);
  assert.equal(o.title, 'SIN <CITY> | Nicólas Soul'); assert.equal(o.cover, 'https://media.soulnicolas.com/img/COVER123abc/1200'); assert.equal(o.url, SITE + '/vault/2023-sin-city');
  assert.equal(previewFor(parsePath('/vault/2027-sealed'), LIB, SITE), null);
  const u = previewFor(parsePath('/vault/2026-secret'), LIB, SITE);   // Unreleased but visible: its own title and address (not mistaken for the home page), no songs named, no year
  assert.equal(u.title, 'Secret | Nicólas Soul'); assert.equal(u.url, SITE + '/vault/2026-secret'); assert.deepEqual(u.songs, []); assert.equal(u.year, ''); assert.match(u.description, /unreleased project/);
  assert.equal(previewFor(parsePath('/link/2026-secret/trk_x'), LIB, SITE).title, 'Secret | Nicólas Soul', 'a song of an unreleased release is never named');
  assert.equal(previewFor(parsePath('/vault/2026-hid'), { releases: [{ release_id: 'rel_2026_hid', title: 'Hid', hidden: true, unreleased: true }], tracks: [] }, SITE), null, 'a hidden release keeps the general tags');
  assert.equal(previewFor(parsePath('/vault/nope'), LIB, SITE), null);
  assert.equal(previewFor(parsePath('/vault/2023-sin-city'), null, SITE), null);
  const s = previewFor(parsePath('/link/2023-sin-city/trk_9'), LIB, SITE);
  assert.ok(s.title.startsWith('Song "9" | SIN')); assert.equal(s.url, SITE + '/link/2023-sin-city/trk_9');
  assert.equal(previewFor(parsePath('/link/2023-sin-city/trk_u'), LIB, SITE).title, 'SIN <CITY> | Nicólas Soul', 'an unreleased song is not named');
});

test('the tags are replaced and escaped; without a cover the general picture stays', () => {
  const o = previewFor(parsePath('/vault/2023-sin-city'), LIB, SITE);
  const withImg = rewriteHead(PAGE, o, o.cover), noImg = rewriteHead(PAGE, o, '');
  assert.ok(withImg.includes('<title>SIN &lt;CITY&gt; | Nicólas Soul</title>') && !withImg.includes('<CITY>'));
  assert.ok(withImg.includes('content="A &quot;dark&quot; one"'));
  assert.ok(withImg.includes('og:image" content="https://media.soulnicolas.com/img/COVER123abc/1200"') && withImg.includes('twitter:image" content="https://media'));
  assert.ok(noImg.includes('og:image" content="https://soulnicolas.com/og-image.png"'));
  assert.equal(attr('a"<&'), 'a&quot;&lt;&amp;');
});

test('a release page names its songs, has one canonical address and structured data, and never names a hidden or unreleased song', () => {
  const lib = { releases: [{ release_id: 'rel_2025_x', title: 'X', type: 'EP', year: 2025 }], tracks: [
    { track_id: 't1', release_id: 'rel_2025_x', title: 'One </script>' }, { track_id: 't2', release_id: 'rel_2025_x', title: 'Secret', unreleased: true }, { track_id: 't3', release_id: 'rel_2025_x', title: 'Gone', hidden: true }] };
  const page = PAGE.replace('app</body>', '<main id="main"><div style="x"><h1>Nicólas Soul</h1><p>general</p><nav></nav></div></main></body>').replace('</head>', '<script type="application/ld+json" id="home-jsonld">{"@type":"MusicGroup"}</script>\n</head>');
  const o = previewFor(parsePath('/link/2025-x/t1'), lib, SITE), h = rewriteHead(page, o, '');
  assert.ok(!h.includes('home-jsonld'), "the homepage's own artist data is not left on a release page");
  assert.ok(h.includes(`<link rel="canonical" href="${SITE}/vault/2025-x">`));
  assert.ok(h.includes('<ol><li>One &lt;/script&gt;</li></ol>') && !h.includes('Secret') && !h.includes('Gone'));
  const ld = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(h)[1]);
  assert.equal(ld['@type'], 'MusicAlbum'); assert.deepEqual(ld.track.map(t => t.name), ['One </script>']);
  assert.ok(previewFor(parsePath('/vault/2025-x'), lib, SITE).description.startsWith('X (EP · 2025) from Nicólas Soul.'));
});

test('the handler serves the rewritten page for an open release, the plain page otherwise, and never fails', async () => {
  const cache = new Map(); globalThis.caches = { default: { match: async k => cache.get(k.url), put: async (k, v) => { cache.set(k.url, v); } } };
  const real = globalThis.fetch;
  globalThis.fetch = async (u, init) => {
    const s = String(u);
    if (s.endsWith('/api')) return new Response(JSON.stringify({ ok: true, result: LIB }));
    if (s.startsWith('https://media.soulnicolas.com/')) return new Response('', { status: 200 });
    return real(u, init);
  };
  const env = { ASSETS: { fetch: async () => new Response(PAGE, { headers: { 'content-type': 'text/html' } }) } };
  const run = async path => { const pending = []; const r = await previewResponse({ request: new Request('https://soulnicolas.com' + path), env, waitUntil: p => pending.push(p) }, { publicToken: 'PUB', siteUrl: SITE }); await Promise.all(pending); return r.text(); };
  try {
    assert.ok((await run('/vault/2023-sin-city')).includes('SIN &lt;CITY&gt;'));
    assert.ok((await run('/vault/2023-sin-city')).includes('SIN &lt;CITY&gt;'), 'second time comes from the kept copy');
    assert.equal(await run('/vault/2027-sealed'), PAGE);
    assert.equal(await run('/vault'), PAGE);
    globalThis.fetch = async () => { throw new Error('down'); };
    assert.equal(await run('/vault/other-one'), PAGE, 'if the library cannot be read, the page is served as it is');
  } finally { globalThis.fetch = real; }
});
