// node build.js  ->  dist/  (index.html + app.js + lame.js + static files). Deploy dist/ to Cloudflare Pages.
const fs = require('fs'), path = require('path');
const cfg = JSON.parse(fs.readFileSync('site.config.json', 'utf8'));
for (const k of ['homeTitle', 'homeDescription', 'homeBio']) if (!cfg[k]) throw new Error('site.config.json: ' + k + ' is missing');
if (!Array.isArray(cfg.follow) || cfg.follow.length < 1 || cfg.follow.some(l => !Array.isArray(l) || !/^https:\/\//.test(l[1]))) throw new Error('site.config.json: follow must be a list of [label, https address]');
const raw = require('./build_app.js').assembleApp();   // the app is kept in parts under src/app (see build_app.js)
const open = '<script id="sv-app">', a = raw.indexOf(open), b = raw.indexOf('</script>', a);
if (a < 0 || b < 0) throw new Error('src/app/index.html is missing its <script id="sv-app"> block');
// The short version people see ("1.1") is the newest "## x.y" heading in CHANGELOG.md; the long build-hash stays in the app's script address (cache + update bar).
const clText = fs.existsSync('CHANGELOG.md') ? fs.readFileSync('CHANGELOG.md', 'utf8') : '';
const release = (clText.match(/^## (\d+\.\d+)\b/m) || [, ''])[1];
const build = (fs.readFileSync('apps-script/Vault.gs', 'utf8').match(/SV_BUILD = '(\d+)'/) || [, '0'])[1];
let code = raw.slice(a + open.length, b);
// On the website the MP3 encoder is a plain file next to the app instead of an Apps Script route.
const lameOld = ": '';\n  return lameP";
if (!code.includes(lameOld)) throw new Error('loadLame() changed; update the patch in build.js');
code = code.replace(lameOld, ": '/lame.js';\n  return lameP");
// Boot: owner opens /?k=<owner key>; a fan link is /?s=<share token>; everyone else gets the public token.
let homeBaked = {};
try { homeBaked = JSON.parse(fs.readFileSync('home.json', 'utf8')); } catch (e) { console.log('no home.json: Home covers will load from the backend'); }
const boot = `<script>(function(){if(/^www\\./.test(location.hostname)){location.replace(location.href.replace('//www.','//'));return}var q=new URLSearchParams(location.search),c=x=>String(x||'').replace(/[^A-Za-z0-9]/g,'').slice(0,64),ls=function(k,v){try{if(v===undefined)return localStorage.getItem(k)||'';localStorage.setItem(k,v)}catch(e){return ''}};
var k=c(q.get('k'))||c(ls('sv_owner_key')),s=c(q.get('s'));if(q.get('k')){ls('sv_owner_key',k);history.replaceState(null,'',location.pathname)}
var pub=!k&&!s;if(pub)s=${JSON.stringify(cfg.publicToken.replace(/[^A-Za-z0-9]/g, ''))};
window.SV_BOOT={token:s,key:s?'':k,api:${JSON.stringify(cfg.edge ? '/api' : cfg.api)},gas:${JSON.stringify(cfg.api)},pub:pub,home:${JSON.stringify(homeBaked).replace(/</g, '\\u003c')},site:${JSON.stringify(String(cfg.siteUrl || 'https://' + cfg.domain).replace(/\/$/, ''))},name:${JSON.stringify(cfg.siteName)},title:${JSON.stringify(cfg.homeTitle)},bio:${JSON.stringify(cfg.homeBio)}};})();</script>`;
let page = raw.slice(0, a).replace('window.SV_BOOT = __SV_BOOT__;', '') + `<script src="/app.js?v=${build}-APPHASH" onerror="svAppFailed()"></script>` + raw.slice(b + 9);
page = page.replace(/<script>window\.SV_BOOT = __SV_BOOT__;<\/script>/, '');
// boot must run before app.js: put it right before the app script tag
page = page.replace('<script src="/app.js', boot + '<script src="/app.js').replace('<title>Soul Vault</title>', `<title>${cfg.siteName}</title>`);
// Apps Script injected the viewport tag itself (Vault.gs addMetaTag); on the website it must be in the page,
// or phones render the desktop layout at 980px and the whole phone UI (tab bar, mini player) never appears.
if (!page.includes('<meta charset="utf-8">')) throw new Error('index.html: <meta charset> not found, cannot add viewport tag');
// Browser icon and the picture shown when the link is shared (texts, social posts). siteUrl must be the address people share:
// app.soulnicolas.com until the main domain moves, then https://soulnicolas.com (site.config.json).
const siteUrl = String(cfg.siteUrl || 'https://' + cfg.domain).replace(/\/$/, '');
const attr = s => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const iconLinks = '<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">\n'
  + '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png">\n<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">\n'
  + '<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/manifest.webmanifest">';
const shareTags = '<meta name="description" content="' + attr(cfg.description) + '">\n<meta property="og:type" content="website">\n'
  + '<meta property="og:site_name" content="' + attr(cfg.siteName) + '">\n<meta property="og:title" content="' + attr(cfg.shareTitle || cfg.siteName) + '">\n'
  + '<meta property="og:description" content="' + attr(cfg.description) + '">\n<meta property="og:url" content="' + siteUrl + '/">\n'
  + '<meta property="og:image" content="' + siteUrl + '/og-image.png">\n<meta property="og:image:type" content="image/png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'
  + '<meta property="og:image:alt" content="' + attr(cfg.siteName) + ' logo">\n<meta name="twitter:card" content="summary_large_image">\n'
  + '<meta name="twitter:title" content="' + attr(cfg.shareTitle || cfg.siteName) + '">\n<meta name="twitter:description" content="' + attr(cfg.description) + '">\n'
  + '<meta name="twitter:image" content="' + siteUrl + '/og-image.png">';
// Open the connection to Google early: the library comes from there, and the handshake is otherwise paid after the app code loads.
const preload = homeBaked.single && /^\/home-covers\/[A-Za-z0-9_.-]+$/.test(homeBaked.single.src) ? '<link rel="preload" as="image" href="' + homeBaked.single.src + '" fetchpriority="high">\n' : '';
const preconnect = preload + '<link rel="preconnect" href="https://script.google.com" crossorigin>\n<link rel="preconnect" href="https://script.googleusercontent.com" crossorigin>';
page = page.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="theme-color" content="#151318">\n' + preconnect + '\n' + iconLinks + '\n' + shareTags);
// Crawlable text: the app draws everything in the browser, so give crawlers that don't run it a plain-text version. The app replaces it as soon as it starts.
const releases = JSON.parse(fs.readFileSync('releases.json', 'utf8'));   // refresh with: node tools/updatereleases.js
if (!Array.isArray(releases) || !releases.length) throw new Error('releases.json is empty; run node tools/updatereleases.js');
const pages = [['Music: every release and song', '/vault'], ['Tour: upcoming shows', '/tour'], ['Road to 100 Shows', '/tour/road-to-100'], ['Press', '/press'], ['Media: videos and photos', '/media/videos'], ['Music videos', '/media/videos/music-videos'], ['Photos', '/media/photos'], ['Lore: bio and story', '/lore'], ['Join the Soul Tribe', '/join'], ['Privacy policy', '/privacy-policy']];
const seo = '<div style="position:absolute;left:-9999px;top:auto;width:1px;height:1px;overflow:hidden"><h1>' + attr(cfg.siteName) + '</h1><p>' + attr(cfg.description) + '</p><nav><ul>'
  + pages.map(p => '<li><a href="' + p[1] + '">' + attr(p[0]) + '</a></li>').join('') + releases.map(r => '<li><a href="/vault/' + r[1] + '">' + attr(r[0]) + '</a></li>').join('') + '</ul></nav></div>';
if (!page.includes('<main id="main"></main>')) throw new Error('index.html: empty <main id="main"> not found, cannot add crawlable text');
// The shared footer ("Listen and follow"): real links in the page the server sends, on every page. The app keeps it (it sits outside <main>).
// Icons, not words (Dec 14, 2026): the brand drawings are the ones the Home page uses (BRAND in js/03-home-tour-press.js, read here so there is ONE copy); Bandsintown has no
// brand drawing there, so it gets a plain ticket. Each link keeps its name as hidden text (real anchor text for search engines and screen readers).
const brandIcons = JSON.parse((fs.readFileSync('src/app/js/03-home-tour-press.js', 'utf8').match(/^const BRAND = (\{.*?\});/m) || [, 'null'])[1]);
if (!brandIcons) throw new Error('build.js: BRAND icons not found in js/03-home-tour-press.js');
brandIcons.Bandsintown = 'M5 5h14a2 2 0 0 1 2 2v2.2a2.8 2.8 0 0 0 0 5.6V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.2a2.8 2.8 0 0 0 0-5.6V7a2 2 0 0 1 2-2zM9 8.5v7h1.5v-7zM13 8.5v7h1.5v-7z';
// Home's icons and the footer stay the same (Dec 22, 2026, his ask): every link on Home (SITE.links in js/03-home-tour-press.js) must be in follow, same address.
const homeLinks = [...((fs.readFileSync('src/app/js/03-home-tour-press.js', 'utf8').match(/^  links: \[([\s\S]*?)^  \],/m) || [, ''])[1]).matchAll(/\['([^']+)', '([^']+)'\]/g)].map(m => [m[1], m[2]]);
if (!homeLinks.length) throw new Error('build.js: Home links (SITE.links) not found in js/03-home-tour-press.js');
for (const [name, url] of homeLinks) if (!cfg.follow.some(l => l[0] === name && l[1] === url)) throw new Error('site.config.json follow: missing Home icon "' + name + '" (' + url + '); the footer must match Home');
const followItems = cfg.follow.map(l => {
  if (!brandIcons[l[0]]) throw new Error('build.js: no icon for "' + l[0] + '" (site.config.json follow)');
  return '<li><a class="soc lf-ic" href="' + attr(l[1]) + '" target="_blank" rel="noopener me" aria-label="' + attr(l[0]) + '" title="' + attr(l[0]) + '"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="' + brandIcons[l[0]] + '"/></svg><span class="sr-only">' + attr(l[0]) + '</span></a></li>';
}).join('');
const sharedFooter = '<footer class="sfoot" id="sfoot"><nav aria-label="Listen and follow, footer"><span class="lf-label">Listen and follow</span><ul class="lf-list">' + followItems + '</ul></nav></footer>';
page = page.replace('<main id="main"></main>', '<main id="main">' + seo + '</main>\n' + sharedFooter);
// Structured data (schema.org): who the artist is, for search engines. City only, never a street address.
const sameAs = ['https://open.spotify.com/artist/0trticneQHmkSeVLyPSIuH', 'https://music.apple.com/us/artist/nic%C3%B3las-soul/1224416995', 'https://www.youtube.com/channel/UCbmmYh6O9kaXltKu5pazb6g',
  'https://nrnszn.bandcamp.com/music', 'https://soundcloud.com/nrnszn', 'https://www.instagram.com/soulnicolas', 'https://www.tiktok.com/@soulnicolas', 'https://www.threads.com/@soulnicolas', 'https://www.facebook.com/soulnicolas'];
const artist = { '@context': 'https://schema.org', '@type': 'MusicGroup', '@id': siteUrl + '/#artist', name: cfg.siteName, alternateName: 'Nicolas Soul', url: siteUrl + '/', image: siteUrl + '/og-image.png',
  description: cfg.description, genre: ['Hip-Hop', 'R&B'], foundingLocation: { '@type': 'Place', name: 'Nashville, TN' }, sameAs };
if (!page.includes('</head>')) throw new Error('index.html: </head> not found, cannot add structured data');
const artistTag = '<script type="application/ld+json">' + JSON.stringify(artist).replace(/</g, '\\u003c') + '</script>\n';
page = page.replace('</head>', () => artistTag + '</head>');
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist', { recursive: true });
// Shrink the app code (esbuild is a dev dependency; Cloudflare installs it before building). If it is missing, ship the readable code instead.
let minified = false;
try { code = require('esbuild').transformSync(code, { minify: true, target: 'safari15', legalComments: 'none' }).code; minified = true; }
catch (e) { console.log('minify skipped (' + String(e.message || e).split('\n')[0].slice(0, 80) + ')'); }
// The address of app.js carries a fingerprint of its content, so every new version is fetched at once instead of waiting for the browser's saved copy to expire.
code = code.replace(/__SV_RELEASE__/g, release);
const appHash =require('crypto').createHash('sha1').update(code).digest('hex').slice(0, 8);
page = page.replace('APPHASH', appHash);
// The homepage (dist/index.html) is the shared page plus its own title, description, canonical address, bio and structured data.
// The tab pages below start from `page`, not from this, so they never get the homepage's canonical or JSON-LD.
const swapOnce = (h, re, tag, what) => { if (!re.test(h)) throw new Error('homepage: ' + what + ' not found'); return h.replace(re, () => tag); };
let home = page;
home = swapOnce(home, /<title>[^<]*<\/title>/, '<title>' + attr(cfg.homeTitle) + '</title>', 'title');
home = swapOnce(home, /<meta name="description" content="[^"]*">/, '<meta name="description" content="' + attr(cfg.homeDescription) + '">\n<link rel="canonical" href="' + siteUrl + '/">', 'description');
home = swapOnce(home, /<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + attr(cfg.homeTitle) + '">', 'og:title');
home = swapOnce(home, /<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + attr(cfg.homeDescription) + '">', 'og:description');
home = swapOnce(home, /<meta name="twitter:title" content="[^"]*">/, '<meta name="twitter:title" content="' + attr(cfg.homeTitle) + '">', 'twitter:title');
home = swapOnce(home, /<meta name="twitter:description" content="[^"]*">/, '<meta name="twitter:description" content="' + attr(cfg.homeDescription) + '">', 'twitter:description');
if (!home.includes('<h1>' + attr(cfg.siteName) + '</h1><p>' + attr(cfg.description) + '</p>')) throw new Error('homepage: crawlable heading not found');
home = home.replace('<h1>' + attr(cfg.siteName) + '</h1><p>' + attr(cfg.description) + '</p>', () => '<h1>' + attr(cfg.siteName) + '</h1><p>' + attr(cfg.homeBio) + '</p>');
const homeLd = { '@context': 'https://schema.org', '@type': 'MusicGroup', '@id': siteUrl + '/#artist', name: cfg.siteName, alternateName: 'Nicolas Soul', url: siteUrl + '/', image: siteUrl + '/og-image.png',
  description: cfg.homeDescription, genre: ['Heal hop', 'R&B', 'Hip-Hop'], sameAs: (cfg.homeSameAs || cfg.follow.map(l => l[1])) };   // homeSameAs: the five profiles Nick asked to lead the homepage block (kept when the footer grew, Dec 22)
// ONE artist block on the homepage: Nick's block, plus what the shared block had that his does not (foundingLocation, the other profiles). His fields win.
const mergedLd = Object.assign({}, homeLd, { foundingLocation: artist.foundingLocation, sameAs: [...new Set([...homeLd.sameAs, ...artist.sameAs])] });
if (!home.includes(artistTag)) throw new Error('homepage: the shared artist block was not found');
home = home.replace(artistTag, () => '').replace('</head>', () => '<script type="application/ld+json" id="home-jsonld">' + JSON.stringify(mergedLd, null, 2).replace(/</g, '\\u003c') + '</script>\n</head>');
fs.writeFileSync('dist/index.html', home); fs.writeFileSync('dist/app.js', code);
// The service worker (saved copy of the app for fast opening and offline). Its file changes with every app version, so a new deploy replaces the old saved copy.
fs.writeFileSync('dist/sw.js', fs.readFileSync('src/sw.template.js', 'utf8').replace(/__VERSION__/g, build + '-' + appHash).replace(/__APP__/g, '/app.js?v=' + build + '-' + appHash));
const lame = fs.readFileSync('apps-script/Lame.html', 'utf8').replace(/^\s*<script[^>]*>/, '').replace(/<\/script>\s*$/, '');
fs.writeFileSync('dist/lame.js', lame);
fs.cpSync('public', 'dist', { recursive: true });   // includes public/fonts/
// What's new page, made from CHANGELOG.md ("## x.y · date" starts a release, "- " lines are its notes). All text is escaped.
{
  const e = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const inl = (t) => e(t).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
  const rels = [];
  for (const raw of clText.split('\n')) {
    const l = raw.trimEnd();
    if (l.startsWith('## ')) rels.push({ t: l.slice(3), intro: [], items: [] });
    else if (!rels.length) continue;
    else if (l.startsWith('- ')) rels[rels.length - 1].items.push(l.slice(2));
    else if (l.trim()) rels[rels.length - 1].intro.push(l.trim());
  }
  const body = rels.map((r, i) => '<section><h2>' + e(r.t) + (i === 0 ? ' <span class="now">current</span>' : '') + '</h2>' + r.intro.map((p) => '<p>' + inl(p) + '</p>').join('') + '<ul>' + r.items.map((x) => '<li>' + inl(x) + '</li>').join('') + '</ul></section>').join('\n');
  // Every change ever made, by day (HISTORY.md, written by tools/make-history.py from the project log)
  let hist = '';
  if (fs.existsSync('HISTORY.md')) {
    let open = false;
    for (const raw of fs.readFileSync('HISTORY.md', 'utf8').split('\n')) {
      const l = raw.trimEnd();
      if (l.startsWith('### ')) { hist += (open ? '</ul>' : '') + '<h3>' + e(l.slice(4)) + '</h3><ul>'; open = true; }
      else if (l.startsWith('- ') && open) hist += '<li>' + inl(l.slice(2)) + '</li>';
    }
    if (open) hist += '</ul>';
    if (hist) hist = '<section><h2>Every change, by day</h2><p>The full list of every update ever made to Soul Vault, newest first.</p>' + hist + '</section>';
  }
  const css = '<style>:root{--bg:#0d0d0d;--ink:#f5f4f0;--dim:#a9a6a1;--line:#2a2a2a;--red:#e8392e;--green:#2fbf5b}*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--ink)}body{font:16px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased}.wrap{max-width:720px;margin:0 auto;padding:28px 20px calc(60px + env(safe-area-inset-bottom))}a{color:var(--green)}.back{display:inline-flex;align-items:center;min-height:44px;margin-bottom:10px;font-size:15px;text-decoration:none}h1{font-size:clamp(30px,6vw,40px);line-height:1.1;margin:0 0 6px}h3{font-size:15px;margin:22px 0 2px;color:var(--dim)}h2{font-size:20px;margin:30px 0 8px;padding-top:18px;border-top:1px solid var(--line)}p,li{color:#e6e3de}ul{padding-left:22px}li{margin:6px 0}.trim{height:6px;margin:0 -20px 22px;background:linear-gradient(90deg,#000 0 32%,#fff 32% 34%,var(--red) 34% 66%,#fff 66% 68%,var(--green) 68%)}.now{font-size:12px;font-weight:600;padding:2px 8px;border-radius:99px;background:var(--green);color:#000;vertical-align:middle}code{color:#cfcac2}</style>';
  fs.writeFileSync('dist/whats-new.html', '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#151318"><meta name="robots" content="noindex"><title>What\'s new | Soul Vault</title>' + css + '</head><body><div class="wrap"><div class="trim" aria-hidden="true"></div><a class="back" href="/">&larr; Back to Soul Vault</a><h1>What\'s new</h1>' + body + hist + '</div></body></html>\n');
}
// One real page per tab address, each with its own title, description, canonical address and plain-text heading, so search engines
// and link previews can tell them apart. Each is the same app; unknown addresses still get index.html (no canonical there on purpose).
const bio = 'Nicólas Soul is a heal hop artist from Nashville, TN, making hip-hop and R&B rooted in healing, self-work, and reinvention. He is the founder of NuRenaissance. '
  + 'He was born in Homa Bay, Kenya and raised in Tennessee from age six, and has been writing and recording since 2012.';
const tabPages = [
  ['/vault', 'Music', 'Every release and song by Nicólas Soul, Nashville heal hop artist: albums, EPs, mixtapes and singles on Soul Vault.', 'Music by Nicólas Soul', ''],
  ['/tour', 'Tour', 'Nicólas Soul live: the next show and the Road to 100 Shows journey, based in Nashville, TN.', 'Nicólas Soul tour', ''],
  ['/tour/road-to-100', 'Road to 100 Shows', 'Follow Nicólas Soul as he plays 100 live shows: venues, cities, stories and clips from #ROADTO100SHOWS.', 'Road to 100 Shows', ''],
  ['/press', 'Press', 'Press, interviews, reviews, bio and photos for Nicólas Soul, heal hop artist from Nashville, TN.', 'Nicólas Soul press', bio],
  ['/media/videos', 'Videos', 'Freestyles, music videos and interviews from Nicólas Soul.', 'Nicólas Soul videos', ''],
  ['/media/videos/music-videos', 'Music Videos', 'Official music videos from Nicólas Soul.', 'Nicólas Soul music videos', ''],
  ['/media/photos', 'Photos', 'Press photos and photos from the releases of Nicólas Soul.', 'Nicólas Soul photos', ''],
  ['/lore', 'Lore', 'The bio and story of Nicólas Soul: born in Homa Bay, Kenya, raised in Tennessee, making music since 2012.', 'The story of Nicólas Soul', bio],
];
const seoH1 = '<h1>' + attr(cfg.siteName) + '</h1><p>' + attr(cfg.description) + '</p>';
for (const [route, name, desc, heading, text] of tabPages) {
  const title = attr(name + ' | ' + cfg.siteName), url = siteUrl + route;
  const swaps = [
    [/<title>[^<]*<\/title>/, '<title>' + title + '</title>'],
    [/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + attr(desc) + '">\n<link rel="canonical" href="' + url + '">'],
    [/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + title + '">'],
    [/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + attr(desc) + '">'],
    [/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + url + '">'],
    [/<meta name="twitter:title" content="[^"]*">/, '<meta name="twitter:title" content="' + title + '">'],
    [/<meta name="twitter:description" content="[^"]*">/, '<meta name="twitter:description" content="' + attr(desc) + '">'],
  ];
  let h = page;
  for (const [re, tag] of swaps) { if (!re.test(h)) throw new Error('tab page ' + route + ': tag not found ' + re); h = h.replace(re, () => tag); }
  if (!h.includes(seoH1)) throw new Error('tab page ' + route + ': crawlable heading not found');
  h = h.replace(seoH1, () => '<h1>' + attr(heading) + '</h1><p>' + attr(desc) + '</p>' + (text ? '<p>' + attr(text) + '</p>' : ''));
  fs.mkdirSync(path.dirname('dist' + route + '.html'), { recursive: true });
  fs.writeFileSync('dist' + route + '.html', h);
}
// The other pages (join, shows, privacy policy, tracker) get the browser icon too.
for (const f of fs.readdirSync('dist')) {
  if (!f.endsWith('.html') || f === 'index.html') continue;
  let h = fs.readFileSync('dist/' + f, 'utf8');
  if (!/rel=["']icon["']/.test(h) && h.includes('</head>')) fs.writeFileSync('dist/' + f, h.replace('</head>', iconLinks + '\n</head>'));
}
// Content-Security-Policy: which outside sites the pages may load from. The pages use inline scripts/styles, so 'unsafe-inline' is needed.
// If you add a new outside service (video host, embed, API), add its address here or the browser will block it.
// frame-ancestors (Nov 23, 2026): only this site and the NuRenaissance site (which shows Soul Vault full screen at /vault) may put a page inside a frame,
// so another website cannot show Soul Vault under its own page to trick taps (clickjacking). Add an address here if you ever embed Soul Vault on another site.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://static.cloudflareinsights.com https://widgetv3.bandsintown.com https://*.bandsintown.com",
  "style-src 'self' 'unsafe-inline' https://*.bandsintown.com",
  "font-src 'self' data: https://*.bandsintown.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: data: https:",
  "connect-src 'self' https://media.soulnicolas.com https://www.nrnszn.com https://script.google.com https://cloudflareinsights.com https://script.googleusercontent.com https://docs.google.com https://*.googleusercontent.com https://www.googleapis.com https://*.bandsintown.com",
  "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com https://open.spotify.com https://w.soundcloud.com https://embed.music.apple.com https://*.bandsintown.com https://bandcamp.com https://nrnszn.bandcamp.com",
  "frame-ancestors 'self' https://www.nrnszn.com https://nrnszn.com https://app.nrnszn.com",
  "worker-src 'self' blob:", "manifest-src 'self'", "object-src 'none'", "base-uri 'self'",
  "form-action 'self' https://script.google.com https://script.googleusercontent.com",
].join('; ');
// Big files that rarely change are kept by the browser for a week (fonts, 30 days); app.js stays at 5 minutes so updates show up quickly. If you replace a picture or video, give it a new file name.
fs.writeFileSync('dist/_headers', '/app.js\n  Cache-Control: public, max-age=300\n'
  + '/sw.js\n  Cache-Control: no-cache\n'
  + ['/home-bg-hd.mp4', '/home-bg-hd-poster.jpg', '/press-img/*', '/photos/*', '/og-image.png', '/roadto100-wanted.jpg', '/icon*', '/apple-touch-icon.png', '/favicon*'].map(p => p + '\n  Cache-Control: public, max-age=604800\n').join('')
  + '/links.json\n  Cache-Control: public, max-age=300\n'
  + '/fonts/*\n  Cache-Control: public, max-age=2592000\n'
  + '/home-covers/*\n  Cache-Control: public, max-age=31536000, immutable\n'
  + '/news-art/*\n  Cache-Control: public, max-age=31536000, immutable\n'
  // The merch-only page (NFC tags on merch open it): kept out of search engines. It is also left out of the sitemap and the crawler links.
  + ['/soulkey', '/soulkey.html'].map(p => p + '\n  X-Robots-Tag: noindex, nofollow\n').join('')
  + '/*\n  Content-Security-Policy: ' + csp + '\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()\n  Strict-Transport-Security: max-age=15552000\n');
// Old Wix addresses -> new ones (permanent redirects). Real files in dist/ (join, shows, privacy-policy, roadto100shows) are not listed.
const wix = [['/music', '/vault'], ['/pre2018', '/vault'], ['/soulless', '/vault/2019-soulless'], ['/riseofthelost', '/vault/2025-rise-of-the-lost'],
  ['/causeitfeelsgood', '/vault/2024-cause-it-feels-good-ep'], ['/soulsearching', '/vault/2022-soulsearching'], ['/troubleinparadise', '/vault/2018-trouble-in-paradise'],
  ['/survivingthenuworld', '/vault/2020-bluu-redd'], ['/jambojacquetesphaye', '/vault/2022-jambo-jacque-tesphaye'], ['/alltc', '/vault/2020-a-love-letter-to-cali-ep'],
  ['/about', '/lore'], ['/bio', '/lore'], ['/roadto100', '/tour/road-to-100']];
fs.writeFileSync('dist/_redirects', wix.map(r => r[0] + ' ' + r[1] + ' 301').join('\n') + '\n');
const urls = ['/'].concat(pages.map(p => p[1]).filter(p => true), releases.map(r => '/vault/' + r[1]));
fs.writeFileSync('dist/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map(u => '  <url><loc>' + siteUrl + u + '</loc></url>').join('\n') + '\n</urlset>\n');
fs.writeFileSync('dist/robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: ' + siteUrl + '/sitemap.xml\n');
console.log('built dist/ (build ' + build + ', ' + Math.round(code.length / 1024) + ' KB app.js' + (minified ? ', minified' : ', NOT minified') + ')');
