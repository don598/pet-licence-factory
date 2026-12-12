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

  // Universal Master Geometry for future AI-generated layered licenses (Process 2):
  // text-free AI background + code-rendered title/stats/frame/signatures/QR.
  var UNIVERSAL_LAYERED = {
    TW: TW, TH: TH,
    PHOTO_BOX: { x: 48, y: 156, w: 248, h: 296, r: 14 },
    QR_BOX: { x: 862, y: 18, w: 122, h: 122, pad: 6, r: 10, border: '#d2e0f0' },
    FIELDS: {
      name:      { x: 440, w: 310, base: 198, max: 28, font: '700 {size}px "Fredoka","Inter",sans-serif', color: '#141724', align: 'left', source: 'recipient' },
      recipient: { x: 488, w: 236, base: 574, max: 44, font: '{size}px "Pinyon Script",cursive', color: '#141c34', align: 'center', source: 'recipient',
        byVariant: { 'custom-anon': { x: 545, w: 400, base: 574, max: 48 } } },
      giver:     { x: 748, w: 236, base: 574, max: 44, font: '{size}px "Pinyon Script",cursive', color: '#141c34', align: 'center', source: 'giver', variantOnly: 'custom-giver' }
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
        var loadFaces = function () {
          if (!document.fonts || !document.fonts.load) return resolve();
          Promise.all([
            document.fonts.load('52px "Pinyon Script"'),
            document.fonts.load('700 28px "Fredoka"')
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

  // Optional Process-2 layered AI card chrome (when a spec supplies a text-free
  // AI background image + structured text fields instead of baked card art).
  function drawLayeredChrome(x, spec, variant) {
    var ch = spec.chrome || {};
    var primary = ch.primary || '#1a2342';
    var accent = ch.accent || '#c81e45';
    var panelBg = ch.panelBg || 'rgba(255,255,255,0.84)';
    var card = spec.card || UNIVERSAL_LAYERED;

    // Top banner pill
    x.save();
    roundRect(x, { x: 30, y: 20, w: 804, h: 112, r: 16 });
    x.fillStyle = panelBg; x.fill();
    x.strokeStyle = primary; x.lineWidth = 3; x.stroke();
    x.fillStyle = accent;
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.font = '700 46px "Fredoka","Inter",sans-serif';
    x.fillText(String(ch.title || spec.name || 'OFFICIAL LICENSE').toUpperCase(), 432, 76);
    x.fillStyle = primary;
    x.font = '700 18px "Inter",sans-serif';
    x.fillText(String(ch.tagline || spec.authority || '').toUpperCase(), 432, 108);

    // Photo frame border
    var pb = card.PHOTO_BOX;
    roundRect(x, { x: pb.x - 3, y: pb.y - 3, w: pb.w + 6, h: pb.h + 6, r: (pb.r || 12) + 2 });
    x.fillStyle = '#f5f8fc'; x.fill();
    x.strokeStyle = primary; x.lineWidth = 4; x.stroke();

    // Stats card panel
    roundRect(x, { x: 318, y: 154, w: 662, h: 300, r: 16 });
    x.fillStyle = panelBg; x.fill();
    var stats = ch.stats || [];
    var sy = 198;
    x.textAlign = 'left';
    x.font = '700 22px "Fredoka","Inter",sans-serif';
    x.fillStyle = accent;
    x.fillText('Name:', 340, sy);
    stats.slice(0, 5).forEach(function (row, idx) {
      var ry = sy + 44 * (idx + 1);
      x.fillStyle = accent;
      x.fillText(String(row.label || '') + ':', 340, ry);
      x.fillStyle = '#141724';
      x.fillText(String(row.value || ''), 480, ry);
    });

    // Bottom-left motto banner
    roundRect(x, { x: 30, y: 516, w: 430, h: 86, r: 12 });
    x.fillStyle = ch.bannerBg || '#ffd43b'; x.fill();
    x.fillStyle = ch.bannerText || '#231600';
    x.textAlign = 'center';
    x.font = '800 18px "Inter",sans-serif';
    x.fillText(String(ch.banner || 'OFFICIALLY CERTIFIED'), 245, 566);

    // Signature rules
    x.strokeStyle = primary; x.lineWidth = 3;
    x.fillStyle = primary; x.textAlign = 'center';
    x.font = '700 14px "Inter",sans-serif';
    if (variant === 'custom-giver') {
      x.beginPath(); x.moveTo(488, 582); x.lineTo(724, 582); x.stroke();
      x.fillText('AUTHORIZED SIGNATURE', 606, 602);
      x.beginPath(); x.moveTo(748, 582); x.lineTo(984, 582); x.stroke();
      x.fillText('PRESENTED BY', 866, 602);
    } else {
      x.beginPath(); x.moveTo(545, 582); x.lineTo(945, 582); x.stroke();
      x.fillText('AUTHORIZED SIGNATURE', 745, 602);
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

    if (o.line && typeof o.line === 'object' && o.line.mode === 'layered' && o.line.backgroundUrl) {
      x.drawImage(await loadImg(o.line.backgroundUrl), 0, 0, c.width, c.height);
      drawLayeredChrome(x, o.line, variant);
    } else {
      x.drawImage(await loadImg(TPL[variant] || TPL.standard), 0, 0, c.width, c.height);
    }

    if (custom && o.photo) {
      drawPhoto(x, await loadImg(o.photo), o.crop, card.PHOTO_BOX);
    } else if (!custom && o.line && typeof o.line === 'object' && o.line.mascotUrl) {
      drawPhoto(x, await loadImg(o.line.mascotUrl), null, card.PHOTO_BOX);
    }

    if (custom) {
      var fields = card.FIELDS || DEFAULT_CARD.FIELDS;
      Object.keys(fields).forEach(function (k) {
        var f = resolveField(card, k, variant);
        if (f.variantOnly && f.variantOnly !== variant) return;
        var src = f.source || (k === 'giver' ? 'giver' : 'recipient');
        var txt = src === 'giver' ? (o.giverName || '') : (o.recipientName || 'Their Name');
        if (txt) drawField(x, txt, k, o.line, variant);
      });
    }

    if (custom || o.orderId) {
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
