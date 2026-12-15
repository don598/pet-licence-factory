// Goofy Licenses: Photorealistic mouse-tracking eyes for The Great Zoltan.
// Automatically attaches to any element with [data-zoltan-eyes] (on /custom,
// homepage /, and /forklift), synced to zoltan-loop.mp4's exact blink window.
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var seq = 0;

  // Exact eye-socket geometry measured in 1024x1024 source coordinates of Zoltan
  var EYES = [
    {
      id: 'L',
      cx: 453.5, cy: 406.5,
      // Almond eyelid aperture tucked cleanly above the brass glasses rim
      clip: 'M434,408 Q453,397.5 472,409.5 Q454,413.5 434,408 Z',
      lidShadow: 'M433,407.5 Q453,397 473,409 L473,403 Q453,394 433,402 Z',
      rx: 8.4, ry: 2.5
    },
    {
      id: 'R',
      cx: 540.5, cy: 407.8,
      clip: 'M521,410 Q541,399 560,410.2 Q541,414.5 521,410 Z',
      lidShadow: 'M520,409.5 Q541,398.5 561,409.8 L561,404 Q541,395.5 520,404 Z',
      rx: 8.4, ry: 2.5
    }
  ];

  // Blink window in zoltan-loop.mp4 (frames 52..58 of 120 @ 24fps = 2.167s..2.458s)
  function blinkAlpha(video) {
    if (!video || !video.duration || video.paused) return 1;
    var t = video.currentTime % 5.0;
    if (t < 2.10 || t > 2.50) return 1;
    if (t >= 2.18 && t <= 2.40) return 0;
    if (t < 2.18) return Math.max(0, (2.18 - t) / 0.08);
    return Math.max(0, (t - 2.40) / 0.10);
  }

  function buildOverlay(uid) {
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 1024 1024');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;display:block;';

    svg.innerHTML =
      '<defs>' +
        '<filter id="zeFeather_' + uid + '" x="-20%" y="-30%" width="140%" height="160%">' +
          '<feGaussianBlur stdDeviation="1.35"/>' +
        '</filter>' +
        '<mask id="zeMaskL_' + uid + '"><path d="' + EYES[0].clip + '" fill="#ffffff" filter="url(#zeFeather_' + uid + ')"/></mask>' +
        '<mask id="zeMaskR_' + uid + '"><path d="' + EYES[1].clip + '" fill="#ffffff" filter="url(#zeFeather_' + uid + ')"/></mask>' +
        '<radialGradient id="zeSclera_' + uid + '" cx="48%" cy="54%" r="54%">' +
          '<stop offset="0%" stop-color="#b4a394"/>' +
          '<stop offset="56%" stop-color="#7c6658"/>' +
          '<stop offset="100%" stop-color="#3a231b"/>' +
        '</radialGradient>' +
        '<radialGradient id="zeIris_' + uid + '" cx="46%" cy="46%" r="54%">' +
          '<stop offset="0%" stop-color="#5d604c"/>' +
          '<stop offset="55%" stop-color="#35372b"/>' +
          '<stop offset="86%" stop-color="#1b1713"/>' +
          '<stop offset="100%" stop-color="#120d0a"/>' +
        '</radialGradient>' +
        '<filter id="zeSoft_' + uid + '" x="-20%" y="-20%" width="140%" height="140%">' +
          '<feGaussianBlur stdDeviation="1.1"/>' +
        '</filter>' +
      '</defs>' +
      '<g class="ze-layer" opacity="0">' +
        EYES.map(function (e, i) {
          var mid = i === 0 ? ('zeMaskL_' + uid) : ('zeMaskR_' + uid);
          return (
            '<g mask="url(#' + mid + ')">' +
              '<rect x="' + (e.cx - 24) + '" y="' + (e.cy - 12) + '" width="48" height="24" fill="url(#zeSclera_' + uid + ')"/>' +
              '<g class="ze-pupil-' + e.id + '">' +
                '<circle cx="' + e.cx + '" cy="' + e.cy + '" r="7.5" fill="url(#zeIris_' + uid + ')"/>' +
                '<circle cx="' + e.cx + '" cy="' + e.cy + '" r="3.6" fill="#0d0a08"/>' +
                '<circle cx="' + (e.cx - 2.2) + '" cy="' + (e.cy - 1.7) + '" r="1.35" fill="#efe4d7" opacity="0.86"/>' +
                '<circle cx="' + (e.cx + 2.3) + '" cy="' + (e.cy + 1.5) + '" r="0.65" fill="#d8b4fe" opacity="0.45"/>' +
              '</g>' +
              '<path d="' + e.lidShadow + '" fill="#1b0a06" opacity="0.72" filter="url(#zeSoft_' + uid + ')"/>' +
            '</g>'
          );
        }).join('') +
      '</g>';
    return svg;
  }

  var hosts = [];
  var pointer = { x: 0, y: 0, active: false };
  var rafId = 0;

  function mountHost(el) {
    if (!el || el._zoltanEyesMounted) return;
    el._zoltanEyesMounted = true;
    var cs = window.getComputedStyle(el);
    if (cs.position === 'static') el.style.position = 'relative';

    var uid = ++seq;
    var svg = buildOverlay(uid);
    el.appendChild(svg);

    hosts.push({
      el: el,
      video: el.querySelector('video'),
      layer: svg.querySelector('.ze-layer'),
      pL: svg.querySelector('.ze-pupil-L'),
      pR: svg.querySelector('.ze-pupil-R'),
      curX: 0,
      curY: 0,
      vis: 0
    });
    startLoop();
  }

  function scanHosts() {
    document.querySelectorAll('[data-zoltan-eyes]').forEach(mountHost);
  }

  function tick() {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || document.body.classList.contains('motion-paused')) {
      hosts.forEach(function (h) { h.layer.setAttribute('opacity', '0'); });
      rafId = 0;
      return;
    }

    var needMore = false;
    for (var i = hosts.length - 1; i >= 0; i--) {
      var h = hosts[i];
      if (!h.el.isConnected) { hosts.splice(i, 1); continue; }

      var r = h.el.getBoundingClientRect();
      var onScreen = r.width > 0 && r.height > 0 && r.bottom > -40 && r.top < window.innerHeight + 40;
      if (!onScreen) continue;

      var targetX = 0, targetY = 0, targetVis = 0;
      if (pointer.active) {
        // Compute vector from Zoltan's eye midpoint to the live pointer
        var eyeMidX = r.left + r.width * 0.485;
        var eyeMidY = r.top + r.height * 0.398;
        var dx = pointer.x - eyeMidX;
        var dy = pointer.y - eyeMidY;
        var dist = Math.hypot(dx, dy);
        // Smooth radial falloff so slight cursor motion moves eyes naturally without snapping
        var norm = Math.min(1, dist / Math.max(140, r.width * 0.85));
        var ang = Math.atan2(dy, dx);
        targetX = Math.cos(ang) * norm;
        targetY = Math.sin(ang) * norm;
        targetVis = 1;
      }

      // Smooth spring-like interpolation
      h.curX += (targetX - h.curX) * 0.16;
      h.curY += (targetY - h.curY) * 0.16;
      h.vis += (targetVis - h.vis) * 0.14;

      var bAlpha = blinkAlpha(h.video);
      var finalOp = h.vis * bAlpha;
      h.layer.setAttribute('opacity', finalOp.toFixed(3));

      var oxL = (h.curX * EYES[0].rx).toFixed(2);
      var oyL = (h.curY * EYES[0].ry).toFixed(2);
      var oxR = (h.curX * EYES[1].rx).toFixed(2);
      var oyR = (h.curY * EYES[1].ry).toFixed(2);
      h.pL.setAttribute('transform', 'translate(' + oxL + ' ' + oyL + ')');
      h.pR.setAttribute('transform', 'translate(' + oxR + ' ' + oyR + ')');

      if (pointer.active || Math.abs(h.curX) > 0.01 || Math.abs(h.curY) > 0.01 || h.vis > 0.01) {
        needMore = true;
      }
    }

    rafId = needMore ? requestAnimationFrame(tick) : 0;
  }

  function startLoop() {
    if (!rafId && hosts.length) rafId = requestAnimationFrame(tick);
  }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
    startLoop();
  }, { passive: true });

  window.addEventListener('mouseleave', function () {
    pointer.active = false;
    startLoop();
  });
  window.addEventListener('blur', function () {
    pointer.active = false;
    startLoop();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scanHosts);
  } else {
    scanHosts();
  }

  // Re-scan if homepage JS dynamically injects Zoltan tiles after load
  if (typeof MutationObserver !== 'undefined') {
    var mo = new MutationObserver(scanHosts);
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  window.ZoltanEyes = { scan: scanHosts };
})();
