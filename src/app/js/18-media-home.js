/* ── Media > Videos in the NuCinema layout (Dec 20, 2026, Nick: "exactly how NuCinema looks, with Nicólas Soul content") ──
   1. Landing (`/media/videos`, `S.videoHome` true): marquee lights, a wide Feature with Watch now, a tile per section (Freestyles, Music Videos, Press).
   2. A section (`/media/videos/freestyles | music-videos | press`): Back, the section name, search + sort, and rows of tall posters (Freestyles has an Originals row and a Remixes row).
   3. A poster (or Watch now) opens the pop-up player (`openVideoBox`): the video on top, then its tag, title, numbers, buttons, an Autoplay switch and the list of
      the section's other videos. When YouTube says a clip ended the next one plays (`S.videoNext`, listener in 18-video-tab.js, which only trusts the pop-up's own player). */
function renderVideo() {
  if (S.mediaTab !== 'photos') S.mediaTab = 'videos';
  clearPageBg(); S.view = 'video'; renderChrome();
  if (S.mediaTab === 'photos') return renderMediaPhotos();
  closeVideoBox();
  if (!VIDEO_SECTIONS.some(x => x[0] === S.videoTab)) S.videoTab = 'freestyles';
  const inSection = S.videoHome === false;
  S.videoHome = !inSection;
  const sec = VIDEO_SECTIONS.find(x => x[0] === S.videoTab);
  $('#main').innerHTML = `<div class="wrap sitepg presspg videopg ${inSection ? 'vidsection' : 'vidhome'}">
    ${pageHead('Videos and photos', 'Media')}
    ${mediaSwitch()}
    ${inSection ? `<div class="vbackrow"><button type="button" class="vidback" data-vidback>&larr; Back</button><div id="videoSort"></div></div><div class="vhview"><h2 tabindex="-1">${esc(sec[1])}</h2></div>
      <div class="vidfind"><label class="vidsearch">${I.search}<input id="vq" type="search" placeholder="Search videos" aria-label="Search videos" autocomplete="off" value="${esc(S.videoQ || '')}"></label></div>` : ''}
    <div id="vhBody"><p class="cs">Loading videos…</p></div></div>`;
  wireMediaSwitch();
  if (inSection) {
    $('[data-vidback]').addEventListener('click', () => { S.videoHome = true; syncUrl(); renderVideo(); window.scrollTo(0, 0); });
    $('#vq').addEventListener('input', e => { S.videoQ = e.target.value; drawSection(); });
  }
  const draw = () => { if (S.view !== 'video' || S.mediaTab === 'photos' || $('.vblb')) return; if (S.videoHome === false) drawSection(); else drawLanding(); };
  if (!S.videoLists) S.videoLists = keptVideoLists();   // the last list kept on this device shows at once
  draw();
  loadVideoLists().then(lists => {
    const was = JSON.stringify(S.videoLists || null);
    if (lists && lists.length) S.videoLists = lists; else if (!S.videoLists) S.videoLists = [];
    if (JSON.stringify(S.videoLists) !== was) draw();
  });
  window.scrollTo(0, 0);
}
function drawLanding() {
  const body = $('#vhBody'); if (!body) return;
  const secs = VIDEO_SECTIONS.map(x => { const vs = videosOf(x[0], ''); return { k: x[0], label: x[1], vs, first: sortVids(vs, 'new')[0] }; });
  const ft = secs.find(x => x.k === 'music' && x.first) || secs.find(x => x.first);
  if (!ft) { body.innerHTML = S.videoLists ? '<p class="cs">The videos could not load right now.</p>' : '<p class="cs">Loading videos…</p>'; return; }
  const f = ft.first;
  body.innerHTML = `<section class="vhhero" data-vh-play="${ft.k}" aria-label="Featured video"><img src="https://i.ytimg.com/vi/${esc(f.id)}/hqdefault.jpg" alt="" onerror="this.remove()">
      <div class="vhhc"><p class="vhkick">Feature</p><h2 class="vhtitle">${esc(vidTitle(f.title))}</h2><button type="button" class="vhcta" data-vh-watch>${I.play}Watch now</button></div></section>
    <div class="vhtiles">${secs.map(x => `<button type="button" class="vhtile" data-vh-go="${x.k}">${x.first ? `<img src="https://i.ytimg.com/vi/${esc(x.first.id)}/mqdefault.jpg" alt="" loading="lazy" onerror="this.remove()">` : ''}<span class="vhtc"><b>${esc(x.label)}</b><i>${x.vs.length} video${x.vs.length === 1 ? '' : 's'}</i></span></button>`).join('')}</div>`;
  $('[data-vh-play]', body).addEventListener('click', e => { const s = secs.find(x => x.k === ft.k); openVideoBox(sortVids(s.vs, 'new'), 0, s.label); });
  $$('[data-vh-go]', body).forEach(b => b.addEventListener('click', () => { S.videoTab = b.dataset.vhGo; S.videoHome = false; S.videoSub = 'all'; syncUrl(); renderVideo(); window.scrollTo(0, 0); }));
}
// One section's rows. Posters are numbered across the whole (searched, sorted) list, which is also the pop-up player's list.
function drawSection() {
  const body = $('#vhBody'), k = S.videoTab, sec = VIDEO_SECTIONS.find(x => x[0] === k); if (!body || !sec) return;
  const yt = k === 'press' ? '' : 'https://www.youtube.com/playlist?list=' + VIDEO_PL[sec[3][0]];
  if (k !== 'press' && !S.videoLists) { body.innerHTML = '<p class="cs">Loading videos…</p>'; $('#videoSort').innerHTML = ''; return; }
  const all0 = videosOf(k, ''), vq = lyNorm(S.videoQ || ''), all = vq ? all0.filter(v => lyNorm(vidTitle(v.title)).includes(vq)) : all0;
  if (!all0.length) { $('#videoSort').innerHTML = ''; body.innerHTML = `<p class="cs">The videos could not load right now.</p>${yt ? `<p><a class="pill" href="${esc(yt)}" target="_blank" rel="noopener">Open on YouTube</a></p>` : ''}`; return; }
  if (!all.length) { $('#videoSort').innerHTML = ''; body.innerHTML = `<p class="cs">No videos match "${esc(S.videoQ)}".</p>`; return; }
  const have = h => all.some(v => v[vidField[h]] != null), opts = VIDEO_SORTS.filter(o => o[0] === 'az' || have(o[0]));
  if (S.videoSort !== 'orig' && !opts.some(o => o[0] === S.videoSort)) S.videoSort = opts[0][0];   // newest first when YouTube told us the dates, else A-Z
  $('#videoSort').innerHTML = opts.length > 1 ? `<label class="vidsort"><span class="sr-only">Sort videos</span><select data-vidsortsel aria-label="Sort videos">${opts.map(o => `<option value="${o[0]}"${o[0] === S.videoSort ? ' selected' : ''}>${o[1]}</option>`).join('')}</select></label>` : '';
  const vs = sortVids(all, S.videoSort);
  const rows = k === 'freestyles' ? [['Originals', 'Original'], ['Remixes', 'Remix']] : [[sec[2], null]], poster = (v, i) => `<button type="button" class="vpost" data-vbox="${i}" aria-label="Play ${esc(vidTitle(v.title))}">
      <img src="https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg" alt="" loading="lazy" onerror="this.remove()"><span class="vpbadge">${esc(v.tag)}</span><span class="vpov"><span class="vptitle">${esc(vidTitle(v.title))}</span><i class="vpchip">${I.play}</i></span></button>`;
  body.innerHTML = rows.map(([h, tag]) => { const mine = vs.map((v, i) => [v, i]).filter(([v]) => !tag || v.tag === tag); return mine.length ? `<section class="vcblock"><div class="vcrh"><span class="vceye">${esc(sec[1])}</span><h3>${esc(h)} <b>${mine.length}</b></h3></div><div class="vcrow">${mine.map(([v, i]) => poster(v, i)).join('')}</div></section>` : ''; }).join('')
    + (yt ? `<p class="cs sitefoot"><a href="${esc(yt)}" target="_blank" rel="noopener">Open the whole playlist on YouTube</a></p>` : '');
  $$('[data-vidsortsel]').forEach(sel => sel.addEventListener('change', () => { S.videoSort = sel.value; drawSection(); }));
  $$('[data-vbox]', body).forEach(b => b.addEventListener('click', () => openVideoBox(vs, +b.dataset.vbox, sec[1])));
}
/* The pop-up player. `list` is the videos (sorted), `i` the one to play. */
function openVideoBox(list, i, secLabel) {
  closeVideoBox();
  try { if (!audio.paused) audio.pause(); } catch (e) { /* no song playing */ }
  S.videoAuto = ls.get('sv_vidauto', true);
  const opener = document.activeElement;
  const box = document.createElement('div'); box.className = 'vblb-scrim'; box.id = 'vbScrim';
  box.innerHTML = `<div class="vblb" role="dialog" aria-modal="true" aria-labelledby="vbTitle"><div class="vblb-bar"><span class="vblb-now">Now playing</span><button type="button" class="vblb-x" id="vbX" aria-label="Close">&times;</button></div><div class="vblb-wrap"><div class="vblb-player" id="vbPlayer"></div></div>
    <div class="vblb-body"><span class="vblb-badge" id="vbBadge"></span><h3 class="vblb-title" id="vbTitle" tabindex="-1"></h3><p class="vblb-meta" id="vbMeta"></p><div class="vblb-links" id="vbLinks"></div>
      <label class="vidauto vblb-auto"><input type="checkbox" id="vbAuto"${S.videoAuto === false ? '' : ' checked'}><span>Autoplay next</span></label>
      <div class="vblb-eps"><p class="vblb-eph">More ${esc(String(secLabel || 'videos').toLowerCase())}</p><div class="vblb-list" id="vbList"></div></div></div></div>`;
  document.body.appendChild(box); document.body.classList.add('vb-open');
  const load = n => {
    const v = list[n]; if (!v) return; S.videoCur = n;
    $('#vbBadge').textContent = v.tag || ''; $('#vbTitle').textContent = vidTitle(v.title); $('#vbMeta').textContent = vidMeta(v);
    const f = document.createElement('iframe'); f.className = 'latplayer'; f.title = vidTitle(v.title); f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen; web-share'; f.allowFullscreen = true;
    f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(v.id) + '?autoplay=1&rel=0&playsinline=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin);
    f.addEventListener('load', () => { try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), 'https://www.youtube-nocookie.com'); } catch (x) { /* no end notice: autoplay next just will not happen */ } });
    $('#vbPlayer').replaceChildren(f);
    const song = S.lib && S.lib.tracks.find(t => ytId(t.video_url) === v.id && !hidden(t) && primaryOf(t));
    $('#vbLinks').innerHTML = (song ? `<button type="button" class="vblink main" data-vb-song="${esc(song.track_id)}">${I.play}Play the song</button>` : '') + `<a class="vblink" href="https://www.youtube.com/watch?v=${esc(v.id)}" target="_blank" rel="noopener">Watch on YouTube</a>`;
    $('#vbList').innerHTML = list.map((x, j) => `<button type="button" class="vbep${j === n ? ' active' : ''}" data-vbep="${j}"><span class="vbthumb"><img src="https://i.ytimg.com/vi/${esc(x.id)}/mqdefault.jpg" alt="" loading="lazy" onerror="this.remove()"></span><span class="vbtx"><b>${esc(vidTitle(x.title))}</b><i>${esc(vidMeta(x) || x.tag || '')}</i></span>${j === n + 1 ? '<span class="vidnext">Up next</span>' : ''}</button>`).join('');
    S.videoNext = (S.videoAuto !== false && n + 1 < list.length) ? () => load(n + 1) : null;
    $$('[data-vbep]', box).forEach(b => b.addEventListener('click', () => load(+b.dataset.vbep)));
    const sb = $('[data-vb-song]', box); if (sb) sb.addEventListener('click', () => { const t = trk(sb.dataset.vbSong); closeVideoBox(); if (t && primaryOf(t)) playFromTap(primaryOf(t).version_id); });
    const on = $('.vbep.active', box); if (on) { const L = $('#vbList'); L.scrollTop = Math.max(0, on.offsetTop - L.offsetTop - 8); }
  };
  $('#vbAuto').addEventListener('change', e => { S.videoAuto = e.target.checked; ls.set('sv_vidauto', S.videoAuto); const n = S.videoCur || 0; S.videoNext = (S.videoAuto && n + 1 < list.length) ? () => load(n + 1) : null; });
  box.addEventListener('click', e => { if (e.target === box) closeVideoBox(); });
  $('#vbX').addEventListener('click', closeVideoBox);
  box._opener = opener; box._key = e => { if (e.key === 'Escape') closeVideoBox(); }; document.addEventListener('keydown', box._key);
  load(Math.min(Math.max(+i || 0, 0), list.length - 1)); $('#vbX').focus();
}
function closeVideoBox() {
  const box = $('#vbScrim'); if (!box) return;
  document.removeEventListener('keydown', box._key); S.videoNext = null;
  box.remove(); document.body.classList.remove('vb-open');
  try { if (box._opener && box._opener.focus && document.contains(box._opener)) box._opener.focus(); } catch (e) { /* opener gone */ }
}
window.addEventListener('popstate', closeVideoBox);   // Back closes the pop-up player
