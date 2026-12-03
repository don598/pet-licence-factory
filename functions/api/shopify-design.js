// ── Shopify order: design a paid license (Cloudflare Pages Function) ────────
// GET  /api/shopify-design?t=<token>  → what was bought + whether it's designed
// POST /api/shopify-design            → { t, petFirstName, ..., photo, chipSize }
//      fills in the pet details on the 'awaiting_design' row and flips it to
//      'paid', so Command Station shows it under To ship.
// The token (from the design email) is the only credential, like a magic link.
// ---------------------------------------------------------------------------

import { getDb } from '../_shared/db.js';
import { plcItem } from '../_shared/pricing.js';
import { sendOrderConfirmationEmail } from '../_shared/email.js';
import { ensureShopifyColumns } from '../_shared/shopify.js';

const HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: HEADERS });
const validToken = (t) => typeof t === 'string' && /^[0-9a-f]{24,64}$/.test(t);

export async function onRequest(context) {
  const { request, env } = context;
  const db = getDb(env);
  try { await ensureShopifyColumns(db); } catch (e) { console.warn('shopify columns DDL (non-fatal):', e); }

  if (request.method === 'GET') {
    const t = new URL(request.url).searchParams.get('t');
    if (!validToken(t)) return json(404, { error: 'This design link is not valid.' });
    const r = await db.query(
      `SELECT order_id, status, variant, pack_count, customer_name, batch_id, pet_first_name
         FROM pet_orders WHERE design_token = $1`, [t]);
    const row = r.rows[0];
    if (!row) return json(404, { error: 'This design link is not valid.' });
    const item = plcItem(row.variant, row.pack_count);
    return json(200, {
      orderId: row.order_id,
      format: item.format,
      packQty: item.packQty,
      label: item.label,
      orderName: String(row.batch_id || '').replace(/^SHOPIFY-/, '#'),
      customerFirstName: String(row.customer_name || '').trim().split(/\s+/)[0] || '',
      designed: row.status !== 'awaiting_design',
      petFirstName: row.status !== 'awaiting_design' ? row.pet_first_name : '',
    });
  }

  if (request.method !== 'POST') return json(405, { error: 'Method Not Allowed' });

  let body;
  try { body = await request.json(); } catch { return json(400, { error: 'Invalid JSON' }); }
  if (!validToken(body.t)) return json(404, { error: 'This design link is not valid.' });

  const s = (v, d) => (v || d || '').toString().slice(0, 500);
  const photo = body.photo || null;
  if (!photo) return json(400, { error: "Please add your pet's photo." });
  if (photo.length > 750 * 1024) return json(400, { error: 'Photo too large. Please use a smaller image.' });
  if (!s(body.petFirstName) || !s(body.petLastName)) return json(400, { error: "Please enter your pet's name." });

  const upd = await db.query(
    `UPDATE pet_orders SET
       status = 'paid',
       pet_first_name = $2, pet_last_name = $3, dl_number = $4, dob = $5, exp_date = $6, iss_date = $7,
       addr_line1 = $8, addr_line2 = $9, sex = $10, height = $11, weight = $12, eyes = $13,
       lic_class = 'A', restrict = 'ALL', signature = $14, photo_url = $15, chip_size = $16, pet_species = $17,
       notes = regexp_replace(COALESCE(notes, ''), ' Waiting for the customer''s design\\.$', ' Designed by the customer.'),
       updated_at = NOW()
     WHERE design_token = $1 AND status = 'awaiting_design'
     RETURNING *`,
    [
      body.t,
      s(body.petFirstName), s(body.petLastName), s(body.dlNumber), s(body.dob), s(body.expDate), s(body.issDate),
      s(body.addrLine1, '456 Woofington Drive'), s(body.addrLine2, 'Tailwag, TX 76543'),
      s(body.sex), s(body.height), s(body.weight), s(body.eyeColor),
      (s(body.petFirstName) + ' ' + s(body.petLastName)).trim(),
      photo,
      body.chipSize === 'standard' ? 'standard' : 'mini',
      s(body.species).toLowerCase() || null,
    ]
  );
  const row = upd.rows[0];
  if (!row) {
    const exists = await db.query(`SELECT status FROM pet_orders WHERE design_token = $1`, [body.t]);
    if (!exists.rows.length) return json(404, { error: 'This design link is not valid.' });
    return json(409, { error: 'We already have the design for this license. Reply to your order email if you need to change it.' });
  }

  if (row.customer_email) {
    try {
      await sendOrderConfirmationEmail(env, {
        orderId: row.order_id, customerEmail: row.customer_email, customerName: row.customer_name,
        petFirstName: row.pet_first_name, petLastName: row.pet_last_name,
        packCount: row.pack_count, format: row.variant, addOn: null, chipSize: row.chip_size,
        shippingOption: row.shipping_option, total: row.total,
        shipAddrLine1: row.ship_addr_line1, shipAddrLine2: row.ship_addr_line2, shipCity: row.ship_city,
        shipState: row.ship_state, shipZip: row.ship_zip, shipCountry: row.ship_country,
      });
    } catch (e) {
      console.error('Design confirmation email failed (non-fatal):', e);
    }
  }
  return json(200, { ok: true, orderId: row.order_id });
}
