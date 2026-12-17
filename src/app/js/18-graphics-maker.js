/* ── Settings > Graphics maker (Road to 100 Shows flyers): title cards, name cards, lower thirds, backgrounds and thumbnails
   for YouTube (1280x720, exported 1920x1080 except thumbnails) and Instagram Reel covers (1080x1920). Drawn on a canvas in the
   browser; nothing is uploaded. Photos: pick one already on the site (/photos/pNN.jpg) or add one from the device.
   The fonts are on our own server (public/fonts, loaded only when this page opens). Owner only (nav id `graphics`). ── */
const GM = (() => {
  const $ = id => document.getElementById('gm_' + id);
  const F = { A: 'Anton, Impact, "Arial Narrow Bold", sans-serif', T: '"Special Elite", "Courier New", monospace', M: '"Permanent Marker", "Comic Sans MS", cursive' };
  const PAL = { gold: '#f4b13d', red: '#b3231b', green: '#12803f', paper: '#efe2c2', white: '#f7f3e8', ink: '#111111' };
  let photoImg = null, photoFocusY = .35, gcv = null, pending = false, fontsAdded = false;
  const COLORS = [['Wall', '#24211e', 'Backgrounds'], ['Paper', '#efe2c2', 'Flyers'], ['Gold Ink', '#f4b13d', 'Numbers, strips'], ['Stamp Red', '#b3231b', 'Stamps, notes'], ['Flag Green', '#12803f', 'Flag tape'], ['Press Black', '#111111', 'Type, outlines']];

  function rngOf(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function fit(c, text, maxW, size, fam) { var s = size; c.font = s + 'px ' + fam; while (c.measureText(text).width > maxW && s > 12) { s -= 2; c.font = s + 'px ' + fam; } return s; }

  function torn(c, x0, y0, w, h, jag, seed) {
    var r = rngOf(seed), st = 16, pts = [], x, y;
    for (x = 0; x <= w; x += st) pts.push([x0 + x, y0 + (r() - .5) * jag]);
    for (y = 0; y <= h; y += st) pts.push([x0 + w + (r() - .5) * jag, y0 + y]);
    for (x = w; x >= 0; x -= st) pts.push([x0 + x, y0 + h + (r() - .5) * jag]);
    for (y = h; y >= 0; y -= st) pts.push([x0 + (r() - .5) * jag, y0 + y]);
    c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath();
  }
  function paper(c, cx, cy, w, h, rot, color, seed, jag, draw, over) {
    c.save(); c.translate(cx, cy); c.rotate(rot);
    c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 24; c.shadowOffsetX = 5; c.shadowOffsetY = 12;
    torn(c, -w / 2, -h / 2, w, h, jag, seed); c.fillStyle = color; c.fill(); c.restore();
    c.save(); torn(c, -w / 2, -h / 2, w, h, jag, seed); c.clip();
    var r = rngOf(seed + 7), n = Math.round(w * h / 900), i;
    for (i = 0; i < n; i++) { c.fillStyle = 'rgba(60,40,10,' + (0.03 + r() * .07) + ')'; c.fillRect(-w / 2 + r() * w, -h / 2 + r() * h, 1 + r() * 2, 1 + r() * 2); }
    var fg = c.createLinearGradient(-w / 2, 0, w / 2, 0); fg.addColorStop(0, 'rgba(0,0,0,.10)'); fg.addColorStop(.5, 'rgba(255,255,255,.07)'); fg.addColorStop(1, 'rgba(0,0,0,.12)');
    c.fillStyle = fg; c.fillRect(-w / 2, -h / 2, w, h);
    if (draw) draw(c);
    c.restore();
    if (over) over(c);
    c.restore();
  }
  function tape(c, x, y, rot, w) {
    w = w || 120; var h = 34;
    c.save(); c.translate(x, y); c.rotate(rot);
    c.fillStyle = 'rgba(236,226,186,.86)'; c.strokeStyle = 'rgba(0,0,0,.14)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(-w / 2 + 5, -h / 4); c.lineTo(-w / 2, 0); c.lineTo(-w / 2 + 5, h / 4); c.lineTo(-w / 2, h / 2);
    c.lineTo(w / 2, h / 2); c.lineTo(w / 2 - 5, h / 4); c.lineTo(w / 2, 0); c.lineTo(w / 2 - 5, -h / 4); c.lineTo(w / 2, -h / 2); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
  function flagTape(c, cx, cy, w, rot) {
    c.save(); c.translate(cx, cy); c.rotate(rot);
    c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 12; c.shadowOffsetY = 6;
    var bands = [['#000', 13], ['#fff', 3], [PAL.red, 15], ['#fff', 3], [PAL.green, 13]], y = -23;
    bands.forEach(function (b, i) { c.fillStyle = b[0]; if (i) c.shadowColor = 'transparent'; c.fillRect(-w / 2, y, w, b[1]); y += b[1]; });
    c.restore();
  }
  function halftone(c, img, x, y, w, h, cell, color) {
    var gw = Math.ceil(w / cell), gh = Math.ceil(h / cell);
    var oc = document.createElement('canvas'); oc.width = gw; oc.height = gh; var o = oc.getContext('2d');
    if (img) {
      var sc = Math.max(gw / img.width, gh / img.height), iw = img.width * sc, ih = img.height * sc;
      o.drawImage(img, (gw - iw) / 2, (gh - ih) / 2, iw, ih);
    } else {
      var gr = o.createRadialGradient(gw * .5, gh * .4, 2, gw * .5, gh * .5, gw * .7); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#555');
      o.fillStyle = gr; o.fillRect(0, 0, gw, gh);
      o.fillStyle = '#1a1a1a'; o.beginPath(); o.arc(gw / 2, gh * .38, gw * .17, 0, Math.PI * 2); o.fill();
      o.beginPath(); o.ellipse(gw / 2, gh * .92, gw * .36, gh * .3, 0, 0, Math.PI * 2); o.fill();
      o.fillStyle = '#000'; o.font = (gw * .13) + 'px ' + F.A; o.textAlign = 'center'; o.fillText('YOUR PHOTO', gw / 2, gh * .17);
    }
    var d = o.getImageData(0, 0, gw, gh).data;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = color;
    for (var j = 0; j < gh; j++) for (var i = 0; i < gw; i++) {
      var k = (j * gw + i) * 4, lum = (0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]) / 255;
      lum = Math.min(1, Math.max(0, (lum - .5) * 1.5 + .5));
      var r = cell * .64 * (1 - lum);
      if (r > .5) { c.beginPath(); c.arc(x + (i + .5 + (j % 2 ? .25 : -.25)) * cell, y + (j + .5) * cell, r, 0, Math.PI * 2); c.fill(); }
    }
    c.restore();
  }
  // The photo in full colour, cropped to fill the window (a little lift in contrast so the face reads on the busy wall)
  function colorPhoto(c, img, x, y, w, h) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    if (img) {
      var sc = Math.max(w / img.width, h / img.height), iw = img.width * sc, ih = img.height * sc;
      var fy = photoFocusY;
      c.drawImage(img, x + (w - iw) / 2, y + (h - ih) * fy, iw, ih);
    } else { c.fillStyle = '#555'; c.fillRect(x, y, w, h); c.fillStyle = '#eee'; c.font = '40px ' + F.A; c.textAlign = 'center'; c.fillText('YOUR PHOTO', x + w / 2, y + h / 2); }
    c.restore();
  }
  function stampImg(ep) {
    var S = 420, oc = document.createElement('canvas'); oc.width = oc.height = S; var o = oc.getContext('2d');
    o.strokeStyle = PAL.red; o.fillStyle = PAL.red; o.textAlign = 'center'; o.textBaseline = 'alphabetic';
    o.lineWidth = 14; o.beginPath(); o.arc(S / 2, S / 2, 196, 0, Math.PI * 2); o.stroke();
    o.lineWidth = 5; o.beginPath(); o.arc(S / 2, S / 2, 170, 0, Math.PI * 2); o.stroke();
    o.font = '64px ' + F.A; o.fillText('SHOW', S / 2, 112);
    var ns = fit(o, ep, 250, 210, F.A); o.font = ns + 'px ' + F.A; o.fillText(ep, S / 2, 288);
    o.font = '56px ' + F.A; o.fillText('OF 100', S / 2, 352);
    var r = rngOf(99), i; o.globalCompositeOperation = 'destination-out';
    for (i = 0; i < 280; i++) { o.beginPath(); o.arc(r() * S, r() * S, .8 + r() * 3.2, 0, Math.PI * 2); o.fill(); }
    return oc;
  }
  function stamp(c, x, y, size, rot, ep) {
    c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = .95; c.drawImage(stampImg(ep), -size / 2, -size / 2, size, size); c.restore();
  }

  /* ---------- the wall ---------- */
  function addOld(c, cx, cy, w, h, rot, col, word, kind, sd) {
    var ink = (col === PAL.red || col === PAL.green) ? PAL.paper : '#111';
    paper(c, cx, cy, w, h, rot, col, sd, 10, function (c2) {
      c2.fillStyle = ink; c2.textAlign = 'center'; c2.textBaseline = 'alphabetic';
      if (kind === 0) {
        var fs = fit(c2, word, w - 40, h * .34, F.A); c2.font = fs + 'px ' + F.A; c2.fillText(word, 0, -h * .12);
        for (var b = 0; b < 3; b++) c2.fillRect(-w / 2 + 24, -h * .04 + b * 20, (w - 48) * (1 - b * .22), 8);
        for (var gy = -9; gy <= 9; gy++) for (var gx = -9; gx <= 9; gx++) { var d = Math.sqrt(gx * gx + gy * gy); if (d < 9) { c2.beginPath(); c2.arc(gx * 11, h * .26 + gy * 11, 5 * (1 - d / 9) + .4, 0, Math.PI * 2); c2.fill(); } }
      } else if (kind === 1) {
        c2.save(); c2.rotate(-.5); for (var s = -h; s < h; s += 46) c2.fillRect(-w, s, w * 2, 18); c2.restore();
        c2.fillStyle = col; c2.fillRect(-w / 2 + 14, h / 2 - 96, w - 28, 80); c2.fillStyle = ink;
        var f2 = fit(c2, word, w - 60, 60, F.A); c2.font = f2 + 'px ' + F.A; c2.fillText(word, 0, h / 2 - 40);
      } else {
        c2.fillRect(-w / 2, -h / 2, w, h * .34); c2.fillStyle = col === PAL.red || col === PAL.green ? PAL.gold : PAL.paper;
        var f3 = fit(c2, word, w - 40, h * .22, F.A); c2.font = f3 + 'px ' + F.A; c2.fillText(word, 0, -h / 2 + h * .25);
        c2.fillStyle = ink; for (var l = 0; l < 6; l++) c2.fillRect(-w / 2 + 22, -h * .1 + l * 22, (w - 44) * (.55 + ((l * 37) % 40) / 100), 7);
      }
    });
  }
  function wall(c, W, H, clear) {
    c.fillStyle = '#2a2723'; c.fillRect(0, 0, W, H);
    var r = rngOf(5), i;
    for (i = 0; i < 16; i++) { var gx = r() * W, gy = r() * H, gr = c.createRadialGradient(gx, gy, 0, gx, gy, 140 + r() * 260); gr.addColorStop(0, 'rgba(' + (r() > .5 ? '255,255,255' : '0,0,0') + ',.06)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H); }
    for (i = 0; i < W * H / 300; i++) { c.fillStyle = 'rgba(' + (r() > .5 ? '255,255,255' : '0,0,0') + ',' + (.04 + r() * .08) + ')'; c.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
    var cols = [PAL.gold, PAL.paper, PAL.red, PAL.green, PAL.white, '#d8c9a0', '#e8672b'];
    var words = ['LIVE', 'NASHVILLE', 'OPEN MIC', 'HEAL HOP', 'TONIGHT', 'NO COVER', 'NAIROBI', 'WEST SIDE', 'NEW MUSIC', 'SOUL'];
    var rr = rngOf(21), n = Math.round(W * H / 52000) + 5;
    for (i = 0; i < n; i++) {
      addOld(c, rr() * W, rr() * H, 220 + rr() * 260, 280 + rr() * 300, (rr() - .5) * .35, cols[Math.floor(rr() * cols.length)], words[Math.floor(rr() * words.length)], Math.floor(rr() * 3), Math.floor(rr() * 1e6));
    }
    var sg = c.createLinearGradient(0, 0, W, H); sg.addColorStop(0, 'rgba(255,255,255,.07)'); sg.addColorStop(.5, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(0,0,0,.18)');
    c.fillStyle = sg; c.fillRect(0, 0, W, H);
    var vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .2, W / 2, H / 2, Math.max(W, H) * .75);
    vg.addColorStop(0, 'rgba(0,0,0,' + (clear ? .62 : .22) + ')'); vg.addColorStop(1, 'rgba(0,0,0,.72)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
  }

  /* ---------- flyers ---------- */
  function titleFlyer(c, cx, cy, s, rot, d) {
    var w = 760 * s, h = 620 * s;
    paper(c, cx, cy, w, h, rot, PAL.paper, 11, 12 * s, function (c2) {
      c2.save(); c2.scale(s, s); c2.textBaseline = 'alphabetic'; c2.textAlign = 'left'; c2.fillStyle = '#111';
      c2.font = '26px ' + F.T; c2.fillText('NICÓLAS SOUL PRESENTS', -340, -268);
      // ROAD TO across the top as one line that is fitted to the flyer, then the big 100 under it
      var rs = fit(c2, 'ROAD TO', 640, 136, F.A); c2.font = rs + 'px ' + F.A; c2.fillStyle = '#111'; c2.fillText('ROAD TO', -338, -124);
      var s2 = fit(c2, '100', 380, 225, F.A); c2.font = s2 + 'px ' + F.A;
      c2.fillStyle = PAL.red; c2.fillText('100', -334 + 10, 96 + 10);
      c2.lineJoin = 'round'; c2.lineWidth = 12; c2.strokeStyle = '#111'; c2.strokeText('100', -334, 96);
      c2.fillStyle = PAL.gold; c2.fillText('100', -334, 96);
      c2.fillStyle = '#111'; c2.fillRect(-350, 108, 700, 70);
      c2.fillStyle = PAL.paper; c2.font = '60px ' + F.A; c2.fillText('SHOWS', -326, 161);
      c2.font = '22px ' + F.T; c2.textAlign = 'right'; c2.fillText('A HEAL HOP VOYAGE', 336, 154);
      c2.save(); c2.rotate(.02); torn(c2, -330, 198, 660, 66, 8, 3); c2.fillStyle = PAL.gold; c2.fill();
      c2.fillStyle = '#111'; c2.textAlign = 'center'; var cs = fit(c2, d.city, 600, 46, F.A); c2.font = cs + 'px ' + F.A; c2.fillText(d.city, 0, 198 + 33 + cs * .36); c2.restore();
      c2.textAlign = 'center'; c2.fillStyle = '#111'; var ss = fit(c2, d.sub || ' ', 640, 24, F.T); c2.font = ss + 'px ' + F.T; c2.fillText(d.sub, 0, 294);
      if (d.hook) { c2.save(); c2.translate(190, -4); c2.rotate(-.06); c2.fillStyle = PAL.red; c2.textAlign = 'center'; var hs = fit(c2, d.hook, 250, 38, F.M); c2.font = hs + 'px ' + F.M; c2.fillText(d.hook, 0, 0); c2.restore(); }
      c2.restore();
    }, function (c2) { tape(c2, -w / 2 + 70, -h / 2 + 8, -.5); tape(c2, w / 2 - 70, -h / 2 + 8, .5); });
  }
  function photoFlyer(c, cx, cy, s, rot, d) {
    var w = 440 * s, h = 560 * s;
    paper(c, cx, cy, w, h, rot, PAL.gold, 31, 10 * s, function (c2) {
      c2.save(); c2.scale(s, s);
      if ($('look').value === 'dots') halftone(c2, photoImg, -190, -250, 380, 392, 7, '#111'); else colorPhoto(c2, photoImg, -190, -250, 380, 392);
      c2.strokeStyle = '#111'; c2.lineWidth = 6; c2.strokeRect(-190, -250, 380, 392);
      c2.fillStyle = '#111'; c2.textAlign = 'center'; c2.textBaseline = 'alphabetic';
      var fs = fit(c2, d.name, 380, 64, F.A); c2.font = fs + 'px ' + F.A; c2.fillText(d.name, 0, 204);
      c2.font = '23px ' + F.T; c2.fillText('HEAL HOP · LIVE ON THE ROAD', 0, 248);
      c2.restore();
    }, function (c2) { tape(c2, -w / 2 + 56, -h / 2 + 8, -.6); tape(c2, w / 2 - 56, -h / 2 + 8, .6); });
  }
  function nameCard(c, cx, cy, s, d) {
    var w = 900 * s, h = 380 * s;
    paper(c, cx, cy, w, h, -.02, PAL.paper, 51, 12 * s, function (c2) {
      c2.save(); c2.scale(s, s); c2.fillStyle = '#111'; c2.textAlign = 'left'; c2.textBaseline = 'alphabetic';
      c2.font = '26px ' + F.T; c2.fillText('ROAD TO 100 SHOWS · SHOW ' + d.ep + ' OF 100', -400, -128);
      var fs = fit(c2, d.name, 790, 190, F.A); c2.font = fs + 'px ' + F.A; c2.fillText(d.name, -402, 48);
      c2.strokeStyle = PAL.red; c2.lineWidth = 10; c2.lineCap = 'round'; c2.beginPath(); c2.moveTo(-400, 78); c2.quadraticCurveTo(-120, 58, 190, 74); c2.stroke();
      var rs = fit(c2, d.role, 790, 38, F.T); c2.font = rs + 'px ' + F.T; c2.fillStyle = '#111'; c2.fillText(d.role, -400, 140);
      c2.restore();
    }, function (c2) { tape(c2, -w / 2 + 70, -h / 2 + 6, -.5); tape(c2, w / 2 - 70, -h / 2 + 6, .5); });
    stamp(c, cx + w / 2 - 70 * s, cy + h / 2 - 20 * s, 190 * s, -.25, d.ep);
  }
  function lowerThird(c, x, y, s, wMain, d) {
    var h = 92 * s, bx = x + 64 * s;
    paper(c, bx + wMain / 2, y + h / 2, wMain, h, -.012, PAL.gold, 41, 7 * s, function (c2) {
      c2.fillStyle = '#111'; c2.textAlign = 'left'; c2.textBaseline = 'alphabetic';
      var fs = fit(c2, d.name, wMain - 120 * s, 62 * s, F.A); c2.font = fs + 'px ' + F.A; c2.fillText(d.name, -wMain / 2 + 84 * s, fs * .34);
    });
    var rw = wMain * .86;
    paper(c, bx + rw / 2 + 18 * s, y + h + 26 * s, rw, 56 * s, .008, '#141210', 43, 6 * s, function (c2) {
      c2.fillStyle = PAL.paper; c2.textAlign = 'left'; c2.textBaseline = 'alphabetic';
      var fs = fit(c2, d.role, rw - 90 * s, 26 * s, F.T); c2.font = fs + 'px ' + F.T; c2.fillText(d.role, -rw / 2 + 84 * s, fs * .34);
    });
    stamp(c, x + 60 * s, y + h / 2 + 18 * s, 150 * s, -.2, d.ep);
  }

  /* ---------- scene ---------- */
  function render(forExport) {
    var type = $('type').value, fmt = $('fmt').value, yt = fmt === 'yt', tr = $('trans').checked;
    var DW = yt ? 1280 : 1080, DH = yt ? 720 : 1920, S = (yt && type !== 'thumb') ? 1.5 : 1;
    if (gcv.width !== DW * S || gcv.height !== DH * S) { gcv.width = DW * S; gcv.height = DH * S; }
    gcv.classList.toggle('checker', tr);
    var c = gcv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, gcv.width, gcv.height); c.setTransform(S, 0, 0, S, 0, 0);
    var ep = String($('ep').value || '').replace(/[^0-9]/g, '').slice(0, 3) || '1';
    var d = {
      ep: ep,
      city: ($('city').value || 'YOUR CITY').toUpperCase(),
      sub: [$('venue').value, $('date').value].filter(Boolean).join('  ·  ').toUpperCase(),
      hook: $('hook').value.trim(),
      name: ($('name').value || 'NICÓLAS SOUL').toUpperCase(),
      role: $('role').value || ''
    };
    var clear = (type === 'title' || type === 'name' || type === 'bg');
    if (!tr) wall(c, DW, DH, clear);

    if (type === 'thumb') {
      if (yt) {
        titleFlyer(c, 410, 360, 1, -.03, d);
        photoFlyer(c, 988, 345, 1, .035, d);
        stamp(c, 768, 128, 235, -.22, ep);
        if (!tr) flagTape(c, 640, 700, 1500, -.012);
      } else {
        titleFlyer(c, 540, 520, 1.2, -.025, d);
        photoFlyer(c, 540, 1400, 1.45, .03, d);
        stamp(c, 900, 930, 300, -.2, ep);
        if (!tr) flagTape(c, 540, 1868, 1300, -.012);
      }
    } else if (type === 'title') {
      if (yt) { titleFlyer(c, 640, 355, 1.08, -.02, d); stamp(c, 1040, 150, 250, -.2, ep); if (!tr) flagTape(c, 640, 700, 1500, -.012); }
      else { titleFlyer(c, 540, 930, 1.3, -.02, d); stamp(c, 900, 520, 320, -.2, ep); if (!tr) flagTape(c, 540, 1868, 1300, -.012); }
    } else if (type === 'name') {
      if (yt) nameCard(c, 640, 350, 1, d); else nameCard(c, 540, 960, 1.1, d);
      if (!tr) flagTape(c, DW / 2, DH - 20, DW * 1.2, -.012);
    } else if (type === 'lower') {
      if (yt) lowerThird(c, 60, 505, 1, 700, d); else lowerThird(c, 40, 1390, 1.4, 900, d);
    } else if (!tr) {
      flagTape(c, DW / 2, DH - 20, DW * 1.2, -.012);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);

    if (!yt && !forExport && $('guide').checked) {
      var gtop = (DH - 1440) / 2;
      c.save(); c.setLineDash([14, 10]); c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.9)'; c.strokeRect(2, gtop, DW - 4, 1440);
      c.setLineDash([]); c.fillStyle = 'rgba(255,255,255,.95)'; c.font = '28px ' + F.T; c.textAlign = 'left'; c.fillText('GRID CROP (APPROX.)', 24, gtop + 1440 - 20); c.restore();
    }
  }
  function syncDummy() {}
  function texts() {
    var ep = $('ep').value || '1', city = $('city').value.trim(), venue = $('venue').value.trim(), date = $('date').value.trim(), hook = $('hook').value.trim();
    var where = [venue, city].filter(Boolean).join(', ');
    $('ttl').value = 'ROAD TO 100 SHOWS #' + ep + ' | ' + (hook || where || 'Live');
    $('desc').value =
      'Show #' + ep + ' of 100: ' + (where || '[venue, city]') + (date ? ' — ' + date : '') + '\n\n' +
      '[1-2 sentences: what happened, what you played, what you learned.]\n\n' +
      '▶ Watch the whole journey: [link to the Road to 100 playlist]\n' +
      '🎵 Listen: https://soulnicolas.com/vault\n' +
      '🎟 Next show: https://soulnicolas.com/tour\n' +
      '💬 Join the Soul Tribe: https://soulnicolas.com/join\n\n' +
      'Chapters:\n0:00 Arrival\n[time] Soundcheck\n[time] The set\n[time] After the show\n\n' +
      '#ROADTO100SHOWS #NicolasSoul #HealHop #Nashville';
  }

  function addFonts() {
    if (fontsAdded) return; fontsAdded = true;
    const st = document.createElement('style');
    st.textContent = "@font-face{font-family:'Anton';font-display:swap;src:url(/fonts/anton-latin-400-normal.ttf) format('truetype')}" +
      "@font-face{font-family:'Permanent Marker';font-display:swap;src:url(/fonts/permanent-marker-latin-400-normal.ttf) format('truetype')}" +
      "@font-face{font-family:'Special Elite';font-display:swap;src:url(/fonts/special-elite-latin-400-normal.woff2) format('woff2')}";
    document.head.appendChild(st);
  }
  function redraw() { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; if (!gcv || !gcv.isConnected) return; render(false); texts(); }); }
  function loadPhoto(src) { const im = new Image(); im.onload = () => { photoImg = im; redraw(); }; im.onerror = () => { photoImg = null; redraw(); }; im.src = src; }
  function copyText(text, msg) {
    const t = $('toast'); const done = ok => { t.textContent = ok ? msg : 'Select the text and copy it by hand.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => done(true), () => done(false)); else done(false);
  }
  function syncControls() { $('guideWrap').hidden = $('fmt').value !== 'reel'; $('lookWrap').hidden = $('type').value !== 'thumb'; }
  function wire() {
    gcv = $('cv'); addFonts();
    ['ep', 'city', 'venue', 'date', 'hook', 'name', 'role'].forEach(id => $(id).addEventListener('input', redraw));
    ['type', 'fmt', 'trans', 'guide', 'look'].forEach(id => $(id).addEventListener('change', () => { if (id === 'type') $('trans').checked = ($('type').value === 'lower'); syncControls(); redraw(); }));
    $('site').addEventListener('change', () => { if ($('site').value) loadPhoto($('site').value); });
    $('photo').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      const url = URL.createObjectURL(f); $('site').value = ''; loadPhoto(url);
    });
    $('make').addEventListener('click', () => {
      render(true);
      try {
        const tr = $('trans').checked, name = 'road-to-100-' + $('type').value + '-' + $('fmt').value + '-' + ($('ep').value || '1') + (tr ? '.png' : '.jpg');
        gcv.toBlob(b => {
          if (!b) { $('note').textContent = 'That picture could not be made. Try a different photo.'; return; }
          const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
          $('note').textContent = 'Saved ' + name + ' (' + gcv.width + ' by ' + gcv.height + (tr ? ', PNG with see-through areas)' : ', JPEG, under YouTube\u2019s 2 MB thumbnail limit)') + '.';
        }, tr ? 'image/png' : 'image/jpeg', .92);
      } catch (err) { $('note').textContent = 'That picture could not be made. Try a different photo.'; }
      render(false);
    });
    document.querySelectorAll('[data-gm-copy]').forEach(b => b.addEventListener('click', () => copyText($(b.getAttribute('data-gm-copy')).value, 'Copied')));
    syncControls(); loadPhoto($('site').value); render(false); texts();
    if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('40px Anton'), document.fonts.load('20px "Special Elite"'), document.fonts.load('30px "Permanent Marker"')]).then(redraw, () => {});
  }
  return { wire, COLORS };
})();

function renderGraphicsMaker() {
  clearPageBg(); S.view = 'graphics'; renderChrome();
  const head = '<button class="back" data-nav="vault">' + I.back + 'Settings</button><header class="vh"><h1 class="page-h" style="padding:0;margin:0"><b>Graphics maker</b></h1><button class="round" data-nav="vault" aria-label="Settings">' + I.gear + '</button></header>';
  const photos = (SITE.photos || []).map((n, i) => `<option value="/photos/${esc(n)}.jpg"${n === 'p13' ? ' selected' : ''}>Site photo ${i + 1}</option>`).join('');
  $('#main').innerHTML = `<div class="wrap studio shoppg gmpg">${head}
    <p class="cs">Road to 100 Shows flyers for YouTube and Instagram Reels: thumbnails, title cards, name cards, lower thirds and backgrounds. Made on this device, nothing is uploaded.</p>
    <div class="gmgrid"><div class="gmctl">
      <label class="sf">What to make<select class="field" id="gm_type"><option value="thumb">Thumbnail / cover (with your photo)</option><option value="title">Title card</option><option value="name">Name card</option><option value="lower">Lower third</option><option value="bg">Background only</option></select></label>
      <label class="sf">Size<select class="field" id="gm_fmt"><option value="yt">YouTube (16:9)</option><option value="reel">Instagram Reel cover (9:16)</option></select></label>
      <div class="sf2"><label class="sf">Show number<input class="field" id="gm_ep" inputmode="numeric" maxlength="3" value="1"></label><label class="sf">City<input class="field" id="gm_city" maxlength="30" value="Nashville"></label></div>
      <div class="sf2"><label class="sf">Venue<input class="field" id="gm_venue" maxlength="40" placeholder="The Venue"></label><label class="sf">Date<input class="field" id="gm_date" maxlength="24" placeholder="Dec 20, 2026"></label></div>
      <label class="sf">Red note on the flyer (optional, short)<input class="field" id="gm_hook" maxlength="24" placeholder="first full band set"></label>
      <div class="sf2"><label class="sf">Name card or lower third: name<input class="field" id="gm_name" maxlength="30" value="Nicólas Soul"></label><label class="sf">Role / line<input class="field" id="gm_role" maxlength="50" value="Rapper · Heal hop · Nashville"></label></div>
      <label class="sf">Photo<select class="field" id="gm_site">${photos}</select></label>
      <label class="sf">Or add a photo from this device<input class="field" id="gm_photo" type="file" accept="image/*"></label>
      <label class="sf" id="gm_lookWrap">Photo look<select class="field" id="gm_look"><option value="photo">Full colour (easiest to see)</option><option value="dots">Halftone dots (poster look)</option></select></label>
      <label class="gmchk"><input type="checkbox" id="gm_trans"> See-through background (for laying over video)</label>
      <label class="gmchk" id="gm_guideWrap" hidden><input type="checkbox" id="gm_guide"> Show the Instagram grid crop guide (not saved)</label>
    </div>
    <div class="gmprev"><canvas id="gm_cv" aria-label="Preview of the graphic"></canvas>
      <div class="save"><button type="button" class="pill main" id="gm_make">${I.dl}Download the image</button><span class="st" id="gm_note" role="status" aria-live="polite"></span></div></div></div>
    <h2 class="vsub">Title and description</h2>
    <label class="sf">YouTube title<textarea class="field" id="gm_ttl" rows="2" readonly></textarea></label>
    <div class="save"><button type="button" class="pill soft" data-gm-copy="ttl">Copy title</button></div>
    <label class="sf">YouTube description<textarea class="field" id="gm_desc" rows="10" readonly></textarea></label>
    <div class="save"><button type="button" class="pill soft" data-gm-copy="desc">Copy description</button><span class="st" id="gm_toast" role="status" aria-live="polite"></span></div>
    <h2 class="vsub">Colours</h2><div class="gmsw">${GM.COLORS.map(c => `<span class="gmsw1"><i style="background:${c[1]}"></i><b>${esc(c[0])}</b><code>${c[1]}</code></span>`).join('')}</div>
  </div>`;
  GM.wire();
}
