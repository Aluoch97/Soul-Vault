/* ── Media > Videos landing page in the NuCinema layout (Dec 20, 2026, Nick) ──
   /media/videos shows a wide Feature (Watch now) and a tile for each section (Freestyles, Music Videos, Press); a tile opens that section
   (the same list as before, now with a Back button). `S.videoHome` is true on the landing page. */
const __renderVideoSection = renderVideo;
renderVideo = function () {
  if (S.mediaTab === 'photos' || S.videoHome === false) {
    __renderVideoSection();
    if (S.mediaTab !== 'photos') {
      const tabs = $('.vidtabs'); if (!tabs) return;
      tabs.insertAdjacentHTML('beforebegin', '<button type="button" class="vidback" data-vidback>&larr; Back</button>');
      $('[data-vidback]').addEventListener('click', () => { S.videoHome = true; syncUrl(); renderVideo(); window.scrollTo(0, 0); });
    }
    return;
  }
  clearPageBg(); S.view = 'video'; renderChrome(); S.mediaTab = 'videos'; S.videoHome = true;
  const bulbs = '<div class="cbulbs" aria-hidden="true">' + '<i></i>'.repeat(9) + '</div>';
  $('#main').innerHTML = `<div class="wrap sitepg presspg videopg vidhome">${bulbs}
    <header class="vidhead"><h1 class="vidh1">Soul <span>Media</span></h1><p class="cs">Videos and photos.</p></header>
    ${mediaSwitch()}<div id="vhBody"></div></div>`;
  wireMediaSwitch();
  const draw = () => {
    const body = $('#vhBody'); if (!body || S.view !== 'video' || S.videoHome === false || S.mediaTab === 'photos') return;
    const thumb = id => `https://i.ytimg.com/vi/${esc(id)}/mqdefault.jpg`;
    const secs = VIDEO_SECTIONS.map(x => { const vs = videosOf(x[0], ''); return { k: x[0], label: x[1], vs, first: sortVids(vs, 'new')[0] }; });
    const ft = secs.find(x => x.k === 'music' && x.first) || secs.find(x => x.first);
    if (!ft) { body.innerHTML = '<p class="cs">Loading videos…</p>'; return; }
    const f = ft.first;
    body.innerHTML = `<section class="vhhero" data-vh-go="${ft.k}" aria-label="Featured video"><img src="https://i.ytimg.com/vi/${esc(f.id)}/hqdefault.jpg" alt="" onerror="this.remove()">
        <div class="vhhc"><p class="vhkick">Feature</p><h2 class="vhtitle">${esc(vidTitle(f.title))}</h2><button type="button" class="vhcta" data-vh-watch>${I.play}Watch now</button></div></section>
      <div class="vhtiles">${secs.map(x => `<button type="button" class="vhtile" data-vh-go="${x.k}">${x.first ? `<img src="${thumb(x.first.id)}" alt="" loading="lazy" onerror="this.remove()">` : ''}<span class="vhtc"><b>${esc(x.label)}</b><i>${x.vs.length} video${x.vs.length === 1 ? '' : 's'}</i></span></button>`).join('')}</div>`;
    $$('[data-vh-go]', body).forEach(b => b.addEventListener('click', e => {
      const watch = !!e.target.closest('[data-vh-watch]');
      S.videoTab = b.dataset.vhGo; S.videoHome = false; S.videoSub = 'all'; syncUrl(); renderVideo(); window.scrollTo(0, 0);
      if (watch) { const st = $('.vidstage'); if (st) st.click(); }
    }));
  };
  if (!S.videoLists) S.videoLists = keptVideoLists();
  draw();
  loadVideoLists().then(lists => { if (lists && lists.length) S.videoLists = lists; else if (!S.videoLists) S.videoLists = []; draw(); });
  window.scrollTo(0, 0);
};
