/* ── Early listen for the Soul Tribe (Nov 29, 2026) ──
   Settings > Fans & activity > "Early listen for the Tribe": pick a release, write a line, and every fan on the newsletter list gets an
   e-mail with a private link to THAT release only (a share link that lasts 14 days). Looking never sends. One send per release unless
   "Send again" is ticked. The server side is functions/_lib/early.js (`tribeEarly`, owner key). */
function renderEarlyPage() {
  clearPageBg(); S.view = 'early'; renderChrome();
  const head = '<button class="back" data-nav="vault">' + I.back + 'Settings</button><header class="vh"><h1 class="page-h" style="padding:0;margin:0"><b>Early listen</b> for the Tribe</h1><button class="round" data-nav="vault" aria-label="Settings">' + I.gear + '</button></header>';
  const rels = [...(S.lib.releases || [])].sort((a, b) => (isLocked(b) - isLocked(a)) || (!!b.hidden - !!a.hidden) || String(b.release_date || b.year).localeCompare(String(a.release_date || a.year)));
  const tag = r => isLocked(r) ? ' (sealed)' : r.hidden ? ' (hidden)' : isUnrel(r) ? ' (unreleased)' : '';
  $('#main').innerHTML = `<div class="wrap studio shoppg earlypg">${head}
    <p class="cs">Pick a release and the Soul Tribe (everyone who signed up and kept e-mails on) gets a private link to hear it before anyone else. The link opens only that release and stops working after 14 days. The public site stays as it is.</p>
    <div class="shopitem">
      <label class="sf">Release<select class="field" id="elRel">${rels.map(r => `<option value="${esc(r.release_id)}">${esc(r.title + tag(r))}</option>`).join('')}</select></label>
      <label class="sf">A line from you (optional)<textarea class="field" id="elMsg" rows="3" maxlength="1500" placeholder="You heard this one first. Tell me what you think."></textarea></label>
      <label class="chk"><input type="checkbox" id="elAgain"> <span><b>Send again</b><span class="cs">Only if this release already went out and you mean it.</span></span></label>
      <p class="cs" id="elInfo" role="status" aria-live="polite">Checking…</p>
    </div>
    <div class="save"><button type="button" class="pill main" id="elSend" disabled>Send to the Tribe</button><span class="st" id="elMsgSt" role="status" aria-live="polite"></span></div>
    <p class="cs" id="elErr" role="alert" style="color:#ff8a8a" hidden></p></div>`;
  const err = t => { const e = $('#elErr'); if (e) { e.textContent = t || ''; e.hidden = !t; } };
  async function look() {
    const sel = $('#elRel'); if (!sel) return; err(''); $('#elSend').disabled = true; $('#elInfo').textContent = 'Checking…';
    try {
      const r = await run('tribeEarly', BOOT.key, { relId: sel.value });
      if (!$('#elInfo')) return;
      $('#elInfo').textContent = r.fans + (r.fans === 1 ? ' fan' : ' fans') + ' will get it' + (r.usedToday ? ' (' + r.usedToday + ' newsletter e-mails already went out today, and the free e-mail plan allows about 90 a day)' : '') + '.' + (r.alreadySent ? ' This release already went out to ' + r.alreadySent.sent + ' on ' + new Date(r.alreadySent.at).toLocaleDateString() + '.' : '');
      $('#elSend').disabled = !r.fans; $('#elSend').textContent = 'Send to ' + r.fans + (r.fans === 1 ? ' fan' : ' fans');
    } catch (e) { $('#elInfo').textContent = ''; err((e && e.message) || 'Could not check.'); }
  }
  $('#elRel').addEventListener('change', look);
  $('#elSend').addEventListener('click', async () => {
    const sel = $('#elRel'), title = sel.options[sel.selectedIndex].text;
    if (!confirm('E-mail every fan on the Tribe list a private link to ' + title + '? This cannot be taken back.')) return;
    const btn = $('#elSend'); btn.disabled = true; $('#elMsgSt').textContent = 'Sending…'; err('');
    try {
      const r = await run('tribeEarly', BOOT.key, { relId: sel.value, message: $('#elMsg').value, send: true, again: $('#elAgain').checked });
      $('#elMsgSt').textContent = 'Sent to ' + r.sent + (r.failed ? ' (' + r.failed + ' did not go through)' : '') + '.'; $('#elAgain').checked = false; look();
    } catch (e) { $('#elMsgSt').textContent = ''; err((e && e.message) || 'Not sent.'); btn.disabled = false; }
  });
  look();
}
