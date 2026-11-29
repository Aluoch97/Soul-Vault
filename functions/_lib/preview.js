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
const isOpen = r => r && !r.locked && !(r.unreleased === true || String(r.unreleased) === 'true' || r.type === 'Unreleased') && !r.hidden;

/** The tags for one request, or null (then the page keeps the general tags). `lib` is the public getShare answer. */
export function previewFor(p, lib, site) {
  if (!p || !lib) return null;
  const r = (lib.releases || []).find(x => slug(x.release_id) === p.slug);
  if (!isOpen(r)) return null;
  const t = p.track && (lib.tracks || []).find(x => x.release_id === r.release_id && String(x.track_id).toLowerCase() === p.track);
  const song = t && !(t.unreleased === true || String(t.unreleased) === 'true') ? t : null;
  const title = song ? `${one(song.title, 90)} | ${one(r.title, 60)}` : one(r.title, 120);
  const kind = [one(r.type, 20), r.year].filter(Boolean).join(' · ');
  const description = one(song ? `A song from ${r.title}. ${kind}. Listen on Soul Vault.` : (r.tagline || (kind ? `${kind}. Listen on Soul Vault.` : 'Listen on Soul Vault.')), 200);
  return { title: `${title} | Nicólas Soul`, description, url: `${site}${p.kind === 'link' ? '/link/' : '/vault/'}${p.slug}${p.kind === 'link' && song ? '/' + encodeURIComponent(String(song.track_id).toLowerCase()) : ''}`,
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
  const plain = () => env.ASSETS.fetch(new Request(new URL('/', url), request));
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
