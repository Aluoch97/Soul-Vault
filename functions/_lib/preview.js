// Link previews for a release (Nov 29, 2026): when someone shares soulnicolas.com/vault/<release> or /link/<release>[/<song>], chat apps and
// search engines read the page's share tags BEFORE any script runs, so they used to see the site's general picture. The functions in
// functions/vault and functions/link serve the same app page with these tags swapped for the release's own cover, title and tagline.
// Only releases a stranger can already see (the public link's answer: not hidden, not sealed, not Unreleased) get their own tags; anything else
// keeps the general ones. All text is escaped. The app itself is unchanged.
const MEDIA = 'https://media.soulnicolas.com/img/';
const slug = id => String(id || '').replace(/^rel_/, '').replace(/_/g, '-');
export const attr = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const one = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

/** '/vault/2023-sin-city' -> { kind: 'vault', slug: '2023-sin-city', track: '' }; '/link/2023-sin-city/trk_1' -> { kind: 'link', ..., track: 'trk_1' }. */
export function parsePath(pathname) {
  const m = /^\/(vault|link)\/([A-Za-z0-9-]{1,120})(?:\/([^/]{1,120}))?\/?$/.exec(String(pathname || ''));
  if (!m) return null;
  let track = ''; try { track = m[3] ? decodeURIComponent(m[3]) : ''; } catch { track = ''; }
  return { kind: m[1], slug: m[2].toLowerCase(), track: m[1] === 'link' ? track.toLowerCase() : '' };
}
const isUnrel = r => !!r && (r.unreleased === true || String(r.unreleased) === 'true' || r.type === 'Unreleased');
// A stranger can see a release that is not sealed and not hidden. An Unreleased one still gets its OWN title, address and picture (so search engines do not take it for a copy of
// the home page), but its songs are never named and it carries no release year.
const isShown = r => r && !r.locked && !r.hidden;

/** The tags for one request, or null (then the page keeps the general tags). `lib` is the public getShare answer. */
export function previewFor(p, lib, site) {
  if (!p || !lib) return null;
  const r = (lib.releases || []).find(x => slug(x.release_id) === p.slug);
  if (!isShown(r)) return null;
  const unrel = isUnrel(r);
  const t = p.track && (lib.tracks || []).find(x => x.release_id === r.release_id && String(x.track_id).toLowerCase() === p.track);
  const song = !unrel && t && !(t.unreleased === true || String(t.unreleased) === 'true') ? t : null;
  const title = song ? `${one(song.title, 90)} | ${one(r.title, 60)}` : one(r.title, 120);
  const kind = [one(r.type, 20), unrel ? '' : r.year].filter(Boolean).join(' · ');
  // Only songs a stranger can see are named.
  const songs = unrel ? [] : (lib.tracks || []).filter(x => x.release_id === r.release_id && !x.hidden && !(x.unreleased === true || String(x.unreleased) === 'true')).map(x => one(x.title, 90)).filter(Boolean);
  const about = unrel ? `${one(r.title, 80)}${kind ? ` (${kind})` : ''}, an unreleased project from Nicólas Soul. Hear it on Soul Vault.` : `${one(r.title, 80)}${kind ? ` (${kind})` : ''} from Nicólas Soul.${songs.length ? ` Songs include ${songs.slice(0, 3).join(', ')}.` : ''} Listen on Soul Vault.`;
  const description = one(song ? `${song.title}, a song from ${r.title}. ${kind}. Listen on Soul Vault.` : (r.tagline || about), 200);
  return { title: `${title} | Nicólas Soul`, description, name: one(r.title, 120), heading: title, songs: songs.slice(0, 100), year: unrel ? "" : r.year, site, url: `${site}${p.kind === 'link' ? '/link/' : '/vault/'}${p.slug}${p.kind === 'link' && song ? '/' + encodeURIComponent(String(song.track_id).toLowerCase()) : ''}`,
    cover: /^[A-Za-z0-9_-]{6,80}$/.test(String(r.cover_file_id || '')) ? MEDIA + r.cover_file_id + '/1200' : '', alt: `${one(r.title, 100)} cover` };
}

const swap = (html, re, tag) => (re.test(html) ? html.replace(re, () => tag) : html.replace('</head>', () => tag + '\n</head>'));
/** Replaces the page's share tags with the preview's. `image` is the cover address if it really exists, else '' (the general picture stays). */
export function rewriteHead(html, o, image) {
  let h = String(html);
  h = h.replace(/<title>[^<]*<\/title>/, () => `<title>${attr(o.title)}</title>`);
  h = swap(h, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${attr(o.description)}">`);
  h = swap(h, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${attr(o.title)}">`);
  h = swap(h, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${attr(o.description)}">`);
  h = swap(h, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${attr(o.url)}">`);
  h = swap(h, /<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${attr(o.title)}">`);
  h = swap(h, /<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${attr(o.description)}">`);
  // One canonical address per release: the smart link (/link/...) points at the release page.
  const canonical = o.url.replace('/link/', '/vault/').replace(/(\/vault\/[^/]+)\/.*$/, '$1');
  h = swap(h, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${attr(canonical)}">`);
  // The plain-text block crawlers read before the app starts: this release's heading and songs instead of the home heading.
  h = h.replace(/(<main id="main"><div [^>]*>)<h1>[^<]*<\/h1><p>[^<]*<\/p>/, (m, open) => `${open}<h1>${attr(o.heading)}</h1><p>${attr(o.description)}</p>${o.songs.length ? `<ol>${o.songs.map(s => `<li>${attr(s)}</li>`).join('')}</ol>` : ''}`);
  h = h.replace(/<script type="application\/ld\+json" id="home-jsonld">[\s\S]*?<\/script>\n?/, '');   // the homepage's own artist data belongs to the homepage only
  const album = { '@context': 'https://schema.org', '@type': 'MusicAlbum', name: o.name, url: canonical, byArtist: { '@type': 'MusicGroup', '@id': `${o.site}/#artist`, name: 'Nicólas Soul' },
    ...(/^\d{4}$/.test(String(o.year)) ? { datePublished: String(o.year) } : {}), ...(image ? { image } : {}), track: o.songs.map(s => ({ '@type': 'MusicRecording', name: s })) };
  h = h.replace('</head>', () => `<script type="application/ld+json">${JSON.stringify(album).replace(/</g, '\\u003c')}</script>\n</head>`);
  if (image) {
    h = swap(h, /<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${attr(image)}">`);
    h = swap(h, /<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${attr(image)}">`);
    h = swap(h, /<meta property="og:image:type" content="[^"]*">/, `<meta property="og:image:type" content="image/jpeg">`);
    h = swap(h, /<meta property="og:image:width" content="[^"]*">/, `<meta property="og:image:width" content="1200">`);
    h = swap(h, /<meta property="og:image:height" content="[^"]*">/, `<meta property="og:image:height" content="1200">`);
    h = swap(h, /<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${attr(o.alt)}">`);
  }
  return h;
}

/** The shared handler for functions/vault and functions/link. Never fails the page: any problem serves the app page as it is. */
export async function previewResponse(ctx, cfg) {
  const { request, env } = ctx, url = new URL(request.url);
  // /vault itself has its own built page (build.js); everything else starts from the app page.
  const plain = () => env.ASSETS.fetch(new Request(new URL(/^\/vault\/?$/.test(url.pathname) ? '/vault' : '/', url), request));
  try {
    const p = parsePath(url.pathname);
    if (!p || request.method !== 'GET') return plain();
    const cache = caches.default, key = new Request(url.origin + url.pathname, { method: 'GET' });
    const hit = await cache.match(key); if (hit) return hit;
    const [page, shared] = await Promise.all([plain(), fetch(new URL('/api', url), { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ fn: 'getShare', args: [cfg.publicToken] }), signal: AbortSignal.timeout(6000) }).then(r => r.json()).catch(() => null)]);
    const o = previewFor(p, shared && shared.result, cfg.siteUrl);
    if (!o || !page.ok) return page;
    let image = '';
    if (o.cover) { try { const h = await fetch(o.cover, { method: 'HEAD', signal: AbortSignal.timeout(2500) }); if (h.ok) image = o.cover; } catch { /* the general picture stays */ } }
    const headers = new Headers(page.headers); headers.set('cache-control', 'public, max-age=0, must-revalidate'); headers.delete('content-length');
    const out = new Response(rewriteHead(await page.text(), o, image), { status: 200, headers });
    const kept = new Response(out.clone().body, { status: 200, headers: new Headers({ 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }) });
    if (ctx.waitUntil) ctx.waitUntil(cache.put(key, kept));
    return out;
  } catch (e) { return plain(); }
}
