// ── Goofy Licenses — Multi-Line Card Geometry + Renderer ────────────────────
// The ONE place that renders any 1010×638 Goofy License card (~300dpi CR80),
// used by the live builder preview, the checkout snapshot, and Command Station
// re-prints — so preview, snapshot, and printed card NEVER drift apart.
//
// Works across ALL curated lines (G.O.A.T., Clown, Forklift…) AND future
// AI-generated layered licenses (pass a line id OR a runtime spec object):
//
//   GoofyCard.render({ line, variant, recipientName, giverName, photo, crop, orderId })
//     → Promise<HTMLCanvasElement>
//   GoofyCard.geometryFor(line)                   boxes & fields for a line
//   GoofyCard.fieldLayout(text, key, line, variant) → { text, size, x, base, font, color, align }
//   GoofyCard.nameLayout(text, key, line, variant)  back-compat alias
//   GoofyCard.qrCanvas(orderId, px, line)         just the QR, for previews
//   GoofyCard.geometry                            default (G.O.A.T.) geometry
(function (root) {
  'use strict';
  var TW = 1010, TH = 638;

  // Built-in fallback geometry for G.O.A.T. (in case line-specs.js isn't loaded).
  var DEFAULT_CARD = {
    TW: TW, TH: TH,
    PHOTO_BOX: { x: 30, y: 89, w: 324, h: 410, r: 12 },
    QR_BOX: { x: 851, y: 33, w: 128, h: 128, pad: 0, r: 0 },
    FIELDS: {
      recipient: { x: 35,  w: 321, base: 557, max: 52, font: '{size}px "Pinyon Script",cursive', color: '#202030', align: 'center', source: 'recipient' },
      giver:     { x: 383, w: 234, base: 557, max: 52, font: '{size}px "Pinyon Script",cursive', color: '#202030', align: 'center', source: 'giver', variantOnly: 'custom-giver' }
    },
    TPL: {
      'standard':     '/goofy/images/product-standard.png',
      'custom-giver': '/goofy/images/bg-custom-giver.png',
      'custom-anon':  '/goofy/images/bg-custom-anon.png'
    }
  };

  // Universal Master Geometry for AI-generated layered licenses (Process 2):
  // text-free Nano Banana 3 background + code-rendered title/stats/frame/seal/signatures/QR.
  var UNIVERSAL_LAYERED = {
    TW: TW, TH: TH,
    PHOTO_BOX: { x: 46, y: 174, w: 238, h: 290, r: 14 },
    QR_BOX: { x: 842, y: 20, w: 134, h: 134, pad: 7, r: 12, border: '#cbd5e1' },
    FIELDS: {
      name: {
        x: 416, w: 378, base: 222, max: 26,
        font: '700 {size}px "Fredoka","Inter",sans-serif',
        color: '#141724', align: 'left', source: 'recipient',
        byVariant: {
          'standard': { x: 162, w: 560, base: 222, max: 28 }
        }
      },
      recipient: {
        x: 540, w: 408, base: 563, max: 46,
        font: '{size}px "Pinyon Script",cursive',
        color: '#141c34', align: 'center', source: 'recipient',
        byVariant: {
          'custom-giver': { x: 514, w: 218, base: 563, max: 40 },
          'custom-anon':  { x: 540, w: 408, base: 563, max: 46 },
          'standard':     { x: 540, w: 408, base: 563, max: 46 }
        }
      },
      giver: {
        x: 754, w: 218, base: 563, max: 40,
        font: '{size}px "Pinyon Script",cursive',
        color: '#141c34', align: 'center', source: 'giver',
        variantOnly: 'custom-giver'
      }
    }
  };

  function resolveCard(line) {
    if (line && typeof line === 'object' && line.card) return line.card;
    if (line && typeof line === 'object' && line.PHOTO_BOX) return line;
    if (root.GOOFY_LINE_SPECS) {
      var spec = root.GOOFY_LINE_SPECS.get(line || 'goat');
      if (spec && spec.card) return spec.card;
    }
    return DEFAULT_CARD;
  }

  function resolveLineId(line) {
    if (line && typeof line === 'object' && line.id) return line.id;
    if (root.GOOFY_LINE_SPECS) return root.GOOFY_LINE_SPECS.normalize(line || 'goat');
    return String(line || 'goat').toLowerCase() === 'goofy' ? 'goat' : String(line || 'goat').toLowerCase();
  }

  function resolveField(card, key, variant) {
    var base = (card.FIELDS && card.FIELDS[key]) || DEFAULT_CARD.FIELDS.recipient;
    if (base.byVariant && variant && base.byVariant[variant]) {
      return Object.assign({}, base, base.byVariant[variant]);
    }
    return base;
  }

  function fontSpec(field, size) {
    var f = field.font || '{size}px "Pinyon Script",cursive';
    if (f.indexOf('{size}') >= 0) return f.replace('{size}', String(size));
    return size + 'px ' + f;
  }

  function loadImg(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error('Could not load ' + String(src).slice(0, 60))); };
      im.src = src;
    });
  }

  // Ensure card fonts (Pinyon Script + Fredoka for printed ID fields) are loaded.
  var fontReady = null;
  function ensureFonts() {
    if (!fontReady) {
      fontReady = new Promise(function (resolve) {
        var links = Array.prototype.slice.call(document.querySelectorAll('link[rel=stylesheet]'));
        var hasPinyon = links.some(function (l) { return /Pinyon\+Script/.test(l.href); });
        var hasFredoka = links.some(function (l) { return /Fredoka/.test(l.href); });
        var hasCinzel = links.some(function (l) { return /Cinzel/.test(l.href); });
        var loadFaces = function () {
          if (!document.fonts || !document.fonts.load) return resolve();
          Promise.all([
            document.fonts.load('52px "Pinyon Script"'),
            document.fonts.load('700 28px "Fredoka"'),
            document.fonts.load('700 32px "Cinzel"')
          ]).then(resolve, resolve);
        };
        var pending = 0;
        function addSheet(href) {
          pending++;
          var l = document.createElement('link');
          l.rel = 'stylesheet';
          l.href = href;
          l.addEventListener('load', function () { if (--pending <= 0) loadFaces(); });
          l.addEventListener('error', function () { if (--pending <= 0) loadFaces(); });
          document.head.appendChild(l);
        }
        if (!hasPinyon) addSheet('https://fonts.googleapis.com/css2?family=Pinyon+Script&display=block');
        if (!hasFredoka) addSheet('https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&display=block');
        if (!hasCinzel) addSheet('https://fonts.googleapis.com/css2?family=Cinzel:wght@700;800&display=block');
        if (pending === 0) loadFaces();
        setTimeout(loadFaces, 4000);
      });
    }
    return fontReady;
  }

  var mctx = null;
  function fieldLayout(text, key, line, variant) {
    var card = resolveCard(line);
    var f = resolveField(card, key, variant);
    var t = String(text == null ? '' : text).trim().slice(0, 36);
    if (!mctx) { mctx = document.createElement('canvas').getContext('2d'); mctx.textAlign = 'left'; }
    var s = f.max || 52, m, L, R;
    for (;;) {
      mctx.font = fontSpec(f, s);
      m = mctx.measureText(t);
      L = m.actualBoundingBoxLeft || 0;
      R = m.actualBoundingBoxRight || m.width;
      if (L + R <= f.w || s <= 14) break;
      s -= 1;
    }
    var align = f.align || 'center';
    var x = align === 'left'
      ? (f.x + L)
      : align === 'right'
        ? (f.x + f.w - R)
        : (f.x + f.w / 2 - (R - L) / 2);
    return {
      text: t,
      size: s,
      x: x,
      base: f.base,
      font: fontSpec(f, s),
      color: f.color || '#202030',
      align: align,
      source: f.source || (key === 'giver' ? 'giver' : 'recipient'),
      variantOnly: f.variantOnly || null
    };
  }

  function drawField(x, text, key, line, variant) {
    var lay = fieldLayout(text, key, line, variant);
    if (!lay.text) return;
    x.fillStyle = lay.color;
    x.textAlign = 'left';
    x.textBaseline = 'alphabetic';
    x.font = lay.font;
    x.fillText(lay.text, lay.x, lay.base);
  }

  function parseCrop(crop) {
    var c = crop;
    if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { c = null; } }
    c = c || {};
    return {
      cx: isFinite(c.cx) ? +c.cx : 0.5,
      cy: isFinite(c.cy) ? +c.cy : 0.5,
      zoom: isFinite(c.zoom) && c.zoom > 0 ? Math.max(1, +c.zoom) : 1
    };
  }

  function roundRect(x, b) {
    var r = Math.min(b.r || 0, b.w / 2, b.h / 2);
    x.beginPath();
    x.moveTo(b.x + r, b.y);
    x.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + b.h, r);
    x.arcTo(b.x + b.w, b.y + b.h, b.x, b.y + b.h, r);
    x.arcTo(b.x, b.y + b.h, b.x, b.y, r);
    x.arcTo(b.x, b.y, b.x + b.w, b.y, r);
    x.closePath();
  }

  function drawPhoto(x, img, crop, box) {
    var B = box, cr = parseCrop(crop);
    var eff = Math.max(B.w / img.width, B.h / img.height) * cr.zoom;
    var dw = img.width * eff, dh = img.height * eff;
    var mx = B.w / (2 * dw), my = B.h / (2 * dh);
    var cx = mx > 1 - mx ? 0.5 : Math.min(1 - mx, Math.max(mx, cr.cx));
    var cy = my > 1 - my ? 0.5 : Math.min(1 - my, Math.max(my, cr.cy));
    x.save();
    roundRect(x, B);
    x.clip();
    x.drawImage(img, B.x + B.w / 2 - cx * dw, B.y + B.h / 2 - cy * dh, dw, dh);
    x.restore();
  }

  function qrFor(orderId, lineId) {
    var Q = root.GOOFY_QR;
    if (typeof root.qrcode !== 'function' || !Q || !Q.licenceUrl) return null;
    var url = Q.licenceUrl(orderId, lineId);
    var qr = root.qrcode(0, 'M');
    qr.addData(url, Q.qrMode ? Q.qrMode(url) : 'Byte');
    qr.make();
    return qr;
  }

  function drawQr(x, qr, box) {
    var n = qr.getModuleCount();
    var pad = box.pad || 0;
    var r = box.r || 0;
    x.save();
    if (r > 0) {
      roundRect(x, box);
      x.fillStyle = '#ffffff';
      x.fill();
      if (box.border) {
        x.strokeStyle = box.border;
        x.lineWidth = 2;
        x.stroke();
      }
    } else {
      x.fillStyle = '#ffffff';
      x.fillRect(box.x, box.y, box.w, box.h);
    }
    var inner = box.w - pad * 2;
    var cell = inner / n;
    var bx = box.x + pad, by = box.y + pad;
    x.fillStyle = '#141826';
    for (var row = 0; row < n; row++) {
      for (var col = 0; col < n; col++) {
        if (!qr.isDark(row, col)) continue;
        var x0 = Math.round(bx + col * cell), x1 = Math.round(bx + (col + 1) * cell);
        var y0 = Math.round(by + row * cell), y1 = Math.round(by + (row + 1) * cell);
        x.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
    }
    x.restore();
  }

  function qrCanvas(orderId, px, line) {
    var lineId = resolveLineId(line);
    var card = resolveCard(line);
    var qr = qrFor(orderId, lineId);
    if (!qr) return null;
    var sz = px || 256;
    var c = document.createElement('canvas');
    c.width = c.height = sz;
    var scale = sz / (card.QR_BOX ? card.QR_BOX.w : 128);
    drawQr(c.getContext('2d'), qr, {
      x: 0, y: 0, w: sz, h: sz,
      pad: Math.round(((card.QR_BOX && card.QR_BOX.pad) || 0) * scale),
      r: Math.round(((card.QR_BOX && card.QR_BOX.r) || 0) * scale),
      border: card.QR_BOX && card.QR_BOX.border
    });
    return c;
  }

  function fitText(x, text, maxW, maxSize, minSize, fontTpl) {
    var s = maxSize;
    var t = String(text == null ? '' : text).trim();
    while (s > minSize) {
      x.font = fontTpl.replace('{size}', String(s));
      if (x.measureText(t).width <= maxW) break;
      s -= 1;
    }
    x.font = fontTpl.replace('{size}', String(s));
    return s;
  }

  function wrapLines(x, text, maxW, maxLines) {
    var words = String(text || '').trim().split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? (cur + ' ' + words[i]) : words[i];
      if (x.measureText(test).width <= maxW || !cur) {
        cur = test;
      } else {
        lines.push(cur);
        cur = words[i];
        if (lines.length >= maxLines - 1) {
          var rest = words.slice(i).join(' ');
          while (rest.length > 4 && x.measureText(rest).width > maxW) rest = rest.slice(0, -1);
          lines.push(rest);
          return lines;
        }
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawArcLabel(x, cx, cy, radius, text, bottom, font, color) {
    var str = String(text || '').trim().toUpperCase();
    if (!str) return;
    x.save();
    x.font = font;
    x.fillStyle = color;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    var widths = [], total = 0, ls = 1.6;
    for (var i = 0; i < str.length; i++) {
      var w = x.measureText(str[i]).width + (i < str.length - 1 ? ls : 0);
      widths.push(w); total += w;
    }
    var span = total / radius;
    var maxSpan = 2.45;
    if (span > maxSpan) {
      var shrink = maxSpan / span;
      widths = widths.map(function (w) { return w * shrink; });
      total *= shrink;
      span = maxSpan;
    }
    var mid = bottom ? Math.PI / 2 : -Math.PI / 2;
    var acc = 0;
    for (var j = 0; j < str.length; j++) {
      var d = (acc + widths[j] / 2) - total / 2;
      var a = bottom ? (mid - d / radius) : (mid + d / radius);
      x.save();
      x.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      x.rotate(bottom ? a - Math.PI / 2 : a + Math.PI / 2);
      x.fillText(str[j], 0, 0);
      x.restore();
      acc += widths[j];
    }
    x.restore();
  }

  function drawStar(x, cx, cy, outerR, innerR, points) {
    x.beginPath();
    for (var i = 0; i < points * 2; i++) {
      var r = i % 2 === 0 ? outerR : innerR;
      var a = (i * Math.PI / points) - Math.PI / 2;
      var px = cx + Math.cos(a) * r;
      var py = cy + Math.sin(a) * r;
      if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.closePath();
  }

  function drawFallbackBackdrop(x, w, h, ch) {
    var st = ch.style || 'celestial';
    var grad = x.createLinearGradient(0, 0, w, h);
    if (st === 'royal') {
      grad.addColorStop(0, '#14111c'); grad.addColorStop(0.5, '#221c2c'); grad.addColorStop(1, '#100d15');
    } else if (st === 'neon') {
      grad.addColorStop(0, '#0f0c2e'); grad.addColorStop(0.55, '#1d1452'); grad.addColorStop(1, '#2d1254');
    } else if (st === 'dmv') {
      grad.addColorStop(0, '#e8eff4'); grad.addColorStop(0.5, '#f2f6f8'); grad.addColorStop(1, '#dce7ee');
    } else if (st === 'hazard') {
      grad.addColorStop(0, '#d8dde3'); grad.addColorStop(0.5, '#eef1f4'); grad.addColorStop(1, '#cfd5dc');
    } else if (st === 'retro') {
      grad.addColorStop(0, '#dff1ff'); grad.addColorStop(0.5, '#fff8e8'); grad.addColorStop(1, '#ffe4ec');
    } else {
      grad.addColorStop(0, '#100c2d'); grad.addColorStop(0.5, '#1f1552'); grad.addColorStop(1, '#121038');
    }
    x.fillStyle = grad;
    x.fillRect(0, 0, w, h);

    // Subtle swirling stardust ribbons on celestial/neon/royal fallback
    if (st === 'celestial' || st === 'neon' || st === 'royal') {
      x.save();
      x.strokeStyle = st === 'neon' ? 'rgba(103,232,249,0.22)' : 'rgba(247,203,86,0.24)';
      x.lineWidth = 2.2;
      for (var k = 0; k < 4; k++) {
        x.beginPath();
        x.moveTo(-40, 120 + k * 140);
        x.bezierCurveTo(260, 40 + k * 90, 680, 560 - k * 80, w + 40, 180 + k * 110);
        x.stroke();
      }
      x.fillStyle = 'rgba(255,244,196,0.45)';
      var stars = [[70,60,6],[940,580,7],[160,560,5],[890,190,6],[430,50,5],[760,590,6],[52,320,4],[965,420,5]];
      stars.forEach(function (pt) {
        drawStar(x, pt[0], pt[1], pt[2], pt[2] * 0.35, 4);
        x.fill();
      });
      x.restore();
    }
  }

  // Process-2 layered AI card chrome: renders crisp typography, framed portrait slot,
  // structured stats, circular custom agency seal, tilted rubber stamp, warning bar,
  // and signature rules cleanly over any text-free Nano Banana 3 background image.
  function drawLayeredChrome(x, spec, variant, hasPhoto) {
    var ch = spec.chrome || {};
    var style = ch.style || spec.style || 'celestial';
    var dark = !!ch.darkPanel || style === 'royal' || style === 'neon';
    var primary = ch.primary || (dark ? '#d4a63a' : '#1a2342');
    var accent = ch.accent || (dark ? '#f6d268' : '#c81e45');
    var headerBg = ch.headerBg || (dark ? '#141022' : '#1a2342');
    var headerText = ch.headerText || '#fffdf7';
    var panelBg = ch.panelBg || (dark ? 'rgba(15, 13, 28, 0.84)' : 'rgba(255, 253, 248, 0.90)');
    var textColor = ch.textColor || (dark ? '#f7f4ec' : '#141724');
    var bannerBg = ch.bannerBg || '#ffd43b';
    var bannerText = ch.bannerText || '#1e1400';
    var stampColor = ch.stampColor || accent;
    var card = spec.card || UNIVERSAL_LAYERED;
    var w = card.TW || TW, h = card.TH || TH;

    x.save();

    // Subtle perimeter vignette for print polish
    var vig = x.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, dark ? 'rgba(0,0,0,0.34)' : 'rgba(15,20,35,0.12)');
    x.fillStyle = vig;
    x.fillRect(0, 0, w, h);

    // Outer double security frame
    roundRect(x, { x: 14, y: 12, w: w - 28, h: h - 24, r: 18 });
    x.strokeStyle = dark ? 'rgba(246, 210, 104, 0.55)' : 'rgba(20, 28, 52, 0.26)';
    x.lineWidth = 2.5;
    x.stroke();

    // Top Header Panel (left 78% of top band, clear of QR box)
    roundRect(x, { x: 34, y: 20, w: 788, h: 134, r: 16 });
    x.fillStyle = panelBg;
    x.fill();
    x.strokeStyle = primary;
    x.lineWidth = 3;
    x.stroke();

    // Top agency ribbon strip inside header
    roundRect(x, { x: 34, y: 20, w: 788, h: 34, r: 14 });
    x.fillStyle = headerBg;
    x.fill();
    x.fillRect(34, 40, 788, 14); // square off bottom corners of header strip

    x.fillStyle = headerText;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    var agencyStr = String(ch.agency || spec.authorityUpper || 'BUREAU OF GOOFY LICENSING').toUpperCase();
    fitText(x, agencyStr, 740, 16, 11, '800 {size}px "Inter",sans-serif');
    x.fillText(agencyStr, 428, 38);

    // Main License Title (auto-fitted, zero clipping)
    var titleStr = String(ch.title || spec.name || 'OFFICIAL LICENSE').toUpperCase();
    x.fillStyle = accent;
    x.textAlign = 'center';
    x.textBaseline = 'alphabetic';
    var titleFont = (style === 'royal' || style === 'celestial')
      ? '800 {size}px "Cinzel","Fredoka","Inter",serif'
      : '700 {size}px "Fredoka","Inter",sans-serif';
    fitText(x, titleStr, 750, 44, 22, titleFont);
    x.fillText(titleStr, 428, 106);

    // Tagline beneath title
    var tagStr = String(ch.tagline || 'OFFICIALLY CERTIFIED BY THE BUREAU').toUpperCase();
    x.fillStyle = dark ? 'rgba(248,243,230,0.85)' : primary;
    fitText(x, tagStr, 740, 15, 11, '700 {size}px "Inter",sans-serif');
    x.fillText(tagStr, 428, 138);

    var hasMascotBg = !!(spec.hasMascotPortrait && spec.backgroundUrl);
    var isEmblemOnly = variant === 'standard' && !hasMascotBg;

    if (!isEmblemOnly) {
      // Photo Frame (double border) - frames either the AI mascot portrait shining
      // through from the background OR the customer's uploaded custom photo on top.
      var pb = card.PHOTO_BOX;
      var outerBox = { x: pb.x - 5, y: pb.y - 5, w: pb.w + 10, h: pb.h + 10, r: (pb.r || 14) + 3 };

      if (hasMascotBg && !hasPhoto) {
        // Draw ONLY the outer bezel ring around PHOTO_BOX so the interior stays 100%
        // transparent and the Nano Banana 3 mascot portrait shines straight through!
        x.save();
        roundRect(x, outerBox);
        x.strokeStyle = dark ? '#1a152e' : '#ffffff';
        x.lineWidth = 10;
        x.stroke();
        roundRect(x, outerBox);
        x.strokeStyle = primary;
        x.lineWidth = 4;
        x.stroke();

        // In With-Photo mode before a photo is uploaded, show a subtle bottom badge
        // so the buyer knows their uploaded photo will replace the mascot cleanly.
        if (variant !== 'standard') {
          roundRect(x, pb);
          x.clip();
          var pillW = pb.w - 28, pillH = 28;
          var pillX = pb.x + 14, pillY = pb.y + pb.h - pillH - 12;
          roundRect(x, { x: pillX, y: pillY, w: pillW, h: pillH, r: 999 });
          x.fillStyle = 'rgba(18, 12, 30, 0.78)';
          x.fill();
          x.strokeStyle = 'rgba(255, 228, 145, 0.65)';
          x.lineWidth = 1.4;
          x.stroke();
          x.fillStyle = '#fff6d6';
          x.textAlign = 'center';
          x.textBaseline = 'middle';
          x.font = '700 11px "Inter",sans-serif';
          x.fillText('UPLOAD PHOTO TO REPLACE', pb.x + pb.w / 2, pillY + pillH / 2 + 0.5);
        }
        x.restore();
      } else {
        roundRect(x, outerBox);
        x.fillStyle = dark ? '#1a152e' : '#ffffff';
        x.fill();
        x.strokeStyle = primary;
        x.lineWidth = 4;
        x.stroke();

        roundRect(x, pb);
        x.fillStyle = dark ? '#221c3a' : '#eef3f8';
        x.fill();

        // Fallback portrait silhouette when no mascot background exists yet
        if (!hasPhoto) {
          x.save();
          roundRect(x, pb);
          x.clip();
          var pGrad = x.createLinearGradient(pb.x, pb.y, pb.x + pb.w, pb.y + pb.h);
          pGrad.addColorStop(0, dark ? '#251c48' : '#e8eff7');
          pGrad.addColorStop(1, dark ? '#130e29' : '#f8fafc');
          x.fillStyle = pGrad;
          x.fillRect(pb.x, pb.y, pb.w, pb.h);

          x.save();
          x.setLineDash([7, 6]);
          roundRect(x, { x: pb.x + 14, y: pb.y + 14, w: pb.w - 28, h: pb.h - 28, r: 10 });
          x.strokeStyle = dark ? 'rgba(246,210,104,0.34)' : 'rgba(26,35,66,0.20)';
          x.lineWidth = 2;
          x.stroke();
          x.restore();

          var pcx = pb.x + pb.w / 2, pcy = pb.y + pb.h / 2 - 22;
          var silColor = dark ? 'rgba(246,210,104,0.26)' : 'rgba(26,35,66,0.18)';
          x.fillStyle = silColor;
          x.beginPath();
          x.arc(pcx, pcy - 22, 34, 0, Math.PI * 2);
          x.fill();
          x.beginPath();
          x.arc(pcx, pcy + 78, 66, Math.PI * 1.12, Math.PI * 1.88);
          x.closePath();
          x.fill();

          x.fillStyle = dark ? '#f6d268' : primary;
          x.textAlign = 'center';
          x.textBaseline = 'middle';
          x.font = '800 13px "Inter",sans-serif';
          x.fillText('YOUR PHOTO HERE', pcx, pb.y + pb.h - 34);
          x.restore();
        }
      }
    }

    // Stats Card Panel (expands cleanly across left+center in No-Photo Emblem mode)
    var sp = isEmblemOnly
      ? { x: 42, y: 174, w: 720, h: 290, r: 14 }
      : { x: 306, y: 174, w: 516, h: 290, r: 14 };
    var lx = isEmblemOnly ? 70 : 328;
    var stampCx = isEmblemOnly ? 672 : 744;

    roundRect(x, sp);
    x.fillStyle = panelBg;
    x.fill();
    x.strokeStyle = dark ? 'rgba(246,210,104,0.45)' : 'rgba(20,30,55,0.22)';
    x.lineWidth = 2.5;
    x.stroke();

    // Name row + 4 AI stats rows
    var stats = Array.isArray(ch.stats) ? ch.stats : [];
    x.textAlign = 'left';
    x.textBaseline = 'alphabetic';
    x.font = '700 22px "Fredoka","Inter",sans-serif';
    x.fillStyle = accent;
    x.fillText('Name:', lx, 222);

    // Subtle divider under Name row
    x.strokeStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(20,30,55,0.10)';
    x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(lx - 2, 238); x.lineTo(sp.x + sp.w - 22, 238); x.stroke();

    // Measure tilted rubber stamp first so bottom stat row gets exact dynamic clearance
    var stampTxt = String(ch.stampText || 'CERTIFIED').toUpperCase();
    var stW = 0;
    if (stampTxt) {
      x.font = '900 17px "Inter",sans-serif';
      stW = Math.min(156, Math.max(106, x.measureText(stampTxt).width + 24));
    }
    // Account for -0.18 rad tilt extra horizontal overhang (~8px) + breathing gap
    var stampLeft = stampTxt ? (stampCx - stW / 2 - 20) : (sp.x + sp.w - 20);

    // Pre-measure all 4 stat labels to compute one clean shared value column
    var statRows = stats.slice(0, 4);
    var preparedRows = [];
    var maxLblW = 0;
    statRows.forEach(function (row) {
      var lbl = String((row && row.label) || 'Info').replace(/:+$/, '') + ':';
      var val = String((row && row.value) || '');
      x.font = '700 20px "Fredoka","Inter",sans-serif';
      var lblSize = 20;
      var lblW = x.measureText(lbl).width;
      var maxLblCap = isEmblemOnly ? 210 : 175;
      if (lblW > maxLblCap) {
        lblSize = fitText(x, lbl, maxLblCap, 20, 14, '700 {size}px "Fredoka","Inter",sans-serif');
        lblW = x.measureText(lbl).width;
      }
      if (lblW > maxLblW) maxLblW = lblW;
      preparedRows.push({ lbl: lbl, val: val, lblSize: lblSize });
    });

    var sharedVx = lx + Math.min(isEmblemOnly ? 224 : 188, Math.max(114, maxLblW + 14));

    preparedRows.forEach(function (item, idx) {
      var ry = 278 + idx * 52;
      x.fillStyle = accent;
      x.font = '700 ' + item.lblSize + 'px "Fredoka","Inter",sans-serif';
      x.fillText(item.lbl, lx, ry);

      // Reserve exact room on the bottom stat row so the tilted rubber stamp never overlaps text
      var maxValW = idx === 3
        ? Math.max(84, stampLeft - sharedVx)
        : Math.max(120, (sp.x + sp.w - 22) - sharedVx);
      x.fillStyle = textColor;
      fitText(x, item.val, maxValW, isEmblemOnly ? 22 : 21, 10, '600 {size}px "Inter",sans-serif');
      x.fillText(item.val, sharedVx, ry);
    });

    // Tilted Rubber Stamp Accent in bottom-right of stats panel
    if (stampTxt) {
      x.save();
      x.translate(stampCx, 428);
      x.rotate(-0.18);
      x.globalAlpha = 0.86;
      var stH = 38;
      roundRect(x, { x: -stW / 2, y: -stH / 2, w: stW, h: stH, r: 6 });
      x.fillStyle = dark ? 'rgba(18,14,32,0.78)' : 'rgba(255,253,248,0.82)';
      x.fill();
      x.strokeStyle = stampColor;
      x.lineWidth = 3.2;
      x.stroke();
      roundRect(x, { x: -stW / 2 + 4, y: -stH / 2 + 4, w: stW - 8, h: stH - 8, r: 3 });
      x.lineWidth = 1.1;
      x.stroke();
      x.fillStyle = stampColor;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      fitText(x, stampTxt, stW - 18, 17, 11, '900 {size}px "Inter",sans-serif');
      x.fillText(stampTxt, 0, 1);
      x.restore();
    }

    // Circular Custom Agency Seal (larger featured medallion in No-Photo Emblem mode)
    var scx = isEmblemOnly ? 876 : 909;
    var scy = 318;
    var sr = isEmblemOnly ? 92 : 72;
    x.save();
    x.beginPath(); x.arc(scx, scy, sr, 0, Math.PI * 2);
    x.fillStyle = dark ? 'rgba(22, 16, 44, 0.94)' : 'rgba(255, 252, 245, 0.96)';
    x.fill();
    x.strokeStyle = primary;
    x.lineWidth = isEmblemOnly ? 5 : 4;
    x.stroke();
    x.beginPath(); x.arc(scx, scy, sr - 7, 0, Math.PI * 2);
    x.strokeStyle = accent;
    x.lineWidth = isEmblemOnly ? 2.2 : 1.6;
    x.stroke();
    x.beginPath(); x.arc(scx, scy, sr - (isEmblemOnly ? 30 : 24), 0, Math.PI * 2);
    x.strokeStyle = primary;
    x.lineWidth = 1.8;
    x.stroke();

    // Inner star + vivid emoji inside seal
    drawStar(x, scx, scy, isEmblemOnly ? 46 : 34, isEmblemOnly ? 20 : 15, 5);
    x.fillStyle = dark ? 'rgba(246,210,104,0.22)' : 'rgba(200,140,20,0.20)';
    x.fill();
    x.fillStyle = '#000000';
    x.font = (isEmblemOnly ? 48 : 34) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(String(ch.emoji || spec.emoji || '✨'), scx, scy + 2);

    var ringInk = dark ? '#f6d268' : primary;
    drawArcLabel(x, scx, scy, sr - (isEmblemOnly ? 18 : 15), ch.sealTop || spec.sealTop || 'OFFICIAL LICENSE', false, '700 ' + (isEmblemOnly ? '11.5px' : '9.5px') + ' "Cinzel","Inter",serif', ringInk);
    drawArcLabel(x, scx, scy, sr - (isEmblemOnly ? 17 : 14), ch.sealBottom || spec.sealBottom || 'GOOFY LICENSES', true, '700 ' + (isEmblemOnly ? '10px' : '8.5px') + ' "Cinzel","Inter",serif', ringInk);
    x.restore();

    // Bottom-Left Warning / Motto Banner (40px safe margin from bottom edge)
    var wb = { x: 42, y: 502, w: 438, h: 94, r: 13 };
    roundRect(x, wb);
    x.fillStyle = bannerBg;
    x.fill();
    x.strokeStyle = dark ? 'rgba(255,255,255,0.35)' : primary;
    x.lineWidth = 3;
    x.stroke();

    x.fillStyle = bannerText;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    var warnText = String(ch.warning || 'OFFICIALLY CERTIFIED IN ALL 50 STATES.');
    x.font = '800 16px "Inter",sans-serif';
    var wLines = wrapLines(x, warnText, wb.w - 34, 2);
    if (wLines.length === 1) {
      fitText(x, wLines[0], wb.w - 34, 17, 12, '800 {size}px "Inter",sans-serif');
      x.fillText(wLines[0], wb.x + wb.w / 2, wb.y + wb.h / 2 + 1);
    } else {
      x.font = '800 15px "Inter",sans-serif';
      x.fillText(wLines[0], wb.x + wb.w / 2, wb.y + wb.h / 2 - 11);
      x.fillText(wLines[1], wb.x + wb.w / 2, wb.y + wb.h / 2 + 13);
    }

    // Bottom-Right Signature Panel (clean high-contrast backing so cursive always pops)
    var sb = { x: 498, y: 502, w: 480, h: 94, r: 13 };
    roundRect(x, sb);
    x.fillStyle = dark ? 'rgba(255, 252, 245, 0.92)' : 'rgba(255, 253, 248, 0.92)';
    x.fill();
    x.strokeStyle = dark ? primary : 'rgba(20, 30, 55, 0.25)';
    x.lineWidth = 2.5;
    x.stroke();

    var sigRuleInk = '#1a2342';
    x.strokeStyle = sigRuleInk;
    x.lineWidth = 2.2;
    x.fillStyle = sigRuleInk;
    x.textAlign = 'center';
    x.textBaseline = 'alphabetic';
    x.font = '700 12px "Inter",sans-serif';
    if (variant === 'custom-giver') {
      x.beginPath(); x.moveTo(516, 574); x.lineTo(730, 574); x.stroke();
      x.fillText('AUTHORIZED SIGNATURE', 623, 590);
      x.beginPath(); x.moveTo(756, 574); x.lineTo(970, 574); x.stroke();
      x.fillText('PRESENTED BY', 863, 590);
    } else {
      x.beginPath(); x.moveTo(542, 574); x.lineTo(944, 574); x.stroke();
      x.fillText('AUTHORIZED SIGNATURE', 743, 590);
    }

    x.restore();
  }

  async function render(o) {
    o = o || {};
    var lineId = resolveLineId(o.line);
    var card = resolveCard(o.line);
    var TPL = card.TPL || DEFAULT_CARD.TPL;
    var variant = (TPL && TPL[o.variant]) ? o.variant : (o.variant === 'custom-giver' || o.variant === 'custom-anon' ? o.variant : 'standard');
    var custom = variant !== 'standard';
    await ensureFonts();

    var c = document.createElement('canvas');
    c.width = card.TW || TW;
    c.height = card.TH || TH;
    var x = c.getContext('2d');

    var isLayered = !!(o.line && typeof o.line === 'object' && o.line.mode === 'layered');
    var hasPhoto = !!(custom && o.photo);

    if (isLayered) {
      if (o.line.backgroundUrl) {
        try {
          var bgIm = await loadImg(o.line.backgroundUrl);
          // Cover-fit the 3:2 Nano Banana 3 background onto 1010x638 cleanly
          var sc = Math.max(c.width / bgIm.width, c.height / bgIm.height);
          var dw = bgIm.width * sc, dh = bgIm.height * sc;
          x.drawImage(bgIm, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
        } catch (bgErr) {
          drawFallbackBackdrop(x, c.width, c.height, o.line.chrome || {});
        }
      } else {
        drawFallbackBackdrop(x, c.width, c.height, o.line.chrome || {});
      }
      drawLayeredChrome(x, o.line, variant, hasPhoto);
    } else {
      x.drawImage(await loadImg(TPL[variant] || TPL.standard), 0, 0, c.width, c.height);
    }

    if (hasPhoto) {
      drawPhoto(x, await loadImg(o.photo), o.crop, card.PHOTO_BOX);
    } else if (!custom && o.line && typeof o.line === 'object' && o.line.mascotUrl) {
      drawPhoto(x, await loadImg(o.line.mascotUrl), null, card.PHOTO_BOX);
    }

    // For layered AI cards, always draw Name + Signature even in standard mascot/emblem mode
    // (because every AI custom card is personalized to the recipient!).
    if (custom || isLayered) {
      var fields = card.FIELDS || DEFAULT_CARD.FIELDS;
      var darkName = isLayered && o.line.chrome && (o.line.chrome.darkPanel || o.line.chrome.style === 'royal' || o.line.chrome.style === 'neon');
      var hasMascotPortrait = !!(isLayered && o.line.hasMascotPortrait && o.line.backgroundUrl);
      Object.keys(fields).forEach(function (k) {
        // When an AI mascot portrait occupies PHOTO_BOX in standard mode, keep Name at the portrait-layout x coordinate
        var fieldVariant = (k === 'name' && variant === 'standard' && hasMascotPortrait) ? 'custom-anon' : variant;
        var f = resolveField(card, k, fieldVariant);
        if (f.variantOnly && f.variantOnly !== variant) return;
        var src = f.source || (k === 'giver' ? 'giver' : 'recipient');
        var txt = src === 'giver' ? (o.giverName || '') : (o.recipientName || 'Their Name');
        if (!txt) return;
        var lay = fieldLayout(txt, k, o.line, fieldVariant);
        if (!lay.text) return;
        x.fillStyle = (k === 'name' && darkName) ? '#f8f4ea' : lay.color;
        x.textAlign = 'left';
        x.textBaseline = 'alphabetic';
        x.font = lay.font;
        x.fillText(lay.text, lay.x, lay.base);
      });
    }

    if (custom || isLayered || o.orderId) {
      var qr = qrFor(o.orderId, lineId);
      if (qr) drawQr(x, qr, card.QR_BOX);
    }
    return c;
  }

  root.GoofyCard = {
    render: render,
    fieldLayout: fieldLayout,
    nameLayout: fieldLayout,
    geometryFor: resolveCard,
    qrCanvas: qrCanvas,
    ensureFont: ensureFonts,
    UNIVERSAL_LAYERED: UNIVERSAL_LAYERED,
    width: TW,
    height: TH,
    geometry: DEFAULT_CARD
  };
})(typeof window !== 'undefined' ? window : this);
