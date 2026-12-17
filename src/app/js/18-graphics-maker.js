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
  function stampImg(ep, col, nsc) {
    var S = 420, oc = document.createElement('canvas'); oc.width = oc.height = S; var o = oc.getContext('2d');
    o.strokeStyle = col; o.fillStyle = col; o.textAlign = 'center'; o.textBaseline = 'alphabetic';
    o.lineWidth = 14; o.beginPath(); o.arc(S / 2, S / 2, 196, 0, Math.PI * 2); o.stroke();
    o.lineWidth = 5; o.beginPath(); o.arc(S / 2, S / 2, 170, 0, Math.PI * 2); o.stroke();
    o.font = '64px ' + F.A; o.fillText('SHOW', S / 2, 112);
    var ns = fit(o, ep, 250, 210, F.A) * nsc; o.font = ns + 'px ' + F.A; o.fillText(ep, S / 2, 288);
    o.font = '56px ' + F.A; o.fillText('OF 100', S / 2, 352);
    var r = rngOf(99), i; o.globalCompositeOperation = 'destination-out';
    for (i = 0; i < 280; i++) { o.beginPath(); o.arc(r() * S, r() * S, .8 + r() * 3.2, 0, Math.PI * 2); o.fill(); }
    return oc;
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

  /* ---------- layers: every piece is its own object (move, resize, rotate, hide, order) ---------- */
  var mctx = document.createElement('canvas').getContext('2d');
  var layers = [], sel = null, ov = {}, undo = [], curKey = '', wallCache = null, stampCache = {}, drag = null;
  function loadSaved() { try { return JSON.parse(localStorage.getItem('sv_gm_layout_v1') || '{}') || {}; } catch (e) { return {}; } }
  function storeSaved(o) { try { localStorage.setItem('sv_gm_layout_v1', JSON.stringify(o)); return true; } catch (e) { return false; } }
  var saved = loadSaved();
  function mk(id, label, w, h, draw, pos) { return { id: id, label: label, w: w, h: h, draw: draw, x: pos.x, y: pos.y, rot: pos.rot || 0, s: pos.s || 1 }; }
  function toWorld(f, lx, ly, lrot) {
    var co = Math.cos(f.rot), si = Math.sin(f.rot);
    return { x: f.x + f.s * (lx * co - ly * si), y: f.y + f.s * (lx * si + ly * co), rot: f.rot + (lrot || 0), s: f.s };
  }
  // A text piece. (ax, ay) is where the text sits in its flyer: align = left/center/right, ay = the baseline (or the middle of the letters when o.mid).
  function tl(f, id, label, text, size, fam, fill, align, ax, ay, o) {
    var o1 = ov[id] || {}; if (typeof o1.txt === 'string' && o1.txt.trim()) text = o1.txt;
    if (!text || !String(text).trim()) return null;
    o = o || {}; mctx.font = size + 'px ' + fam;
    var ls = o1.ls || 0, col = o1.col || fill, chars = Array.from(text);
    var widths = ls ? chars.map(function (ch) { return mctx.measureText(ch).width; }) : null;
    var m = mctx.measureText(text), w = ls ? widths.reduce(function (a, b) { return a + b; }, 0) + ls * (chars.length - 1) : m.width;
    var asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent, pad = o.pad || 0;
    var cx = align === 'left' ? ax + w / 2 : align === 'right' ? ax - w / 2 : ax, cy = o.mid ? ay : ay + (desc - asc) / 2;
    function put(c, x, y, stroke) {
      if (!ls) { if (stroke) c.strokeText(text, x, y); else c.fillText(text, x, y); return; }
      chars.forEach(function (ch, i) { if (stroke) c.strokeText(ch, x, y); else c.fillText(ch, x, y); x += widths[i] + ls; });
    }
    var L = mk(id, label, w + pad * 2, asc + desc + pad * 2, function (c) {
      c.font = size + 'px ' + fam; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      var x = -w / 2, y = (asc - desc) / 2;
      if (o.shadow) { c.fillStyle = o.shadow[0]; put(c, x + o.shadow[1], y + o.shadow[1]); }
      if (o.stroke) { c.lineJoin = 'round'; c.lineWidth = o.stroke[1]; c.strokeStyle = o.stroke[0]; put(c, x, y, true); }
      c.fillStyle = col; put(c, x, y);
    }, toWorld(f, cx, cy, o.rot));
    L.isText = true; L.fill = col; L.pad = pad; L.text = text; return L;
  }
  function pl(f, id, label, w, h, color, seed, jag, ax, ay, rot) {
    return mk(id, label, w, h, function (c) { paper(c, 0, 0, w, h, 0, color, seed, jag, null, null); }, toWorld(f, ax, ay, rot));
  }
  function tp(f, id, ax, ay, rot) { return mk(id, 'Tape', 120, 34, function (c) { tape(c, 0, 0, 0, 120); }, toWorld(f, ax, ay, rot)); }
  function st(id, size, ep, pos) {
    var o1 = ov[id] || {}, col = o1.col || PAL.red, nsc = Math.min(1.4, Math.max(.4, o1.ns || 1));
    var L = mk(id, 'Show stamp (the show number)', size, size, function (c) { c.globalAlpha = .95; c.drawImage(stampImgC(ep, col, nsc), -size / 2, -size / 2, size, size); }, pos);
    L.isStamp = true; L.fill = col; return L;
  }
  function stampImgC(ep, col, nsc) {
    var k = ep + '|' + col + '|' + nsc + (document.fonts && document.fonts.check('20px Anton') ? 'a' : 'x');
    if (!stampCache[k] && Object.keys(stampCache).length > 24) Object.keys(stampCache).forEach(function (x) { delete stampCache[x]; });
    return stampCache[k] || (stampCache[k] = stampImg(ep, col, nsc));
  }
  function photoSet() { var p = ov._photo || {}; return { z: p.z || 1, x: typeof p.x === 'number' ? p.x : 0, y: typeof p.y === 'number' ? p.y : -.3 }; }
  // The photo cropped to the frame, with the zoom and position from the sliders
  function cropPhoto(w, h) {
    var oc = document.createElement('canvas'); oc.width = w; oc.height = h; var o = oc.getContext('2d');
    if (photoImg) {
      var ps = photoSet(), sc = Math.max(w / photoImg.width, h / photoImg.height) * ps.z, iw = photoImg.width * sc, ih = photoImg.height * sc;
      o.drawImage(photoImg, -(iw - w) * (.5 + ps.x / 2), -(ih - h) * (.5 + ps.y / 2), iw, ih);
    } else { o.fillStyle = '#555'; o.fillRect(0, 0, w, h); o.fillStyle = '#eee'; o.font = '40px ' + F.A; o.textAlign = 'center'; o.fillText('YOUR PHOTO', w / 2, h / 2); }
    return oc;
  }
  function titleLayers(f, d) {
    var rs = fit(mctx, 'ROAD TO', 640, 136, F.A), s2 = fit(mctx, '100', 300, 180, F.A), cs = fit(mctx, d.city, 600, 46, F.A);
    var L = [
      pl(f, 't_paper', 'Flyer paper', 760, 620, PAL.paper, 11, 12, 0, 0, 0),
      tl(f, 't_presents', '“Nicólas Soul presents”', 'NICÓLAS SOUL PRESENTS', 26, F.T, '#111', 'left', -340, -268),
      tl(f, 't_road', '“ROAD TO”', 'ROAD TO', rs, F.A, '#111', 'left', -338, -108),
      tl(f, 't_100', 'The 100', '100', s2, F.A, PAL.gold, 'left', -334, 92, { shadow: [PAL.red, 10], stroke: ['#111', 12], pad: 14 }),
      mk('t_bar', 'Black SHOWS bar', 700, 70, function (c) { c.fillStyle = '#111'; c.fillRect(-350, -35, 700, 70); }, toWorld(f, 0, 143, 0)),
      tl(f, 't_shows', '“SHOWS”', 'SHOWS', 60, F.A, PAL.paper, 'left', -326, 161),
      tl(f, 't_voyage', '“A heal hop voyage”', 'A HEAL HOP VOYAGE', 22, F.T, PAL.paper, 'right', 336, 154),
      mk('t_strip', 'Gold city strip', 660, 66, function (c) { torn(c, -330, -33, 660, 66, 8, 3); c.fillStyle = PAL.gold; c.fill(); }, toWorld(f, 0, 231, .02)),
      tl(f, 't_city', 'City', d.city, cs, F.A, '#111', 'center', 0, 231, { mid: true, rot: .02 }),
      tl(f, 't_sub', 'Venue and date', d.sub, fit(mctx, d.sub || ' ', 640, 24, F.T), F.T, '#111', 'center', 0, 288, { mid: true }),
      tl(f, 't_hook', 'Red note', d.hook, fit(mctx, d.hook || ' ', 230, 34, F.M), F.M, PAL.red, 'center', 225, -190, { mid: true, rot: -.06 }),
      st('t_stamp', 210, d.ep, toWorld(f, 122, 4, -.2)),
      tp(f, 't_tape', 380 - 70, -310 + 8, .5)
    ];
    return L;
  }
  function photoLayers(f, d) {
    var fs = fit(mctx, d.name, 380, 64, F.A);
    return [
      pl(f, 'p_paper', 'Photo flyer paper', 440, 560, PAL.gold, 31, 10, 0, 0, 0),
      mk('p_photo', 'Your photo', 386, 398, function (c) {
        var cr = cropPhoto(380, 392);
        if ($('look').value === 'dots') halftone(c, cr, -190, -196, 380, 392, 7, '#111'); else c.drawImage(cr, -190, -196);
        c.strokeStyle = '#111'; c.lineWidth = 6; c.strokeRect(-190, -196, 380, 392);
      }, toWorld(f, 0, -54, 0)),
      tl(f, 'p_name', 'Name under photo', d.name, fs, F.A, '#111', 'center', 0, 222),
      tl(f, 'p_sub', '“Heal hop · live on the road”', 'HEAL HOP · LIVE ON THE ROAD', 23, F.T, '#111', 'center', 0, 262),
      tp(f, 'p_tape1', -220 + 56, -280 + 8, -.6), tp(f, 'p_tape2', 220 - 56, -280 + 8, .6)
    ];
  }
  function nameLayers(f, d) {
    var fs = fit(mctx, d.name, 790, 190, F.A);
    return [
      pl(f, 'n_paper', 'Name card paper', 900, 380, PAL.paper, 51, 12, 0, 0, 0),
      tl(f, 'n_head', 'Top line', 'ROAD TO 100 SHOWS · SHOW ' + d.ep + ' OF 100', 26, F.T, '#111', 'left', -400, -128),
      tl(f, 'n_name', 'Name', d.name, fs, F.A, '#111', 'left', -402, 48),
      mk('n_line', 'Red underline', 600, 40, function (c) { c.strokeStyle = PAL.red; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(-295, 10); c.quadraticCurveTo(-15, -10, 295, 6); c.stroke(); }, toWorld(f, -105, 68, 0)),
      tl(f, 'n_role', 'Role line', d.role, fit(mctx, d.role || ' ', 790, 38, F.T), F.T, '#111', 'left', -400, 140),
      st('n_stamp', 190, d.ep, toWorld(f, 380, 170, -.25)),
      tp(f, 'n_tape1', -380, -184, -.5), tp(f, 'n_tape2', 380, -184, .5)
    ];
  }
  function lowerLayers(x, y, s, wMain, d) {
    var h = 92 * s, bx = x + 64 * s, rw = wMain * .86, w0 = wMain / s, w0r = rw / s;
    var f1 = { x: bx + wMain / 2, y: y + h / 2, rot: -.012, s: s }, f2 = { x: bx + rw / 2 + 18 * s, y: y + h + 26 * s, rot: .008, s: s };
    var nfs = fit(mctx, d.name, w0 - 120, 62, F.A), rfs = fit(mctx, d.role || ' ', w0r - 90, 26, F.T);
    return [
      pl(f1, 'l_paper', 'Name bar', w0, 92, PAL.gold, 41, 7, 0, 0, 0),
      tl(f1, 'l_name', 'Name', d.name, nfs, F.A, '#111', 'left', -w0 / 2 + 84, nfs * .34),
      pl(f2, 'l_role_paper', 'Dark role bar', w0r, 56, '#141210', 43, 6, 0, 0, 0),
      tl(f2, 'l_role', 'Role line', d.role, rfs, F.T, PAL.paper, 'left', -w0r / 2 + 84, rfs * .34),
      st('l_stamp', 150, d.ep, { x: x + 60 * s, y: y + h / 2 + 18 * s, rot: -.2, s: s })
    ];
  }
  function flagLayer(x, y, w) { return mk('flag', 'Flag tape', w, 47, function (c) { flagTape(c, 0, 0, w, 0); }, { x: x, y: y, rot: -.012, s: 1 }); }
  function build(type, fmt, d, tr, DW, DH) {
    var yt = fmt === 'yt', L = [];
    if (type === 'thumb') {
      if (yt) { L = L.concat(titleLayers({ x: 410, y: 360, rot: -.03, s: 1 }, d), photoLayers({ x: 988, y: 345, rot: .035, s: 1 }, d)); if (!tr) L.push(flagLayer(640, 700, 1500)); }
      else { L = L.concat(titleLayers({ x: 540, y: 520, rot: -.025, s: 1.2 }, d), photoLayers({ x: 540, y: 1400, rot: .03, s: 1.45 }, d)); if (!tr) L.push(flagLayer(540, 1868, 1300)); }
    } else if (type === 'title') {
      if (yt) { L = titleLayers({ x: 640, y: 355, rot: -.02, s: 1.08 }, d); if (!tr) L.push(flagLayer(640, 700, 1500)); }
      else { L = titleLayers({ x: 540, y: 930, rot: -.02, s: 1.3 }, d); if (!tr) L.push(flagLayer(540, 1868, 1300)); }
    } else if (type === 'name') {
      L = nameLayers(yt ? { x: 640, y: 350, rot: -.02, s: 1 } : { x: 540, y: 960, rot: -.02, s: 1.1 }, d); if (!tr) L.push(flagLayer(DW / 2, DH - 20, DW * 1.2));
    } else if (type === 'lower') {
      L = yt ? lowerLayers(60, 505, 1, 700, d) : lowerLayers(40, 1390, 1.4, 900, d);
    } else if (!tr) L.push(flagLayer(DW / 2, DH - 20, DW * 1.2));
    L = L.filter(Boolean);
    L.forEach(function (l, i) {
      var o = ov[l.id] || {};
      l.i = i; l.ex = l.x + (o.dx || 0); l.ey = l.y + (o.dy || 0); l.er = l.rot + (o.dr || 0); l.es = l.s * (o.ds || 1); l.sx = o.sx || 1; l.hide = !!o.hide; l.key = i + (o.z || 0);
    });
    return L.slice().sort(function (a, b) { return a.key - b.key || a.i - b.i; });
  }
  function layerById(id) { for (var i = 0; i < layers.length; i++) if (layers[i].id === id) return layers[i]; return null; }
  function dispScale() { return (gcv && gcv.clientWidth ? gcv.clientWidth : 500) / view.DW; }
  function corners(l) {
    var ds = dispScale(), hw = Math.max(l.w * l.sx, 30) / 2 + 6 / ds / l.es, hh = Math.max(l.h, 30) / 2 + 6 / ds / l.es, co = Math.cos(l.er), si = Math.sin(l.er);
    function w(lx, ly) { return { x: l.ex + l.es * (lx * co - ly * si), y: l.ey + l.es * (lx * si + ly * co) }; }
    return { hw: hw, hh: hh, c: [w(-hw, -hh), w(hw, -hh), w(hw, hh), w(-hw, hh)], rot: { x: l.ex + Math.sin(l.er) * (l.es * hh + 42 / ds), y: l.ey - Math.cos(l.er) * (l.es * hh + 42 / ds) } };
  }
  function hitLayer(p) {
    for (var i = layers.length - 1; i >= 0; i--) {
      var l = layers[i]; if (l.hide) continue;
      var dx = p.x - l.ex, dy = p.y - l.ey, co = Math.cos(-l.er), si = Math.sin(-l.er), lx = (dx * co - dy * si) / l.es, ly = (dx * si + dy * co) / l.es;
      if (Math.abs(lx) <= Math.max(l.w * l.sx, 30) / 2 && Math.abs(ly) <= Math.max(l.h, 30) / 2) return l;
    }
    return null;
  }
  function drawHandles(c, l) {
    var ds = dispScale(), g = corners(l), i;
    c.save(); c.lineJoin = 'round';
    c.beginPath(); g.c.forEach(function (q, k) { if (k) c.lineTo(q.x, q.y); else c.moveTo(q.x, q.y); }); c.closePath();
    c.lineWidth = 5 / ds; c.strokeStyle = 'rgba(0,0,0,.75)'; c.stroke(); c.lineWidth = 2.5 / ds; c.setLineDash([10 / ds, 7 / ds]); c.strokeStyle = '#fff'; c.stroke(); c.setLineDash([]);
    var top = { x: (g.c[0].x + g.c[1].x) / 2, y: (g.c[0].y + g.c[1].y) / 2 };
    c.beginPath(); c.moveTo(top.x, top.y); c.lineTo(g.rot.x, g.rot.y); c.lineWidth = 2.5 / ds; c.strokeStyle = '#fff'; c.stroke();
    var r = 9 / ds;
    for (i = 0; i < 4; i++) { c.fillStyle = '#f4b13d'; c.strokeStyle = '#111'; c.lineWidth = 2.5 / ds; c.beginPath(); c.rect(g.c[i].x - r, g.c[i].y - r, r * 2, r * 2); c.fill(); c.stroke(); }
    c.beginPath(); c.arc(g.rot.x, g.rot.y, r * 1.15, 0, Math.PI * 2); c.fillStyle = '#b3231b'; c.fill(); c.stroke();
    c.restore();
  }
  function wallFor(DW, DH, S, clear) {
    var key = [DW, DH, S, clear].join('/');
    if (wallCache && wallCache.key === key) return wallCache.cv;
    var cv = document.createElement('canvas'); cv.width = DW * S; cv.height = DH * S; var c = cv.getContext('2d'); c.setTransform(S, 0, 0, S, 0, 0); wall(c, DW, DH, clear);
    wallCache = { key: key, cv: cv }; return cv;
  }
  /* ---------- scene ---------- */
  function render(forExport) {
    var type = $('type').value, fmt = $('fmt').value, yt = fmt === 'yt', tr = $('trans').checked;
    var DW = yt ? 1280 : 1080, DH = yt ? 720 : 1920, S = (yt && type !== 'thumb') ? 1.5 : 1;
    if (gcv.width !== DW * S || gcv.height !== DH * S) { gcv.width = DW * S; gcv.height = DH * S; }
    view = { DW: DW, DH: DH, S: S };
    gcv.classList.toggle('checker', tr);
    var c = gcv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, gcv.width, gcv.height);
    var ep = String($('ep').value || '').replace(/[^0-9]/g, '').slice(0, 3) || '1';
    var d = {
      ep: ep, city: ($('city').value || 'YOUR CITY').toUpperCase(),
      sub: [$('venue').value, $('date').value].filter(Boolean).join('  ·  ').toUpperCase(),
      hook: $('hook').value.trim(), name: ($('name').value || 'NICÓLAS SOUL').toUpperCase(), role: $('role').value || ''
    };
    var clear = (type === 'title' || type === 'name' || type === 'bg');
    if (!tr) c.drawImage(wallFor(DW, DH, S, clear), 0, 0);
    layers = build(type, fmt, d, tr, DW, DH);
    if (sel && !layerById(sel)) sel = null;
    c.setTransform(S, 0, 0, S, 0, 0);
    layers.forEach(function (l) {
      if (l.hide) return;
      c.save(); c.translate(l.ex, l.ey); c.rotate(l.er); c.scale(l.es * l.sx, l.es); l.draw(c); c.restore();
    });
    if (!forExport && sel) drawHandles(c, layerById(sel));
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
  function redraw() { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; if (!gcv || !gcv.isConnected) return; render(false); texts(); refreshPick(); }); }
  function key() { return $('type').value + ':' + $('fmt').value; }
  function loadKey() {
    var k = key(); if (k === curKey) return; curKey = k;
    ov = saved[k] ? JSON.parse(JSON.stringify(saved[k])) : {}; sel = null; undo = []; syncPhotoSliders(); syncTouch();
  }
  function syncPhotoSliders() { var p = photoSet(); $('pz').value = p.z; $('px').value = p.x; $('py').value = p.y; }
  function syncTouch() { gcv.style.touchAction = sel ? 'none' : 'pan-y'; $('tools').hidden = !sel; $('done').hidden = !sel; }
  function hex6(c) { c = String(c || '#111111'); if (/^#[0-9a-f]{3}$/i.test(c)) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]; return /^#[0-9a-f]{6}$/i.test(c) ? c : '#111111'; }
  function syncToolValues() {
    var l = sel && layerById(sel); if (!l) return; var o = ov[sel] || {}; $('selname').textContent = l.label;
    $('sx').value = o.sx || 1; $('ls').value = o.ls || 0; $('col').value = hex6(l.fill);
    document.querySelectorAll('[data-gm-textonly]').forEach(function (e) { e.hidden = !l.isText; });
    document.querySelectorAll('[data-gm-colour]').forEach(function (e) { e.hidden = !(l.isText || l.isStamp); });
    document.querySelectorAll('[data-gm-stamponly]').forEach(function (e) { e.hidden = !l.isStamp; });
    if (document.activeElement !== $('txt')) $('txt').value = l.isText ? l.text : ''; $('ns').value = o.ns || 1;
    $('match').innerHTML = '<option value="">Choose a piece…</option>' + layers.filter(function (x) { return x.id !== sel; }).reverse().map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.label) + '</option>'; }).join('');
  }
  function pushUndo() { undo.push(JSON.stringify(ov)); if (undo.length > 40) undo.shift(); }
  function setOv(id, fn) { var o = ov[id] || (ov[id] = {}); fn(o); redraw(); }
  function select(id) { sel = id; syncTouch(); redraw(); setTimeout(syncToolValues, 0); }
  var pickSig = '';
  function refreshPick() {
    var sig = layers.map(l => l.id + (l.hide ? 'h' : '')).join('|') + '|' + sel; if (sig === pickSig) return; pickSig = sig;
    var pk = $('pick'); pk.innerHTML = '<option value="">Tap a piece on the picture, or choose one here</option>' + layers.slice().reverse().map(l => `<option value="${esc(l.id)}"${l.id === sel ? ' selected' : ''}>${esc(l.label)}${l.hide ? ' (removed)' : ''}</option>`).join('');
    var l = sel && layerById(sel); $('hide').textContent = l && l.hide ? 'Bring back' : 'Remove'; if (l) $('selname').textContent = l.label;
  }
  function pointer(e) { var r = gcv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * view.DW, y: (e.clientY - r.top) / r.height * view.DH }; }
  function onDown(e) {
    var p = pointer(e), ds = dispScale(), l = sel && layerById(sel), mode = null, i;
    if (l) {
      var g = corners(l);
      if (Math.hypot(p.x - g.rot.x, p.y - g.rot.y) < 26 / ds) mode = 'rot';
      else for (i = 0; i < 4; i++) if (Math.hypot(p.x - g.c[i].x, p.y - g.c[i].y) < 22 / ds) mode = 'scale';
    }
    if (!mode) { var h = hitLayer(p); if (!h) { if (sel) { sel = null; syncTouch(); redraw(); } return; } if (h.id !== sel) { sel = h.id; syncTouch(); setTimeout(syncToolValues, 0); } l = h; mode = 'move'; }
    e.preventDefault(); try { gcv.setPointerCapture(e.pointerId); } catch (x) {}
    var o = ov[l.id] || {};
    drag = { mode: mode, id: l.id, p0: p, cx: l.ex, cy: l.ey, dx: o.dx || 0, dy: o.dy || 0, ds: o.ds || 1, dr: o.dr || 0, d0: Math.hypot(p.x - l.ex, p.y - l.ey) || 1, a0: Math.atan2(p.y - l.ey, p.x - l.ex), moved: false };
    redraw();
  }
  function onMove(e) {
    if (!drag) return; var p = pointer(e);
    if (!drag.moved) { if (Math.hypot(p.x - drag.p0.x, p.y - drag.p0.y) < 3 / dispScale()) return; drag.moved = true; pushUndo(); }
    setOv(drag.id, function (o) {
      if (drag.mode === 'move') { o.dx = drag.dx + p.x - drag.p0.x; o.dy = drag.dy + p.y - drag.p0.y; }
      else if (drag.mode === 'scale') o.ds = Math.min(8, Math.max(.1, drag.ds * Math.hypot(p.x - drag.cx, p.y - drag.cy) / drag.d0));
      else o.dr = drag.dr + (Math.atan2(p.y - drag.cy, p.x - drag.cx) - drag.a0);
    });
  }
  function onUp() { drag = null; }
  function tool(fn) { if (!sel) return; pushUndo(); setOv(sel, fn); }
  function loadPhoto(src) { const im = new Image(); im.onload = () => { photoImg = im; redraw(); }; im.onerror = () => { photoImg = null; redraw(); }; im.src = src; }
  function copyText(text, msg) {
    const t = $('toast'); const done = ok => { t.textContent = ok ? msg : 'Select the text and copy it by hand.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => done(true), () => done(false)); else done(false);
  }
  function syncControls() { $('guideWrap').hidden = $('fmt').value !== 'reel'; $('lookWrap').hidden = $('type').value !== 'thumb'; }
  function wire() {
    gcv = $('cv'); addFonts(); curKey = ''; ov = {}; sel = null; undo = []; pickSig = '';
    ['ep', 'city', 'venue', 'date', 'hook', 'name', 'role'].forEach(id => $(id).addEventListener('input', redraw));
    ['type', 'fmt', 'trans', 'guide', 'look'].forEach(id => $(id).addEventListener('change', () => { if (id === 'type') $('trans').checked = ($('type').value === 'lower'); if (id === 'type' || id === 'fmt') loadKey(); syncControls(); redraw(); }));
    gcv.addEventListener('pointerdown', onDown); gcv.addEventListener('pointermove', onMove); gcv.addEventListener('pointerup', onUp); gcv.addEventListener('pointercancel', onUp);
    $('pick').addEventListener('change', () => select($('pick').value || null));
    $('done').addEventListener('click', () => { sel = null; syncTouch(); redraw(); });
    document.querySelectorAll('[data-gm-nudge]').forEach(b => b.addEventListener('click', () => { const v = b.dataset.gmNudge.split(',').map(Number); tool(o => { o.dx = (o.dx || 0) + v[0]; o.dy = (o.dy || 0) + v[1]; }); }));
    document.querySelectorAll('[data-gm-size]').forEach(b => b.addEventListener('click', () => tool(o => { o.ds = Math.min(8, Math.max(.1, (o.ds || 1) * Number(b.dataset.gmSize))); })));
    document.querySelectorAll('[data-gm-turn]').forEach(b => b.addEventListener('click', () => tool(o => { o.dr = (o.dr || 0) + Number(b.dataset.gmTurn) * Math.PI / 180; })));
    $('txt').addEventListener('focus', pushUndo);
    $('txt').addEventListener('input', () => { if (!sel) return; const v = $('txt').value; setOv(sel, o => { if (v.trim()) { o.txt = v; o.hide = false; } else { delete o.txt; o.hide = true; } }); });
    $('ns').addEventListener('pointerdown', pushUndo); $('ns').addEventListener('input', () => { if (sel) setOv(sel, o => { o.ns = Number($('ns').value); }); });
    ['sx', 'ls', 'col'].forEach(id => { $(id).addEventListener('pointerdown', pushUndo); $(id).addEventListener('input', () => { if (!sel) return; setOv(sel, o => { if (id === 'sx') o.sx = Number($('sx').value); else if (id === 'ls') o.ls = Number($('ls').value); else o.col = $('col').value; }); }); });
    $('colreset').addEventListener('click', () => { if (!sel) return; pushUndo(); setOv(sel, o => { delete o.col; }); setTimeout(syncToolValues, 30); });
    $('match').addEventListener('change', () => {
      const t = layerById($('match').value), l = sel && layerById(sel); if (!t || !l) return;
      pushUndo(); const tw = (t.w - 2 * (t.pad || 0)) * t.sx * t.es, sx = Math.min(3, Math.max(.3, tw / ((l.w - 2 * (l.pad || 0)) * l.es)));
      setOv(sel, o => { o.sx = sx; o.dx = (o.dx || 0) + (t.ex - l.ex); });
      $('match').value = ''; setTimeout(syncToolValues, 30);
    });
    $('fwd').addEventListener('click', () => tool(o => { o.z = (o.z || 0) + 1.5; }));
    $('back').addEventListener('click', () => tool(o => { o.z = (o.z || 0) - 1.5; }));
    $('hide').addEventListener('click', () => tool(o => { o.hide = !o.hide; }));
    $('resetone').addEventListener('click', () => { if (!sel) return; pushUndo(); delete ov[sel]; redraw(); setTimeout(syncToolValues, 30); });
    $('undo').addEventListener('click', () => { if (!undo.length) { $('note').textContent = 'Nothing to undo.'; return; } ov = JSON.parse(undo.pop()); syncPhotoSliders(); redraw(); setTimeout(syncToolValues, 0); });
    $('resetall').addEventListener('click', () => { pushUndo(); ov = saved[key()] ? JSON.parse(JSON.stringify(saved[key()])) : {}; sel = null; syncPhotoSliders(); syncTouch(); redraw(); $('note').textContent = saved[key()] ? 'Back to your saved layout.' : 'Back to the original template.'; });
    $('savedef').addEventListener('click', () => { saved[key()] = JSON.parse(JSON.stringify(ov)); $('note').textContent = storeSaved(saved) ? 'Saved. This layout is now the starting point for this kind and size on this device.' : 'This browser would not save it (private window?).'; });
    $('forget').addEventListener('click', () => { delete saved[key()]; storeSaved(saved); pushUndo(); ov = {}; sel = null; syncPhotoSliders(); syncTouch(); redraw(); $('note').textContent = 'Forgot the saved layout. This is the original template again.'; });
    ['pz', 'px', 'py'].forEach(id => $(id).addEventListener('input', () => { ov._photo = { z: Number($('pz').value), x: Number($('px').value), y: Number($('py').value) }; redraw(); }));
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
    loadKey(); syncControls(); loadPhoto($('site').value); render(false); texts(); refreshPick();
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
    <div class="gmgrid"><div class="gmctl"><section class="gmbox"><h3>What to make</h3>
      <label class="sf">Kind<select class="field" id="gm_type"><option value="thumb">Thumbnail / cover (with your photo)</option><option value="title">Title card</option><option value="name">Name card</option><option value="lower">Lower third</option><option value="bg">Background only</option></select></label>
      <label class="sf">Size<select class="field" id="gm_fmt"><option value="yt">YouTube (16:9)</option><option value="reel">Instagram Reel cover (9:16)</option></select></label>
      </section><section class="gmbox"><h3>Words</h3><div class="sf2"><label class="sf">Show number<input class="field" id="gm_ep" inputmode="numeric" maxlength="3" value="1"></label><label class="sf">City<input class="field" id="gm_city" maxlength="30" value="Nashville"></label></div>
      <div class="sf2"><label class="sf">Venue<input class="field" id="gm_venue" maxlength="40" placeholder="The Venue"></label><label class="sf">Date<input class="field" id="gm_date" maxlength="24" placeholder="Dec 20, 2026"></label></div>
      <label class="sf">Red note (optional)<input class="field" id="gm_hook" maxlength="24" placeholder="first full band set"></label>
      <div class="sf2"><label class="sf">Name (name and lower cards)<input class="field" id="gm_name" maxlength="30" value="Nicólas Soul"></label><label class="sf">Role / line<input class="field" id="gm_role" maxlength="50" value="Rapper · Heal hop · Nashville"></label></div>
      </section><section class="gmbox"><h3>Photo</h3><label class="sf">Site photo<select class="field" id="gm_site">${photos}</select></label>
      <label class="sf">Or use a photo from this device<input class="field" id="gm_photo" type="file" accept="image/*"></label>
      <label class="sf" id="gm_lookWrap">Photo look<select class="field" id="gm_look"><option value="photo">Full colour (easiest to see)</option><option value="dots">Halftone dots (poster look)</option></select></label>
      <label class="gmchk"><input type="checkbox" id="gm_trans"> See-through background (for laying over video)</label>
      <label class="gmchk" id="gm_guideWrap" hidden><input type="checkbox" id="gm_guide"> Show the Instagram grid crop guide (not saved)</label>
    </section></div>
    <div class="gmprev"><canvas id="gm_cv" aria-label="Preview of the graphic"></canvas><div class="save"><button type="button" class="pill main" id="gm_make">${I.dl}Download the image</button><span class="st" id="gm_note" role="status" aria-live="polite"></span></div>
      <p class="cs gmhelp">Tap a piece to edit it. Drag to move, gold corners resize, the red dot turns it.</p>
      <label class="sf">Piece<select class="field" id="gm_pick"></select></label>
      <div id="gm_tools" class="gmcard" hidden>
        <div class="gmhead"><b id="gm_selname">Piece</b><button type="button" class="gmlink" id="gm_resetone">Reset piece</button></div>
        <div class="gmgrp"><span>Move</span><div class="gmseg"><button type="button" data-gm-nudge="-10,0" aria-label="Left">◀</button><button type="button" data-gm-nudge="0,-10" aria-label="Up">▲</button><button type="button" data-gm-nudge="0,10" aria-label="Down">▼</button><button type="button" data-gm-nudge="10,0" aria-label="Right">▶</button></div></div>
        <div class="gmgrp"><span>Size</span><div class="gmseg"><button type="button" data-gm-size="0.9" aria-label="Smaller">−</button><button type="button" data-gm-size="1.1" aria-label="Bigger">+</button></div>
          <span>Turn</span><div class="gmseg"><button type="button" data-gm-turn="-3" aria-label="Turn left">⟲</button><button type="button" data-gm-turn="3" aria-label="Turn right">⟳</button></div></div>
        <label class="sf" data-gm-textonly>Text<input class="field" id="gm_txt" maxlength="60" placeholder="Type to change this text"></label>
        <div class="gmsl gmsel">
          <label data-gm-stamponly>Number size<input type="range" id="gm_ns" min="0.4" max="1.4" step="0.02" value="1"></label>
          <label>Width<input type="range" id="gm_sx" min="0.3" max="3" step="0.02" value="1"></label>
          <label data-gm-textonly>Spacing<input type="range" id="gm_ls" min="-6" max="60" step="1" value="0"></label>
          <label data-gm-colour>Colour<span class="gmcolrow"><input type="color" id="gm_col" value="#111111"><button type="button" class="gmlink" id="gm_colreset">Original</button></span></label>
          <label>Match width<select class="field" id="gm_match"></select></label>
        </div>
        <div class="gmgrp"><span>Order</span><div class="gmseg wide"><button type="button" id="gm_fwd">Forward</button><button type="button" id="gm_back">Back</button><button type="button" id="gm_hide">Remove</button></div></div>
      </div>
      <div class="gmbar"><button type="button" class="gmib" id="gm_undo">Undo</button><button type="button" class="gmib" id="gm_done" hidden>Done</button>
        <details class="gmmore"><summary>Layout</summary><div class="gmmenu"><button type="button" id="gm_savedef">Save as my default</button><button type="button" id="gm_resetall">Reset layout</button><button type="button" id="gm_forget">Forget my saved layout</button></div></details></div>
      <details class="gmphoto"><summary>Photo zoom and position</summary>
        <div class="gmsl"><label>Zoom<input type="range" id="gm_pz" min="1" max="3" step="0.05" value="1"></label><label>Left / right<input type="range" id="gm_px" min="-1" max="1" step="0.05" value="0"></label><label>Up / down<input type="range" id="gm_py" min="-1" max="1" step="0.05" value="-0.3"></label></div></details></div></div>
    <details class="gmfold"><summary>YouTube title and description</summary>
    <label class="sf">YouTube title<textarea class="field" id="gm_ttl" rows="2" readonly></textarea></label>
    <div class="save"><button type="button" class="pill soft" data-gm-copy="ttl">Copy title</button></div>
    <label class="sf">YouTube description<textarea class="field" id="gm_desc" rows="10" readonly></textarea></label>
    <div class="save"><button type="button" class="pill soft" data-gm-copy="desc">Copy description</button><span class="st" id="gm_toast" role="status" aria-live="polite"></span></div>
    </details><details class="gmfold"><summary>Brand colours</summary><div class="gmsw">${GM.COLORS.map(c => `<span class="gmsw1"><i style="background:${c[1]}"></i><b>${esc(c[0])}</b><code>${c[1]}</code></span>`).join('')}</div></details>
  </div>`;
  GM.wire();
}
