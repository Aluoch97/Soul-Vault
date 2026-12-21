/* ── Flip a cover on the Music tab's scrolling shelf (Dec 21, 2026, Nick) ──
   A small flip button on each shelf card turns it over. The back lists: the year, the number of songs, songs with a featured guest,
   videos (music videos on the songs plus videos added to the release page), photos and reviews. The numbers are worked out when the card
   is first flipped, so drawing the shelf stays as fast as before. Tapping the card itself still opens the release. */
function slideFacts(r) {
  const ts = tracksOf(r.release_id, OWNER), ex = k => extrasOf(r.release_id, k).length;
  return [
    ['Year', r.year || '–'],
    ['Songs', ts.length],
    ['Features', ts.filter(t => featuresOf(t).length).length],
    ['Videos', ts.filter(t => /^https?:\/\//i.test(String(t.video_url || ''))).length + ex('video')],
    ['Photos', ex('photo')],
    ['Reviews', ex('review')],
  ];
}
function slideBackHtml(r, kind) {
  if (kind === 'row') return `<div class="slideback rowback" aria-label="About ${esc(r.title)}">${slideFacts(r).map(f => `<span><b>${esc(String(f[1]))}</b> ${f[0].toLowerCase()}</span>`).join('')}</div>`;
  return `<div class="slideback" aria-label="About ${esc(r.title)}"><div class="sbhead"><b>${esc(r.title)}</b><span>${esc(typeOf(r))}</span></div>
    <dl class="sbfacts">${slideFacts(r).map(f => `<div><dt>${f[0]}</dt><dd>${esc(String(f[1]))}</dd></div>`).join('')}</dl>
    ${kind === 'grid' ? '' : `<button type="button" class="pill soft sbopen" data-rel="${esc(r.release_id)}">Open ${esc(r.title.length > 22 ? 'release' : r.title)}</button>`}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-flip]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const slide = b.closest('.slide, .agw, .alw'); if (!slide || slide.classList.contains('flipping')) return;
  const r = rel(b.dataset.flip); if (!r) return;
  const on = !slide.classList.contains('flipped'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const swap = () => {
    slide.classList.toggle('flipped', on); b.setAttribute('aria-pressed', String(on));
    let back = slide.querySelector('.slideback');
    if (on) { if (!back) slide.insertAdjacentHTML('beforeend', slideBackHtml(r, slide.classList.contains('alw') ? 'row' : slide.classList.contains('agw') ? 'grid' : 'slide')); } else if (back) back.remove();
  };
  if (still) { swap(); return; }
  // A sideways shelf snaps to the edge of the turning card, so as the card went edge-on the whole shelf slid. Hold the shelf still until the turn is over.
  const sc = slide.closest('.ctrack, .hrow'), sl = sc ? sc.scrollLeft : 0;
  if (sc) { sc.style.scrollSnapType = 'none'; sc.scrollLeft = sl; }
  const hold = () => { if (sc) sc.scrollLeft = sl; };
  slide.classList.add('flipping', 'flipout');
  setTimeout(() => { hold(); swap(); slide.classList.remove('flipout'); slide.classList.add('flipin'); hold(); setTimeout(() => { slide.classList.remove('flipping', 'flipin'); hold(); if (sc) sc.style.scrollSnapType = ''; hold(); }, 190); }, 190);
}, true);
