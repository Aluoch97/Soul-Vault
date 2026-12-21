/* ── Mini player: only on the Music tab, and a swipe down puts it away (Dec 21, 2026, Nick) ──
   The Music tab includes its release and playlist pages (every view that is not Home, Media, Tour, Press, Lore or an owner screen).
   Swiping down on the mini player slides it away AND pauses the song (a hidden player would leave music playing with no way to stop it).
   It comes back the next time a song is started. Nothing here touches the player itself; it only hides and shows `#mini` with a body class. */
S.miniAway = false;
function syncMini() {
  const onMusic = ['home', 'tour', 'press', 'video', 'lore', 'shares', 'vault'].indexOf(S.view) < 0;
  document.body.classList.toggle('mini-off', !onMusic || S.miniAway);
}
const __rcMini = renderChrome;
renderChrome = function (noUrl) { __rcMini(noUrl); syncMini(); };
const __playMini = play;
play = function (vid) { if (S.miniAway) { S.miniAway = false; const m = $('#mini'); if (m) { m.style.transform = ''; m.style.opacity = ''; m.style.transition = ''; } syncMini(); } return __playMini(vid); };
(function () {
  const m = $('#mini'); if (!m) return;
  let y0 = null, x0 = 0, dy = 0, lock = '';
  m.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || e.target.closest('input[type=range]')) { y0 = null; return; }
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; lock = ''; m.style.transition = 'none';
  }, { passive: true });
  m.addEventListener('touchmove', e => {
    if (y0 == null) return;
    const t = e.touches[0], mx = t.clientX - x0; dy = t.clientY - y0;
    if (!lock) { if (Math.abs(dy) > 8 || Math.abs(mx) > 8) lock = Math.abs(dy) > Math.abs(mx) ? 'v' : 'h'; }
    if (lock !== 'v') return;
    const d = Math.max(0, dy); m.style.transform = 'translateY(' + d + 'px)'; m.style.opacity = String(Math.max(0.2, 1 - d / 160));
  }, { passive: true });
  const end = () => {
    if (y0 == null) return; y0 = null;
    m.style.transition = 'transform .2s ease, opacity .2s ease';
    if (lock === 'v' && dy > 60) {
      m.style.transform = 'translateY(140%)'; m.style.opacity = '0';
      setTimeout(() => { S.miniAway = true; syncMini(); m.style.transform = ''; m.style.opacity = ''; m.style.transition = ''; }, 200);
      try { if (S.ytSong) { if (S.ytPlaying) ytCommand('pauseVideo'); } else if (!audio.paused) audio.pause(); } catch (e) { /* nothing playing */ }
    } else { m.style.transform = ''; m.style.opacity = ''; }
  };
  m.addEventListener('touchend', end); m.addEventListener('touchcancel', end);
})();
