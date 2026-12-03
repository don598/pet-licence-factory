// ── Shopify "Order payment" webhook (Cloudflare Pages Function) ─────────────
// POST /api/shopify-webhook   (topic orders/paid)
// Creates one pet_orders row per license bought on the Shopify store
// (status 'awaiting_design', src 'shopify') and emails the buyer a link to
// design each one. See functions/_shared/shopify.js for the whole flow.
// ---------------------------------------------------------------------------

import { getDb } from '../_shared/db.js';
import { plcItem } from '../_shared/pricing.js';
import { sendShopifyDesignEmail } from '../_shared/email.js';
import {
  verifyShopifyHmac, itemOfSku, shippingOptionOf, ensureShopifyColumns, randomToken, designUrl,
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
    for (let i = 0; i < qty; i++) units.push({ ...it, price: li.price, title: li.variant_title || li.title || '' });
  }
  if (!units.length) return ok('no license items');

  const db = getDb(env);
  try { await ensureShopifyColumns(db); } catch (e) { console.warn('shopify columns DDL (non-fatal):', e); }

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
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const orderId = 'PLF-' + (Date.now() + i) + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    const token = randomToken();
    const item = plcItem(u.format, u.packQty);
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
        item.packQty, '$' + ((parseFloat(u.price) || 0) + (i === 0 ? shippingPaid : 0)).toFixed(2), shippingOption,
        customerName, email || null,
        (ship.address1 || '').slice(0, 200), (ship.address2 || '').slice(0, 200), (ship.city || '').slice(0, 100),
        (ship.province_code || ship.province || '').slice(0, 50), (ship.zip || '').slice(0, 20), (ship.country_code || 'US').slice(0, 5),
        `Shopify order ${orderName} (${i + 1} of ${units.length}): ${item.label}. Waiting for the customer's design.`,
      ]
    );
    links.push({ orderId, label: item.label, url: designUrl(env, token) });
  }

  if (email) {
    try {
      await sendShopifyDesignEmail(env, { to: email, customerName, orderName, links });
    } catch (e) {
      console.error('Shopify design email failed (non-fatal):', e);
    }
  }
  return ok('created ' + links.length);
}
