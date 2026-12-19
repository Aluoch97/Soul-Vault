/* ── Start here (Dec 19, 2026, Nick): the projects a new listener should hear first, in the order Nick picks, with a short note on each ──
   A sideways shelf at the top of the Music tab; nothing shows until he has picked some. Edited in Settings > Start here (`renderStartEditor`).
   Edge calls: getStartHere (public), saveStartHere (owner), `functions/_lib/starthere.js`. A visitor only sees a project they can already open (hidden/sealed ones are skipped). */
function loadStartHere() {
  if (!S.startP) S.startP = run('getStartHere').then(r => (S.startHere = Array.isArray(r) ? r : [])).catch(() => { S.startP = null; return (S.startHere = S.startHere || []); });
  return S.startP;
}
const startItems = () => (S.startHere || []).map(x => ({ r: rel(x.release_id), note: x.note })).filter(x => x.r && (OWNER || (!x.r.locked && tracksOf(x.r.release_id).length)));
function startHereSection() {
  if (!S.startHere) { loadStartHere().then(() => { if (S.view === 'library' && $('#libBody') && startItems().length) renderLibBody(); }); return ''; }
  const items = startItems(); if (!items.length) return '';
  return `<section id="starthere" class="vsec starthere" aria-label="Start here"><h2 class="sh"><span><b>Start</b> here</span></h2>
    <p class="cs shsub">New to my music? Begin with these, in this order.</p>
    <div class="hrow" aria-label="Start here">${items.map((x, i) => `<button type="button" class="agc shcard" data-rel="${esc(x.r.release_id)}" aria-label="Open ${esc(x.r.title)}, number ${i + 1}">
      <span class="vart"><img class="art" data-cover="${esc(x.r.cover_file_id || '')}" alt=""><span class="vtag shnum">${i + 1}</span></span>
      <span class="agt">${esc(x.r.title)}</span>${x.note ? `<span class="cs vsub2">${esc(x.note)}</span>` : ''}</button>`).join('')}</div></section>`;
}
// Settings > Start here: pick projects, put them in order, add a short note. Nothing is saved until you tap Save.
function renderStartEditor() {
  clearPageBg(); S.view = 'starthere'; renderChrome();
  const head = '<button class="back" data-nav="vault">' + I.back + 'Settings</button><header class="vh"><h1 class="page-h" style="padding:0;margin:0"><b>Start here</b></h1></header>';
  $('#main').innerHTML = `<div class="wrap studio shoppg">${head}
    <p class="cs">Pick up to 12 projects for someone who has never heard you. They show first on the Music tab, in this order, each with your short note.</p>
    <div id="shList" class="shopitems"><p class="cs">Loading…</p></div>
    <label class="sf">Add a project<select class="field" id="shAdd" aria-label="Add a project"></select></label>
    <div class="save"><button type="button" class="pill main" id="shSave">Save</button><span class="st" id="shSt" role="status"></span></div></div>`;
  let list = [];
  const read = () => [...$$('#shList [data-sh-item]')].map(d => ({ release_id: d.dataset.id, note: d.querySelector('[data-sh-note]').value }));
  const draw = () => {
    $('#shList').innerHTML = list.length ? list.map((x, i) => { const r = rel(x.release_id); return `<div class="shopitem shitem" data-sh-item data-id="${esc(x.release_id)}">
      <b>${i + 1}. ${esc(r ? r.title : 'Missing project')}</b>
      <label class="sf">Short note (optional)<input class="field" data-sh-note maxlength="140" value="${esc(x.note || '')}" placeholder="Where I'd begin"></label>
      <div class="save"><button type="button" class="pill soft" data-sh-up="${i}"${i ? '' : ' disabled'} aria-label="Move up">Up</button><button type="button" class="pill soft" data-sh-down="${i}"${i < list.length - 1 ? '' : ' disabled'} aria-label="Move down">Down</button><button type="button" class="pill soft danger" data-sh-del="${i}">Remove</button></div></div>`; }).join('') : '<p class="cs">Nothing picked yet.</p>';
    const have = new Set(list.map(x => x.release_id));
    $('#shAdd').innerHTML = '<option value="">Choose a project…</option>' + (S.lib.releases || []).filter(r => !have.has(r.release_id)).map(r => `<option value="${esc(r.release_id)}">${esc(r.title)}</option>`).join('');
    $('#shAdd').disabled = list.length >= 12;
  };
  loadStartHere().then(l => { if ($('#shList')) { list = l.map(x => ({ release_id: x.release_id, note: x.note })); draw(); } });
  $('#shAdd').addEventListener('change', e => { if (!e.target.value) return; list = read().concat([{ release_id: e.target.value, note: '' }]); draw(); });
  $('#shList').addEventListener('click', e => {
    const up = e.target.closest('[data-sh-up]'), dn = e.target.closest('[data-sh-down]'), del = e.target.closest('[data-sh-del]'); if (!up && !dn && !del) return;
    list = read(); const i = +(up || dn || del).dataset[up ? 'shUp' : dn ? 'shDown' : 'shDel'];
    if (del) list.splice(i, 1); else { const j = up ? i - 1 : i + 1; if (j >= 0 && j < list.length) { const [x] = list.splice(i, 1); list.splice(j, 0, x); } }
    draw();
  });
  $('#shSave').addEventListener('click', async e => {
    const b = e.currentTarget, st = $('#shSt'); b.disabled = true; st.textContent = 'Saving…';
    try { const out = await run('saveStartHere', BOOT.key, read()); S.startHere = out; S.startP = Promise.resolve(out); list = out.slice(); draw(); st.textContent = 'Saved'; toast('Start here saved'); }
    catch (er) { st.textContent = (er && er.message) || 'Could not save.'; }
    b.disabled = false;
  });
  window.scrollTo(0, 0);
}
