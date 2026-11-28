/* Settings on a computer (Nov 28, 2026, Nick: the same layout as the nrnszn admin): the four groups (Create & edit, Fans & activity, Health & data,
   Account) become a list on the left and only the picked one shows on the right. On a phone (under 900 px) nothing changes: the groups run down the page.
   The page is still drawn by renderVault; this only wraps it. */
const __renderVaultSide = renderVault;
renderVault = function () { __renderVaultSide.apply(this, arguments); settingsSide(); };
function settingsSide() {
  const pg = $('.setpg'); if (!pg) return;
  const groups = [...pg.children].filter(g => g.classList && g.classList.contains('sgroup'));
  if (groups.length < 2) return;
  const KEYS = ['g-create', 'g-fans', 'g-health', 'account'];
  const keyOf = g => KEYS.find(k => g.classList.contains(k)) || '';
  const icons = { 'g-create': I.edit, 'g-fans': I.chart, 'g-health': I.layers, account: I.lock };
  if (!groups.some(g => keyOf(g) === S.setSide)) S.setSide = keyOf(groups[0]);
  const nav = document.createElement('nav'); nav.className = 'setnav'; nav.setAttribute('aria-label', 'Settings sections');
  const mark = () => {
    groups.forEach(g => g.classList.toggle('side-on', keyOf(g) === S.setSide));
    [...nav.children].forEach(b => { if (b.dataset.side === S.setSide) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  };
  groups.forEach(g => {
    const k = keyOf(g), h = g.querySelector('.vsub'), b = document.createElement('button');
    b.type = 'button'; b.className = 'setnav-i'; b.dataset.side = k; if (k) b.dataset.g = k;
    b.innerHTML = '<span class="si">' + (icons[k] || '') + '</span><span class="t">' + (h ? h.innerHTML : '') + '</span>';
    b.addEventListener('click', () => { S.setSide = k; mark(); window.scrollTo({ top: 0 }); });
    nav.appendChild(b);
  });
  const strip = pg.querySelector('.setstats');
  if (strip) strip.after(nav); else groups[0].before(nav);
  mark();
}
