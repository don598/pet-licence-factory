// ── Shopify "Order payment" webhook (Cloudflare Pages Function) ─────────────
// POST /api/shopify-webhook   (topic orders/paid)
// Creates one pet_orders row per license bought on the Shopify store
// (src 'shopify'). If the buyer designed it on the product page before
// checkout (cart property _plf_design → shopify_predesigns), the row is filled
// in and goes straight to 'paid' (To ship) with the normal confirmation email.
// Otherwise (e.g. a Shop app direct checkout) it is 'awaiting_design' and the
// buyer is emailed a link to design it. See functions/_shared/shopify.js.
// ---------------------------------------------------------------------------

import { getDb } from '../_shared/db.js';
import { plcItem } from '../_shared/pricing.js';
import { sendShopifyDesignEmail, sendOrderConfirmationEmail } from '../_shared/email.js';
import {
  verifyShopifyHmac, itemOfSku, shippingOptionOf, ensureShopifyColumns, ensurePredesignTable,
  predesignTokenOf, randomToken, designUrl,
} from '../_shared/shopify.js';

const ok = (body = 'ok') => new Response(body, { status: 200 });

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });

  const raw = await request.text();
  if (!(await verifyShopifyHmac(env, raw, request.headers.get('X-Shopify-Hmac-Sha256')))) {
    return new Response('Unauthorized', { status: 401 });
  }

  const topic = request.headers.get('X-Shopify-Topic') || '';
  if (topic && topic !== 'orders/paid') return ok('ignored topic');

  let order;
  try { order = JSON.parse(raw); } catch { return new Response('Bad JSON', { status: 400 }); }
  if (!order || !order.id) return new Response('Bad order', { status: 400 });

  // One license row per unit. A 2-pack is one license printed twice; buying
  // quantity 2 of a style means two designs (likely two pets).
  const units = [];
  for (const li of order.line_items || []) {
    const it = itemOfSku(li.sku);
    if (!it) continue;
    const qty = Math.max(1, Math.min(10, parseInt(li.quantity, 10) || 1));
    const pre = predesignTokenOf(li);
    for (let i = 0; i < qty; i++) units.push({ ...it, price: li.price, title: li.variant_title || li.title || '', pre });
  }
  if (!units.length) return ok('no license items');

  const db = getDb(env);
  try { await ensureShopifyColumns(db); await ensurePredesignTable(db); } catch (e) { console.warn('shopify DDL (non-fatal):', e); }

  const shopifyId = String(order.id);
  // Shopify retries webhooks; never create the rows twice.
  const dup = await db.query(`SELECT 1 FROM pet_orders WHERE shopify_order_id = $1 LIMIT 1`, [shopifyId]);
  if (dup.rows.length) return ok('duplicate');

  const ship = order.shipping_address || {};
  const cust = order.customer || {};
  const customerName = (ship.name || [cust.first_name, cust.last_name].filter(Boolean).join(' ') || '').slice(0, 200);
  const email = (order.email || order.contact_email || cust.email || '').trim().slice(0, 200);
  const shippingOption = shippingOptionOf(order);
  const orderName = String(order.name || '').slice(0, 40);           // e.g. "#1001"
  const batchId = 'SHOPIFY-' + orderName.replace(/[^0-9A-Za-z]/g, '');
  // Paid shipping goes on the first row so order totals add up to what was charged.
  const shippingPaid = parseFloat(((order.shipping_lines || [])[0] || {}).price) || 0;

  const links = [];
  const designed = [];
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const orderId = 'PLF-' + (Date.now() + i) + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    const token = randomToken();
    const item = plcItem(u.format, u.packQty);
    const total = '$' + ((parseFloat(u.price) || 0) + (i === 0 ? shippingPaid : 0)).toFixed(2);

    // Designed on the product page before checkout?
    let pre = null;
    if (u.pre) {
      const r = await db.query(`SELECT design, photo FROM shopify_predesigns WHERE token = $1`, [u.pre]);
      pre = r.rows[0] || null;
    }
    if (pre) {
      const d = typeof pre.design === 'string' ? JSON.parse(pre.design) : pre.design;
      const ins = await db.query(
        `INSERT INTO pet_orders (
           order_id, status, brand, src, variant, batch_id, shopify_order_id, design_token,
           pack_count, total, shipping_option, chip_size,
           customer_name, customer_email,
           ship_addr_line1, ship_addr_line2, ship_city, ship_state, ship_zip, ship_country,
           pet_first_name, pet_last_name, dl_number, dob, exp_date, iss_date, addr_line1, addr_line2,
           sex, height, weight, eyes, lic_class, restrict, signature, photo_url, pet_species, notes
         ) VALUES ($1,'paid','plc','shopify',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,
                   $18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,'A','ALL',$30,$31,$32,$33)
         RETURNING *`,
        [
          orderId, item.format, batchId, shopifyId, token,
          item.packQty, total, shippingOption, d.chipSize === 'standard' ? 'standard' : 'mini',
          customerName, email || null,
          (ship.address1 || '').slice(0, 200), (ship.address2 || '').slice(0, 200), (ship.city || '').slice(0, 100),
          (ship.province_code || ship.province || '').slice(0, 50), (ship.zip || '').slice(0, 20), (ship.country_code || 'US').slice(0, 5),
          d.petFirstName || '', d.petLastName || '', d.dlNumber || '', d.dob || '', d.expDate || '', d.issDate || '',
          d.addrLine1 || '', d.addrLine2 || '', d.sex || '', d.height || '', d.weight || '', d.eyeColor || '',
          ((d.petFirstName || '') + ' ' + (d.petLastName || '')).trim(), pre.photo, d.species || null,
          `Shopify order ${orderName} (${i + 1} of ${units.length}): ${item.label}. Designed on the product page before checkout.`,
        ]
      );
      await db.query(`UPDATE shopify_predesigns SET used_at = COALESCE(used_at, NOW()), order_id = COALESCE(order_id, $2) WHERE token = $1`, [u.pre, orderId]);
      designed.push(ins.rows[0]);
      continue;
    }

    await db.query(
      `INSERT INTO pet_orders (
         order_id, status, brand, src, variant, batch_id, shopify_order_id, design_token,
         pack_count, total, shipping_option, chip_size,
         customer_name, customer_email,
         ship_addr_line1, ship_addr_line2, ship_city, ship_state, ship_zip, ship_country,
         notes
       ) VALUES ($1,'awaiting_design','plc','shopify',$2,$3,$4,$5,$6,$7,$8,'mini',$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [
        orderId, item.format, batchId, shopifyId, token,
        item.packQty, total, shippingOption,
        customerName, email || null,
        (ship.address1 || '').slice(0, 200), (ship.address2 || '').slice(0, 200), (ship.city || '').slice(0, 100),
        (ship.province_code || ship.province || '').slice(0, 50), (ship.zip || '').slice(0, 20), (ship.country_code || 'US').slice(0, 5),
        `Shopify order ${orderName} (${i + 1} of ${units.length}): ${item.label}. Waiting for the customer's design.`,
      ]
    );
    links.push({ orderId, label: item.label, url: designUrl(env, token) });
  }

  if (email && links.length) {
    try {
      await sendShopifyDesignEmail(env, { to: email, customerName, orderName, links });
    } catch (e) {
      console.error('Shopify design email failed (non-fatal):', e);
    }
  }
  for (const row of designed) {
    if (!row.customer_email) continue;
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
      console.error('Shopify confirmation email failed (non-fatal):', e);
    }
  }
  return ok(`created ${designed.length} designed, ${links.length} awaiting design`);
}
