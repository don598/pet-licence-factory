// ── Goofy Licenses — Official Seals (shared pure-#000 vector art) ────────────
// One file holds the thermal-safe (#000 on #fff) vector seal for every Goofy
// line, plus a generic builder for future/AI-generated licenses. Used by the
// 6×4 certificate (public/goofy/certificate.html) and the 6×4 envelope label
// in Command Station. Edit seals HERE, never inside a page.
//
//   GOOFY_SEAL.forLine(lineId)            → { art(id), textSvg(id), svg(id, px), TEXT }
//   GOOFY_SEAL.art(id, lineId)            shapes only (viewBox 0 0 120 120)
//   GOOFY_SEAL.textSvg(id, lineId)        ring-text SVG <textPath> (needs Cinzel 700)
//   GOOFY_SEAL.svg(id, px, lineId)        complete <svg>
//   GOOFY_SEAL.custom(top, bottom, id, px) fallback/AI seal with custom ring text
//   GOOFY_SEAL.TEXT                       legacy alias for G.O.A.T. ring text
(function (root) {
  'use strict';

  var RINGS =
    '<circle cx="60" cy="60" r="58" fill="none" stroke="#000" stroke-width="2.6"/>' +
    '<circle cx="60" cy="60" r="54.6" fill="none" stroke="#000" stroke-width="1.1"/>' +
    '<circle cx="60" cy="60" r="38" fill="none" stroke="#000" stroke-width="1.5"/>';

  var SIDE_STARS =
    '<g fill="#000">' +
    '<path transform="translate(13.6 60)" d="M0,-3.2 L0.94,-1.29 L3.04,-0.99 L1.52,0.49 L1.88,2.59 L0,1.6 L-1.88,2.59 L-1.52,0.49 L-3.04,-0.99 L-0.94,-1.29 Z"/>' +
    '<path transform="translate(106.4 60)" d="M0,-3.2 L0.94,-1.29 L3.04,-0.99 L1.52,0.49 L1.88,2.59 L0,1.6 L-1.88,2.59 L-1.52,0.49 L-3.04,-0.99 L-0.94,-1.29 Z"/>' +
    '</g>';

  // ── G.O.A.T. — Gerald (he has seniority) under the crown ──────────────────
  var GOAT_ART =
    '<defs><clipPath id="{ID}In"><circle cx="60" cy="60" r="37.3"/></clipPath></defs>' +
    RINGS +
    '<g clip-path="url(#{ID}In)"><g transform="translate(31 37) scale(0.56)">' +
    '<g fill="#000"><path d="M36 120 C35 90 37 70 42 60 C45 52 48 45 53 41 C57 37 63 36 67 38 C72 41 77 48 82 56 C86 62 90 67 91 71 C92 75 89 77 86 76 C84 76 82 77 80 78 C78 80 76 81 73 80 C73 86 71 92 67 98 C65 93 62 89 60 85 C59 92 59 100 60 120 Z"/>' +
    '<path d="M65 38 C61 18 41 8 25 14 C15 18 10 28 15 40 C16 31 22 24 32 24 C42 24 49 31 51 42 Z"/>' +
    '<path d="M51 49 C44 46 34 48 27 55 C26 56 27 57 28 57 C36 57 44 56 51 55 Z"/></g>' +
    '<g fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round">' +
    '<path d="M56.2 32.2 L59.8 29.8"/><path d="M50 25.8 L53 22.2"/><path d="M42.6 21.6 L44.4 17.4"/>' +
    '<path d="M34.2 20.4 L34.8 15.6"/><path d="M25.4 23.4 L23.6 18.6"/><path d="M18.8 30 L15.2 27"/></g>' +
    '<path d="M69 53 Q72.5 50.5 76 53 Q72.5 54.5 69 53 Z" fill="#fff"/></g></g>' +
    '<g transform="translate(60 31)" fill="#000"><path d="M-7.5 4 L-7.5 -2 L-3.8 1.2 L0 -5 L3.8 1.2 L7.5 -2 L7.5 4 Z"/>' +
    '<rect x="-7.5" y="4.8" width="15" height="1.8"/><circle cx="-7.5" cy="-3" r="1.1"/><circle cx="0" cy="-6.1" r="1.2"/><circle cx="7.5" cy="-3" r="1.1"/></g>' +
    SIDE_STARS;

  // ── CLOWN — Shiny clown nose + 5 circus stars + polka-dot bow tie ─────────
  var STAR_PATH = 'M0,-5.4 L1.55,-2.15 L5.1,-1.65 L2.55,0.82 L3.15,4.35 L0,2.7 L-3.15,4.35 L-2.55,0.82 L-5.1,-1.65 L-1.55,-2.15 Z';
  var CLOWN_ART =
    '<defs><clipPath id="{ID}In"><circle cx="60" cy="60" r="37.3"/></clipPath></defs>' +
    RINGS +
    '<g clip-path="url(#{ID}In)">' +
      // Five stars arching above the nose (matches the holographic card seal)
      '<g fill="#000">' +
        '<path transform="translate(60 32.5) scale(1.1)" d="' + STAR_PATH + '"/>' +
        '<path transform="translate(45.5 38) scale(0.92)" d="' + STAR_PATH + '"/>' +
        '<path transform="translate(74.5 38) scale(0.92)" d="' + STAR_PATH + '"/>' +
        '<path transform="translate(36 51.5) scale(0.78)" d="' + STAR_PATH + '"/>' +
        '<path transform="translate(84 51.5) scale(0.78)" d="' + STAR_PATH + '"/>' +
      '</g>' +
      // Glossy round clown nose
      '<circle cx="60" cy="59.5" r="14.2" fill="#000"/>' +
      '<path d="M51.5 55.5 A9.5 9.5 0 0 1 58 49.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>' +
      '<circle cx="63.5" cy="50.2" r="1.6" fill="#fff"/>' +
      // Polka-dot clown bow tie below the nose
      '<g transform="translate(60 83)">' +
        '<path d="M-2.5,0 L-19,-8.5 Q-22,0 -19,8.5 Z M2.5,0 L19,-8.5 Q22,0 19,8.5 Z" fill="#000"/>' +
        '<circle cx="0" cy="0" r="4.6" fill="#000" stroke="#fff" stroke-width="1.3"/>' +
        '<circle cx="-11.5" cy="-2.2" r="1.7" fill="#fff"/>' +
        '<circle cx="-14.5" cy="3.2" r="1.5" fill="#fff"/>' +
        '<circle cx="11.5" cy="-2.2" r="1.7" fill="#fff"/>' +
        '<circle cx="14.5" cy="3.2" r="1.5" fill="#fff"/>' +
      '</g>' +
    '</g>' +
    SIDE_STARS;

  // ── BUM — Open empty wallet + moth flying out (pure #000 thermal-safe) ───
  var BUM_ART =
    '<defs><clipPath id="{ID}In"><circle cx="60" cy="60" r="37.3"/></clipPath></defs>' +
    RINGS +
    '<g clip-path="url(#{ID}In)">' +
      // Dashed flight trail + tiny moth escaping the empty wallet
      '<path d="M55,55 Q57,38 71,37" fill="none" stroke="#000" stroke-width="1.3" stroke-dasharray="2.5 2.5"/>' +
      '<g transform="translate(76 37) rotate(-18)" fill="#000">' +
        '<ellipse cx="-4.5" cy="-2" rx="5.5" ry="3.2" transform="rotate(-24 -4.5 -2)"/>' +
        '<ellipse cx="4.5" cy="-2" rx="5.5" ry="3.2" transform="rotate(24 4.5 -2)"/>' +
        '<ellipse cx="-3.5" cy="2.6" rx="3.8" ry="2.2" transform="rotate(22 -3.5 2.6)"/>' +
        '<ellipse cx="3.5" cy="2.6" rx="3.8" ry="2.2" transform="rotate(-22 3.5 2.6)"/>' +
        '<ellipse cx="0" cy="0" rx="1.6" ry="5" fill="#000"/>' +
      '</g>' +
      // Open bi-fold empty wallet silhouette with crisp white pocket lines
      '<g fill="#000">' +
        '<path d="M32,57 L59,51 L88,57 L88,84 L59,78 L32,84 Z"/>' +
      '</g>' +
      '<g fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round">' +
        '<line x1="59" y1="51" x2="59" y2="78"/>' +
        '<line x1="36" y1="63" x2="55" y2="59"/>' +
        '<line x1="36" y1="69" x2="55" y2="65"/>' +
        '<line x1="36" y1="75" x2="55" y2="71"/>' +
        '<path d="M64,59 L83,63 L83,76 L64,72 Z"/>' +
        '<path d="M64,62 L73.5,68 L83,65"/>' +
      '</g>' +
      '<circle cx="73.5" cy="70.5" r="1.5" fill="#fff"/>' +
    '</g>' +
    SIDE_STARS;

  // ── GENERIC / AI-GENERATED SEAL — bold star emblem + custom ring text ─────
  var GENERIC_ART =
    '<defs><clipPath id="{ID}In"><circle cx="60" cy="60" r="37.3"/></clipPath></defs>' +
    RINGS +
    '<g clip-path="url(#{ID}In)" fill="#000">' +
      '<path transform="translate(60 60) scale(4.2)" d="' + STAR_PATH + '"/>' +
      '<circle cx="60" cy="60" r="8.5" fill="#fff"/>' +
      '<circle cx="60" cy="60" r="4.6" fill="#000"/>' +
    '</g>' +
    SIDE_STARS;

  var SEALS = {
    goat: {
      art: GOAT_ART,
      label: 'Certified GOAT seal',
      text: [
        { text: 'CERTIFIED GOAT', r: 43.1, size: 9.4, ls: 1.6, bottom: false },
        { text: 'GREATEST OF ALL TIME', r: 49.7, size: 7.6, ls: 1.1, bottom: true }
      ]
    },
    clown: {
      art: CLOWN_ART,
      label: 'Certified Clown seal',
      text: [
        { text: 'CERTIFIED CLOWN', r: 43.1, size: 8.8, ls: 1.4, bottom: false },
        { text: 'LAUGH MORE - WORRY LESS', r: 49.7, size: 6.7, ls: 0.85, bottom: true }
      ]
    },
    bum: {
      art: BUM_ART,
      label: 'Certified Bum seal',
      text: [
        { text: 'CERTIFIED BUM', r: 43.1, size: 9.4, ls: 1.6, bottom: false },
        { text: 'NO MOTION - NO SHAME', r: 49.7, size: 7.2, ls: 1.0, bottom: true }
      ]
    },
    generic: {
      art: GENERIC_ART,
      label: 'Official Goofy License seal',
      text: [
        { text: 'OFFICIAL LICENSE', r: 43.1, size: 8.6, ls: 1.3, bottom: false },
        { text: 'BUREAU OF GOOFY LICENSING', r: 49.7, size: 6.4, ls: 0.75, bottom: true }
      ]
    }
  };

  function resolve(lineId) {
    var k = String(lineId || 'goat').trim().toLowerCase();
    if (k === 'goofy') k = 'goat';
    return SEALS[k] || SEALS.generic;
  }

  function renderTextSvg(id, textArr) {
    id = id || 'seal';
    return '<defs>' +
      '<path id="' + id + 'ArcTop" d="M60,60 m-43.1,0 a43.1,43.1 0 1,1 86.2,0"/>' +
      '<path id="' + id + 'ArcBot" d="M60,60 m-49.7,0 a49.7,49.7 0 0,0 99.4,0"/>' +
      '</defs>' +
      textArr.map(function (t) {
        return '<text font-family="Cinzel,serif" font-weight="700" font-size="' + t.size + '" letter-spacing="' + t.ls +
          '" fill="#000" text-anchor="middle"><textPath href="#' + id + (t.bottom ? 'ArcBot' : 'ArcTop') +
          '" startOffset="50%">' + t.text + '</textPath></text>';
      }).join('');
  }

  function art(id, lineId) {
    return resolve(lineId).art.split('{ID}').join(id || 'seal');
  }
  function textFor(lineId) {
    return resolve(lineId).text;
  }
  function textSvg(id, lineId) {
    return renderTextSvg(id, resolve(lineId).text);
  }
  function svg(id, px, lineId) {
    var s = resolve(lineId);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"' +
      (px ? ' width="' + px + '" height="' + px + '"' : '') +
      ' role="img" aria-label="' + s.label + '">' +
      art(id, lineId) + textSvg(id, lineId) + '</svg>';
  }
  function forLine(lineId) {
    var s = resolve(lineId);
    return {
      art: function (id) { return art(id, lineId); },
      textSvg: function (id) { return textSvg(id, lineId); },
      svg: function (id, px) { return svg(id, px, lineId); },
      TEXT: s.text
    };
  }
  function custom(topText, bottomText, id, px) {
    var t = String(topText || 'OFFICIAL LICENSE').toUpperCase().slice(0, 22);
    var b = String(bottomText || 'BUREAU OF GOOFY LICENSING').toUpperCase().slice(0, 28);
    var topSize = t.length > 16 ? 7.6 : 8.8;
    var botSize = b.length > 22 ? 6.2 : 7.0;
    var textArr = [
      { text: t, r: 43.1, size: topSize, ls: 1.1, bottom: false },
      { text: b, r: 49.7, size: botSize, ls: 0.8, bottom: true }
    ];
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"' +
      (px ? ' width="' + px + '" height="' + px + '"' : '') +
      ' role="img" aria-label="Official license seal">' +
      GENERIC_ART.split('{ID}').join(id || 'seal') + renderTextSvg(id || 'seal', textArr) + '</svg>';
  }

  root.GOOFY_SEAL = {
    art: art,
    textSvg: textSvg,
    svg: svg,
    textFor: textFor,
    forLine: forLine,
    custom: custom,
    TEXT: SEALS.goat.text
  };
})(typeof window !== 'undefined' ? window : this);
