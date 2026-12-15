// ── Goofy Licenses — Product Line Registry (SERVER) ─────────────────────────
// Server mirror of public/lines.js (the client registry, which carries the
// display copy, colors and links). Keep ids/names/status in sync when adding
// a line.
//
// An order's line is stored in pet_orders.brand. 'goofy' is the legacy
// spelling of 'goat' (used before the house brand had more than one line);
// lineOfBrand() folds it in so both read the same everywhere.

export const LINES = {
  plc:      { id: 'plc',      name: "Pet Driver's License",  status: 'live' },
  goat:     { id: 'goat',     name: 'G.O.A.T. License',      status: 'live', licenceNo: 'GOAT-0001',   authority: 'The Council of G.O.A.T. Affairs', descriptor: 'GOAT' },
  clown:    { id: 'clown',    name: 'Clown License',         status: 'live', licenceNo: 'HONK-777-LOL', authority: 'International Order of Clowns',  descriptor: 'CLOWN' },
  bum:      { id: 'bum',      name: 'Certified Bum License', status: 'live', licenceNo: 'BROKE-000-JOB', authority: 'Department of Unemployed Affairs', descriptor: 'BUM' },
  custom:   { id: 'custom',   name: "Zoltan's Custom License", status: 'live', licenceNo: 'WIZ-777-VIP', authority: "The Great Zoltan's License Booth", descriptor: 'ZOLTAN' },
  forklift: { id: 'forklift', name: 'Forklift Certified',    status: 'soon' },
};

// Lines that take waitlist signups (plus the free-text suggestion box).
export const WAITLIST_LINES = Object.values(LINES)
  .filter((l) => l.status === 'soon')
  .map((l) => l.id)
  .concat('suggest');

// Who customer emails come from, per line (lines not listed use the default
// Pet License Factory sender). goofylicenses.com is domain-authenticated in
// SendGrid (em5789 + s1/s2 DKIM CNAMEs in Cloudflare DNS), and Cloudflare
// Email Routing forwards hello@goofylicenses.com to contact@creditcardart.com,
// so replies land in the same inbox as everything else.
export const LINE_SENDER = {
  goat:   { name: 'The Council of G.O.A.T. Affairs',   email: 'hello@goofylicenses.com' },
  clown:  { name: 'International Order of Clowns',     email: 'hello@goofylicenses.com' },
  bum:    { name: 'Department of Unemployed Affairs',  email: 'hello@goofylicenses.com' },
  custom: { name: "The Great Zoltan's License Booth",  email: 'hello@goofylicenses.com' },
};

export function lineOfBrand(brand) {
  const b = String(brand || '').trim().toLowerCase();
  if (b === 'goofy' || b === 'goat') return 'goat';
  return LINES[b] ? b : 'plc';
}

export function isGoofyLine(brand) {
  const l = lineOfBrand(brand);
  return l !== 'plc' && !!(LINES[l] && LINES[l].status === 'live');
}

export function isGoofyOrder(row) {
  return lineOfOrder(row) !== 'plc';
}

// Line of an order row: its stored brand first; rows from before the brand
// column (or with the default 'plc') fall back to the GOOFY- id prefix, which
// only the G.O.A.T. checkout has ever issued.
export function lineOfOrder(row) {
  const fromBrand = lineOfBrand(row && row.brand);
  if (fromBrand !== 'plc') return fromBrand;
  return /^GOOFY-/i.test(String((row && row.order_id) || '')) ? 'goat' : 'plc';
}
