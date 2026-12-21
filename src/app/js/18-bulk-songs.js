// Studio > Songs > Select songs > "Edit selected…": change Artist, Features, Producer, Engineer, music video link,
// guest-spot and unreleased kind on several songs at once. Only the boxes you tick are changed, so nothing else is touched.
const BULK_FIELDS = [
  ['artist', 'Artist', 'text'], ['features', 'Features', 'text'], ['producer', 'Producer', 'text'], ['engineer', 'Engineer', 'text'],
  ['video_url', 'Music video (YouTube link)', 'url'],
];
function bulkSongsPanel(n) {
  const row = ([k, label, type]) => `<div class="bsrow"><label class="chk"><input type="checkbox" data-bs-on="${k}"> <span>${label}</span></label><input class="field" type="${type}" data-bs-k="${k}" disabled aria-label="${label}" placeholder="Leave empty to clear it"></div>`;
  return `<div class="stu stubox bulksong" id="stuBulkSong"><div class="stubody">
    <p class="cs" style="margin:0"><b>Edit ${n} ${n === 1 ? 'song' : 'songs'} at once.</b> Tick a box to change that field on every selected song (an empty box clears it). Boxes you don't tick are left alone.</p>
    ${BULK_FIELDS.map(row).join('')}
    <div class="bsrow"><label class="chk"><input type="checkbox" data-bs-on="feature_role"> <span>Guest spot</span></label><select class="field" data-bs-k="feature_role" disabled aria-label="Guest spot"><option value="">Not a guest spot</option><option value="mine">My guest spot on someone else's song</option></select></div>
    <div class="bsrow"><label class="chk"><input type="checkbox" data-bs-on="unreleased"> <span>Unreleased</span></label><select class="field" data-bs-k="unreleased" disabled aria-label="Unreleased"><option value="no">Released</option><option value="yes">Unreleased</option></select></div>
    <div class="save"><button type="button" class="pill main" id="bsApply">Apply to ${n} ${n === 1 ? 'song' : 'songs'}</button><button type="button" class="pill soft" id="bsCancel">Cancel</button><span class="st" id="bsSt" role="status"></span></div>
  </div></div>`;
}
document.addEventListener('click', async e => {
  const open = e.target.closest && e.target.closest('[data-stu-editsel]');
  if (open) {
    const ids = [...$$('[data-stu-pick]')].filter(c => c.checked).map(c => c.dataset.stuPick); if (!ids.length) return;
    const old = $('#stuBulkSong'); if (old) old.remove();
    $('#stuSelBar').insertAdjacentHTML('beforebegin', bulkSongsPanel(ids.length));
    $('#stuBulkSong').dataset.ids = JSON.stringify(ids);
    $('#stuBulkSong').scrollIntoView({ block: 'center' });
    return;
  }
  if (e.target.closest && e.target.closest('#bsCancel')) { const p = $('#stuBulkSong'); if (p) p.remove(); return; }
  const apply = e.target.closest && e.target.closest('#bsApply');
  if (!apply) return;
  const panel = $('#stuBulkSong'), st = $('#bsSt'), ids = JSON.parse(panel.dataset.ids || '[]');
  const on = k => { const c = panel.querySelector(`[data-bs-on="${k}"]`); return c && c.checked; }, val = k => panel.querySelector(`[data-bs-k="${k}"]`).value;
  const fields = {}; [...BULK_FIELDS.map(x => x[0]), 'feature_role'].forEach(k => { if (on(k)) fields[k] = val(k); });
  const un = on('unreleased') ? val('unreleased') === 'yes' : undefined;
  if (!Object.keys(fields).length && un === undefined) { st.textContent = 'Tick at least one box to change.'; return; }
  apply.disabled = true; let done = 0;
  try {
    for (const tid of ids) {
      st.textContent = `Saving ${done + 1} of ${ids.length}…`;
      const payload = { fields }; if (un !== undefined) payload.unreleased = un;
      await run('studioSaveTrack', BOOT.key, tid, payload);
      const t = S.stu.tracks.find(x => x.track_id === tid); if (t) Object.assign(t, fields);
      const mine = trk(tid); if (mine) Object.assign(mine, fields, un !== undefined ? { unreleased: un } : {});
      if (un !== undefined) S.stu.overlay.flags.tracks[tid] = un;
      done++;
    }
  } catch (err) {
    apply.disabled = false; st.textContent = `Changed ${done} of ${ids.length}. Stopped: ${(err && err.message) || err}`; return;
  }
  S.links = Object.assign({}, S.links || {}, { flags: S.stu.overlay.flags });
  S.stuTab = 'songs'; drawStudio(); toast(done === 1 ? 'Song updated' : done + ' songs updated');
});
document.addEventListener('change', e => {
  const c = e.target.closest && e.target.closest('[data-bs-on]'); if (!c) return;
  const f = c.closest('.bsrow').querySelector('[data-bs-k]'); f.disabled = !c.checked; if (c.checked) f.focus();
});
