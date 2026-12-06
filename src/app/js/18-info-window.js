/* App info window (Dec 7, 2026, Nick: every app gets one like luoh's). The small logo at the top left of the main tabs and the "App info" link at the
   bottom of Home open it. It shows the version, Email support (the booking address), Visit website, and everything the Home footer used to hold:
   Privacy, Terms, Add to Home Screen, Offline music, Notifications (only when both push keys exist), Admin, What's new (owner), and the copyright. */
function openInfo() {
  const ver = (typeof APP_RELEASE === 'string' && APP_RELEASE && APP_RELEASE.indexOf('__') !== 0) ? APP_RELEASE : (typeof APP_VERSION === 'string' ? APP_VERSION : '');
  const mail = 'mailto:' + SITE.booking + '?subject=' + encodeURIComponent('Soul Vault support' + (ver ? ' (version ' + ver + ')' : ''));
  const m = $('#modal'); m.className = 'modal';
  m.innerHTML = `<div class="sheet infosheet" role="dialog" aria-modal="true" aria-label="About Soul Vault">
    <div class="infohead"><img src="/icon-192.png" alt="" width="48" height="48"><div class="infoname"><h2>Soul Vault${ver ? ` <span class="infover">Version ${esc(ver)}</span>` : ''}</h2>
      <p class="cs">Music, videos and stories. By <b>Nicólas Soul</b></p></div>
      <button type="button" class="infox" data-close aria-label="Close">&times;</button></div>
    <p class="cs">No ads and no tracking pixels. Everything fans see here is made by Nicólas Soul.</p>
    <div class="infobtns"><a class="pill main" href="${esc(mail)}">${I.mail || ''}Email support</a><a class="pill soft" href="https://www.nrnszn.com/" target="_blank" rel="noopener noreferrer">Visit website</a></div>
    <nav class="hlinks" aria-label="More"><a href="/privacy-policy">Privacy</a><a href="/terms">Terms</a><a href="#" data-install>Add to Home Screen</a><a href="#" data-offline-music>Offline music</a><a href="#" data-push-open hidden>Notifications</a><a href="/admin" data-admin-link>Admin</a>${OWNER ? `<a class="appver" href="/whats-new">What's new</a>` : ''}</nav>
    <p class="cs hver">© ${new Date().getFullYear()} Nicólas Soul</p></div>`;
  m.hidden = false;
  try { pushInfo().then(info => { const a = m.querySelector('[data-push-open]'); if (a) a.hidden = !(info && info.on); }); } catch (e) { /* no push */ }
  const x = m.querySelector('.infox'); if (x) x.focus();
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-info-open]'); if (t) { e.preventDefault(); openInfo(); } });
