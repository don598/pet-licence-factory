// ── Goofy Licenses — QR Destination Config (CLIENT) ─────────────────────────
// SINGLE SOURCE OF TRUTH for where printed QR codes point across every Goofy
// line (/goat, /clown, /forklift…). Change the domain or tracking params HERE.
//
// URL structure: <canonical-origin>/<line>?src=<tracker>
//   - Nomination card / booklet QR → https://goofylicenses.com/<line>?src=<batch>
//   - Printed license card QR (per order) → HTTPS://GOOFYLICENSES.COM/L/<ORDER-ID>
//     (functions/_middleware.js looks up the order's line or routes to /goat or /clown)
//   - Preview QR (no order id yet) → https://goofylicenses.com/<line>?src=license-qr
(function (root) {
  var QR = {
    CANONICAL_ORIGIN: 'https://goofylicenses.com',
    LINE_PATH: '/goat',          // default line path (back-compat)
    LICENCE_SRC: 'license-qr',   // ?src= printed on the licence card itself

    // Default scan modal copy (overridden per line by GOOFY_LINE_SPECS when loaded)
    MODAL_TITLE: '🐐 Right of Nomination Granted',
    MODAL_BODY: "You're officially a G.O.A.T. Now you get to name the next one, and the Council mails them their license.",
    MODAL_CTA: 'Nominate someone →',
    MODAL_NOTE: 'From {price}, the processing fee.'
  };

  function linePathFor(lineId) {
    if (!lineId) return QR.LINE_PATH;
    var k = String(lineId).trim().toLowerCase();
    if (k === 'goofy') k = 'goat';
    if (root.GOOFY_LINE_SPECS && root.GOOFY_LINE_SPECS.has(k)) {
      return root.GOOFY_LINE_SPECS.get(k).slug;
    }
    return '/' + k.replace(/^\/+/, '');
  }

  QR.nominationUrlForLine = function (lineId, batch) {
    var b = String(batch == null ? '' : batch).trim() || (lineId ? lineId + '-batch-1' : 'frat-batch-1');
    return QR.CANONICAL_ORIGIN + linePathFor(lineId) + '?src=' + encodeURIComponent(b);
  };

  // Back-compat G.O.A.T. helper.
  QR.nominationUrl = function (batch, lineId) {
    return QR.nominationUrlForLine(lineId || 'goat', batch);
  };

  // Per-card licence URL. With an orderId, uses uppercase /L/<ORDER-ID> for
  // compact QR alphanumeric encoding (~35% larger printed modules).
  // For non-goat lines, we also accept /L/<LINE>/<ORDER-ID> so middleware can
  // redirect directly to /<line>?src=license-qr&o=<ORDER-ID> without a DB hit!
  QR.LICENCE_PATH = '/L/';
  QR.licenceUrl = function (orderId, lineId) {
    var id = String(orderId == null ? '' : orderId).trim().toUpperCase();
    var line = String(lineId || '').trim().toLowerCase();
    if (line === 'goofy') line = 'goat';
    if (/^[A-Z0-9-]{1,40}$/.test(id)) {
      if (line && line !== 'goat' && /^[a-z0-9-]{1,20}$/.test(line)) {
        return QR.CANONICAL_ORIGIN.toUpperCase() + QR.LICENCE_PATH + line.toUpperCase() + '/' + id;
      }
      return QR.CANONICAL_ORIGIN.toUpperCase() + QR.LICENCE_PATH + id;
    }
    return QR.CANONICAL_ORIGIN + linePathFor(line || 'goat') + '?src=' + encodeURIComponent(QR.LICENCE_SRC);
  };

  QR.qrMode = function (text) {
    return /^[0-9A-Z $%*+\-.\/:]*$/.test(String(text)) ? 'Alphanumeric' : 'Byte';
  };

  QR.prettySrc = function (src) {
    return String(src || '').replace(/[-_]+/g, ' ').trim()
      .replace(/\w\S*/g, function (w) { return w.charAt(0).toUpperCase() + w.slice(1); })
      .slice(0, 60);
  };

  root.GOOFY_QR = QR;
})(typeof window !== 'undefined' ? window : this);
