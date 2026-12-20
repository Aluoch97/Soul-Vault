/* Edit in place on a release page (Dec 20, 2026, Nick): the owner can tap the title or tagline and type, and tap the pencil on a song
   to rename it, with no Edit mode. Saved when you tap away or press Enter (Escape puts the old text back). Uses the Studio calls. */
const __renderRelease = renderRelease;
renderRelease = function (id) {
  __renderRelease(id);
  if (!OWNER || !$('#relhead') || $('#editRelTitle')) return;
  const h1 = $('#relhead h1'); if (h1) inlMark(h1, 'title');
  let tg = $('#relhead .tagline');
  if (!tg) { const fb = $('#relhead .flagband'); if (fb) { fb.insertAdjacentHTML('afterend', '<p class="tagline inl-empty"></p>'); tg = fb.nextElementSibling; } }
  if (tg) inlMark(tg, 'tag');
};
function inlMark(el, kind) {
  el.setAttribute('data-inl', kind); el.setAttribute('contenteditable', 'plaintext-only'); el.setAttribute('role', 'textbox');
  el.setAttribute('aria-label', kind === 'title' ? 'Release title. Tap to edit.' : 'Tagline. Tap to edit.');
  if (kind === 'tag') el.setAttribute('data-ph', 'Add a tagline');
  el.dataset.was = el.textContent;
}
function inlFullWorld(r, over) {
  return Object.assign({ world_tagline: r.world_tagline || '', world_story: r.world_story || '', world_color: r.world_color || '', world_mood: r.world_mood || '',
    album_credits: r.album_credits || '', recorded_at: r.recorded_at || '', artist_name: r.artist_name || '', series_name: r.series_name || '', series_part: r.series_part || '',
    genre: r.genre || '' }, over);
}
async function inlSave(el) {
  const kind = el.dataset.inl, was = el.dataset.was || '', val = el.textContent.replace(/\s+/g, ' ').trim();
  if (val === was.trim()) { el.textContent = was; return; }
  const id = S.releaseId, r = rel(id);
  try {
    if (kind === 'title') {
      if (!val) { el.textContent = was; toast('A release needs a title.'); return; }
      await run('studioSaveRelease', BOOT.key, id, { basics: { title: val } }); r.title = val;
    } else if (kind === 'tag') {
      await run('studioSaveRelease', BOOT.key, id, { world: inlFullWorld(r, { world_tagline: val }) }); r.world_tagline = val;
    }
    el.textContent = val; el.dataset.was = val; toast('Saved');
  } catch (er) { el.textContent = was; toast((er && er.message) || 'Could not save.'); }
}
document.addEventListener('keydown', e => {
  const el = e.target.closest && e.target.closest('[data-inl]'); if (!el) return;
  e.stopImmediatePropagation();   // typing here must not trigger the page's space-bar play/pause or arrow shortcuts
  if (e.key === 'Enter') { e.preventDefault(); el.blur(); }
  else if (e.key === 'Escape') { el.textContent = el.dataset.was || ''; el.blur(); }
});
document.addEventListener('focusout', e => {
  const el = e.target.closest && e.target.closest('[data-inl]'); if (!el) return;
  inlSave(el);
});
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-inl-song]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const row = b.closest('li') || b.parentElement.parentElement, tt = row && row.querySelector('.tt'); if (!tt || row.querySelector('.inl-song')) return;
  const inp = document.createElement('input'); inp.className = 'inl-song'; inp.maxLength = 200; inp.value = tt.textContent; inp.setAttribute('aria-label', 'Song title');
  inp.dataset.was = tt.textContent; inp.dataset.tid = b.dataset.inlSong; tt.hidden = true; tt.after(inp); inp.focus(); inp.select();
  let done = false;
  const finish = async save => {
    if (done) return; done = true;
    const val = inp.value.replace(/\s+/g, ' ').trim(), was = inp.dataset.was;
    inp.remove(); tt.hidden = false;
    if (!save || !val || val === was) { if (save && !val) toast('A song needs a title.'); return; }
    try { await run('studioSaveTrack', BOOT.key, inp.dataset.tid, { fields: { title: val } }); const t = trk(inp.dataset.tid); if (t) t.title = val; tt.textContent = val; toast('Saved'); }
    catch (er) { toast((er && er.message) || 'Could not save.'); }
  };
  inp.addEventListener('keydown', ke => { ke.stopImmediatePropagation(); if (ke.key === 'Enter') { ke.preventDefault(); finish(true); } else if (ke.key === 'Escape') { finish(false); } });
  inp.addEventListener('blur', () => finish(true));
}, true);
