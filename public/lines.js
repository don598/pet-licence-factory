// ── Goofy Licenses — Product Line Registry (CLIENT) ─────────────────────────
// SINGLE SOURCE OF TRUTH for the product lines ("licenses") the house brand
// sells. The goofylicenses.com homepage tiles, the coming-soon pages, and the
// Command Station line switcher all read window.GOOFY_LINES.
//
// Server mirror: functions/_shared/lines.js (ids, names, status). Keep the two
// in sync when adding a line. An order's line lives in pet_orders.brand
// ('plc' | 'goat' | …); legacy 'goofy' rows mean 'goat'.
//
// Adding a line: add an entry here + in the server mirror, build its builder
// page, flip status 'soon' → 'live'. The homepage, dashboard and waitlists
// pick it up from here.
//
// Plain classic script (no modules) so it works from file:// and any page.
(function (root) {
  var LINES = [
    {
      id: 'plc',
      name: "Pet Driver's License",
      short: 'Pet',
      audience: 'For your pet',
      maker: 'Pet License Factory',
      status: 'live',
      priceFrom: '$8.95',
      blurb: "Your pet's very own driver's license. Photo, name, stats and a signature paw, printed as a credit card skin, a real license card, or both.",
      cta: "Make your pet's license",
      url: '/pet',
      altUrl: 'https://petlicensefactory.com',
      image: '/images/preview-licences/max-woofington.webp',
      color: { ink: '#3B2FA8', tint: '#ECE9FB', dot: '#5B4FD6', panel: '#1E1B4B' }
    },
    {
      id: 'goat',
      name: 'G.O.A.T. License',
      short: 'GOAT',
      audience: 'For a friend (or yourself)',
      maker: 'Council of G.O.A.T. Affairs',
      status: 'live',
      priceFrom: '$4.95',
      priceNote: 'Standard $4.95 · Custom with photo $8.95',
      blurb: 'Nominate a legend. The Council certifies them and mails a Greatest Of All Time license, with an official certificate.',
      cta: 'Nominate a legend',
      url: '/goat',
      image: '/goofy-home/goat-card-custom.jpg',
      certificateUrl: '/goofy/certificate?line=goat',
      bookletUrl: '/goofy/booklet?line=goat',
      color: { ink: '#7A4F05', tint: '#F5EAD0', dot: '#A86E0A', panel: '#EDE4D0' }
    },
    {
      id: 'clown',
      name: 'Clown License',
      short: 'Clown',
      audience: 'For the class clown',
      maker: 'International Order of Clowns',
      status: 'live',
      priceFrom: '$4.95',
      priceNote: 'Standard $4.95 · Custom with photo $8.95',
      blurb: 'Fully licensed to honk across all 50 states. Printed on a real card and mailed with The Clown Code booklet and certificate.',
      cta: 'Certify a clown',
      url: '/clown',
      image: '/goofy-home/clown-card-custom.jpg',
      certificateUrl: '/goofy/certificate?line=clown',
      bookletUrl: '/goofy/booklet?line=clown',
      color: { ink: '#A3174F', tint: '#FADDE8', dot: '#D6336C', panel: '#F9E6EE' }
    },
    {
      id: 'bum',
      name: 'Certified Bum License',
      short: 'Bum',
      audience: 'For your freeloader bro',
      maker: 'Department of Unemployed Affairs',
      status: 'live',
      priceFrom: '$4.95',
      priceNote: 'Standard $4.95 · Custom with photo $8.95',
      blurb: 'Zero motion, maximum excuses. Printed on a real card with The Bum Code booklet and a Certificate of Zero Motion.',
      cta: 'Certify a bum',
      url: '/bum',
      image: '/goofy-home/bum-card-custom.jpg',
      certificateUrl: '/goofy/certificate?line=bum',
      bookletUrl: '/goofy/booklet?line=bum',
      color: { ink: '#223E5C', tint: '#DFE9EE', dot: '#A92629', panel: '#E6EFF2' }
    },
    {
      id: 'custom',
      name: "Zoltan's License Booth",
      short: 'Custom',
      audience: 'For literally anything',
      maker: 'The Great Zoltan (No Questions Asked)',
      status: 'live',
      priceFrom: '$8.95',
      priceNote: 'Emblem $8.95 · Custom with photo $11.95',
      blurb: 'Psst. Need a license for literally anything? Whisper your idea to our sketchy coin-op wizard and we print and mail the real card, certificate, and booklet.',
      cta: 'Visit the Wizard Booth',
      url: '/custom',
      image: '',
      certificateUrl: '/goofy/certificate?line=custom',
      bookletUrl: '/goofy/booklet?line=custom',
      color: { ink: '#6B1228', tint: '#FCE7D6', dot: '#C98A12', panel: '#180720' }
    },
    {
      id: 'forklift',
      name: 'Forklift Certified',
      short: 'Forklift',
      audience: 'For the coworker',
      status: 'soon',
      blurb: 'For the friend who has never driven a forklift. Or has, spectacularly.',
      url: '/forklift',
      color: { ink: '#9A4A00', tint: '#FCE6D2', dot: '#D9731A' }
    }
  ];

  var byId = {};
  LINES.forEach(function (l) { byId[l.id] = l; });

  root.GOOFY_LINES = {
    list: LINES,
    get: function (id) { return byId[id] || null; },
    live: function () { return LINES.filter(function (l) { return l.status === 'live'; }); },
    soon: function () { return LINES.filter(function (l) { return l.status === 'soon'; }); },
    // Which line an order row belongs to. Prefers the API's `line`, then the
    // stored brand ('goofy' is the legacy spelling of 'goat'), then the
    // order-id prefix. Anything unknown is a pet order.
    // True for any Goofy Licenses line (goat, clown, forklift…) — everything except plc.
    isGoofy: function (idOrOrder) {
      var id = typeof idOrOrder === 'string' ? idOrOrder : this.lineOf(idOrOrder);
      return !!id && id !== 'plc' && !!byId[id];
    },
    lineOf: function (order) {
      if (!order) return 'plc';
      if (order.line && byId[order.line]) return order.line;
      var b = String(order.brand || '').trim().toLowerCase();
      if (b === 'goofy' || b === 'goat') return 'goat';
      if (byId[b]) return b;
      if (/^GOOFY-/i.test(String(order.order_id || ''))) return 'goat';
      return 'plc';
    }
  };
})(typeof window !== 'undefined' ? window : this);
