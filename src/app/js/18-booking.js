/* ── Booking form (Dec 21, 2026, Nick) ──
   "Book Nicólas Soul" on Home opens a small form in place: what the booking is for, the date, where, how much they are paying and other details.
   Sending calls the public edge function `bookingSubmit` (functions/_lib/booking.js), which e-mails support@nrnszn.com with the sender as the reply address.
   After it goes, the form says "Thank you for your submission!". The button toggles the form; typed text stays while it is open. */
const BOOKING_TYPES = ['Live show', 'Festival', 'Private event', 'Corporate event', 'Feature or collaboration', 'Interview or press', 'Other'];
function wireBooking() {
  const btn = $('.homepg [data-book-open]'); if (!btn) return;
  btn.addEventListener('click', () => {
    const old = $('#bookpanel');
    if (old) { old.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
    const panel = document.createElement('section'); panel.id = 'bookpanel'; panel.className = 'bookpanel';
    panel.innerHTML = `<form class="bookform" novalidate>
      <h2 class="bookh">Book <b>Nicólas Soul</b></h2>
      <p class="cs">Tell me about it and I will get back to you by e-mail.</p>
      <label>What are you booking me for?<select class="field" name="type" required><option value="">Choose one…</option>${BOOKING_TYPES.map(t => `<option>${esc(t)}</option>`).join('')}</select></label>
      <label>When is it?<input class="field" type="date" name="date"></label>
      <label>Where? <span class="note">(city, venue or online)</span><input class="field" name="where" maxlength="140" autocomplete="off"></label>
      <label>How much are you paying?<input class="field" name="budget" maxlength="100" inputmode="text" placeholder="For example $500, or tickets and travel" autocomplete="off"></label>
      <label>Other details<textarea class="field" name="details" rows="4" maxlength="3000" placeholder="Length of the set, who else is playing, sound and equipment, anything I should know"></textarea></label>
      <label>Your name<input class="field" name="name" maxlength="80" autocomplete="name" required></label>
      <label>Your email<input class="field" type="email" name="email" maxlength="120" autocomplete="email" required></label>
      <label>Phone <span class="note">(optional)</span><input class="field" type="tel" name="phone" maxlength="40" autocomplete="tel"></label>
      <label class="bookhp" aria-hidden="true">Company<input name="company" tabindex="-1" autocomplete="off"></label>
      <p class="bookerr" role="alert" hidden></p>
      <div class="bookbtns"><button type="submit" class="pill main">Send request</button><button type="button" class="pill soft" data-book-cancel>Cancel</button></div>
    </form>`;
    $('.herobtns').appendChild(panel); btn.setAttribute('aria-expanded', 'true');
    const form = panel.querySelector('form'), err = panel.querySelector('.bookerr'), send = form.querySelector('[type=submit]');
    const say = m => { err.textContent = m; err.hidden = !m; };
    panel.querySelector('[data-book-cancel]').addEventListener('click', () => { panel.remove(); btn.setAttribute('aria-expanded', 'false'); });
    form.addEventListener('submit', async e => {
      e.preventDefault(); say('');
      const f = Object.fromEntries(new FormData(form).entries());
      if (!f.type) return say('Please choose what you are booking me for.');
      if (!String(f.name || '').trim()) return say('Please add your name.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(f.email || '').trim())) return say('Please add an email address I can reply to.');
      send.disabled = true; send.textContent = 'Sending…';
      try {
        await run('bookingSubmit', f);
        panel.innerHTML = `<div class="bookthanks" role="status"><h2 class="bookh">Thank you for your submission!</h2><p class="cs">I will be in touch soon.</p><button type="button" class="pill soft" data-book-done>Close</button></div>`;
        btn.setAttribute('aria-expanded', 'false');
        panel.querySelector('[data-book-done]').addEventListener('click', () => panel.remove());
        panel.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      } catch (x) { say((x && x.message) || 'That did not go through. Please try again, or e-mail ' + SITE.booking + '.'); send.disabled = false; send.textContent = 'Send request'; }
    });
    panel.querySelector('select').focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
}
