// ── Pet Licence Factory — Admin API (Cloudflare Pages Function) ─────────────
// POST /api/admin-api
// Body: { action, ...params }
// Auth: Bearer JWT (except for "login" action)
// ---------------------------------------------------------------------------

import { getDb } from '../_shared/db.js';
import { sendShippingNotificationEmail, sendStampShippedEmail, sendOrderConfirmationEmail, sendGoofyConfirmationEmail, sendGoofyShippedEmail } from '../_shared/email.js';
import { syncShopifyFulfillment } from '../_shared/shopify.js';
import { lineOfOrder, isGoofyOrder, WAITLIST_LINES } from '../_shared/lines.js';
import { createAndBuyLabel } from '../_shared/easypost.js';
import { attributeOrder, getPaymentIntentId, createCompCoupon } from '../_shared/affiliate.js';
import Stripe from 'stripe';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// ── Helpers ─────────────────────────────────────────────────────────────────

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS });
}

function verifyToken(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  try {
    return jwt.verify(token, env.ADMIN_JWT_SECRET);
  } catch {
    return null;
  }
}

// ── Product lines ───────────────────────────────────────────────────────────
// The line-specific columns are added lazily by submit-order / stripe-webhook
// the first time a Goofy order comes through. Probe which exist (cached once
// they all do) so list queries never reference a column that isn't there yet.
const LINE_COLS = ['brand', 'variant', 'recipient_name', 'giver_name', 'src', 'batch_id', 'self_nominate', 'custom_spec'];
let lineColsSql = null;
async function lineColumns(db) {
  if (lineColsSql) return lineColsSql;
  const r = await db.query(
    `SELECT column_name FROM information_schema.columns
      WHERE table_name = 'pet_orders' AND column_name = ANY($1)`,
    [LINE_COLS]
  );
  const have = new Set(r.rows.map((x) => x.column_name));
  const sql = LINE_COLS.map((c) => (have.has(c) ? `p.${c}` : `NULL AS ${c}`)).join(', ');
  if (have.size === LINE_COLS.length) lineColsSql = sql;
  return sql;
}

// Customer emails are per line: a goat-line order must never get a Pet
// License Factory email. Maps an order row onto the Goofy email templates.
// Goofy rows keep the builder's recipient address in addr_line1/addr_line2
// when Stripe didn't collect a separate shipping address.
function goofyEmailFields(order, overrides = {}) {
  const hasShip = !!order.ship_addr_line1;
  return {
    line:           lineOfOrder(order),
    orderId:        order.order_id,
    customerEmail:  order.customer_email,
    customerName:   order.customer_name,
    recipientName:  order.recipient_name || order.pet_first_name,
    giverName:      order.giver_name,
    variant:        order.variant,
    selfNominate:   order.self_nominate === true,
    shippingOption: order.shipping_option,
    total:          order.total,
    shipAddrLine1:  hasShip ? order.ship_addr_line1 : order.addr_line1,
    shipAddrLine2:  hasShip ? order.ship_addr_line2 : order.addr_line2,
    shipCity:       hasShip ? order.ship_city : '',
    shipState:      hasShip ? order.ship_state : '',
    shipZip:        hasShip ? order.ship_zip : '',
    shipCountry:    hasShip ? order.ship_country : '',
    ...overrides,
  };
}

// Whitelist of columns that admin can update on pet_orders
const ALLOWED_ORDER_UPDATES = ['status', 'tracking_number', 'notes', 'shipping_label_url', 'verification_error', 'addon_refunded'];

// Strip control chars, cap length — used for admin-supplied override addresses.
function clean(v, max = 200) {
  return String(v ?? '').replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, max);
}

// ── Handler ─────────────────────────────────────────────────────────────────

export async function onRequest(context) {
  const { request, env } = context;

  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (request.method !== 'POST') {
    return json(405, { error: 'Method Not Allowed' });
  }

  const db = getDb(env);

  // Parse body
  let body;
  try {
    body = await request.json();
  } catch {
    return json(400, { error: 'Invalid JSON' });
  }

  const { action } = body;
  if (!action) return json(400, { error: 'Missing action' });

  // ── Login (no JWT required) ─────────────────────────────────────────────
  if (action === 'login') {
    const { password } = body;
    if (!password) return json(400, { error: 'Missing password' });

    const hash = env.ADMIN_PASSWORD_HASH;
    if (!hash) {
      console.error('ADMIN_PASSWORD_HASH not set in environment');
      return json(500, { error: 'Server configuration error' });
    }

    const match = await bcrypt.compare(password, hash);
    if (!match) return json(401, { error: 'Invalid password' });

    const token = jwt.sign(
      { role: 'admin' },
      env.ADMIN_JWT_SECRET,
      { expiresIn: '8h' }
    );

    return json(200, { token });
  }

  // ── All other actions require valid JWT ──────────────────────────────────
  const payload = verifyToken(request, env);
  if (!payload || payload.role !== 'admin') {
    return json(401, { error: 'Unauthorized' });
  }

  // ── Actions ─────────────────────────────────────────────────────────────

  try {
    switch (action) {

      // ── Orders ──────────────────────────────────────────────────────────

      case 'list_orders': {
        const limit = Math.min(Math.max(parseInt(body.limit) || 500, 1), 1000);
        const result = await db.query(
          `SELECT p.id, p.order_id, p.status, p.created_at, p.updated_at, p.pet_first_name, p.pet_last_name,
                  p.customer_email, p.customer_name, p.shipping_option, p.total, p.pack_count, p.add_on, p.addon_refunded,
                  p.chip_size, p.tracking_number, p.notes, p.stripe_payment_id,
                  p.ship_addr_line1, p.ship_addr_line2, p.ship_city, p.ship_state, p.ship_zip, p.ship_country,
                  p.verification_error, p.verification_attempts,
                  p.affiliate_creator_id, p.affiliate_coupon_code, p.affiliate_commission_rate,
                  p.affiliate_commission_cents, p.affiliate_is_freebie,
                  p.email_status, p.email_status_at, p.email_opens, p.email_bounce_reason, p.email_last_type,
                  -- Per-email-type delivery summary {type: {status,opens,at,reason}}
                  -- so the dashboard can show a pill per email (confirmation,
                  -- stamp 'in the mail', tracked shipping, address-issue).
                  (SELECT COALESCE(json_object_agg(t.email_type,
                            json_build_object('status', t.best, 'opens', t.opens, 'at', t.at, 'reason', t.reason)), '{}'::json)
                     FROM (
                       SELECT e.email_type,
                              CASE
                                WHEN bool_or(e.event = 'spamreport')        THEN 'spamreport'
                                WHEN bool_or(e.event IN ('bounce','dropped')) THEN 'bounce'
                                WHEN bool_or(e.event IN ('open','click'))    THEN 'open'
                                WHEN bool_or(e.event = 'delivered')          THEN 'delivered'
                                WHEN bool_or(e.event = 'deferred')           THEN 'deferred'
                                WHEN bool_or(e.event = 'processed')          THEN 'processed'
                                ELSE NULL
                              END AS best,
                              COUNT(*) FILTER (WHERE e.event = 'open') AS opens,
                              MAX(e.occurred_at) AS at,
                              (ARRAY_AGG(e.reason ORDER BY e.occurred_at DESC NULLS LAST)
                                 FILTER (WHERE e.reason IS NOT NULL))[1] AS reason
                       FROM email_events e
                       WHERE e.order_id = p.order_id
                       GROUP BY e.email_type
                     ) t
                  ) AS email_by_type,
                  c.name AS affiliate_creator_name,
                  ${await lineColumns(db)}
           FROM pet_orders p
           LEFT JOIN affiliate_creators c ON c.id = p.affiliate_creator_id
           ORDER BY p.created_at DESC LIMIT $1`,
          [limit]
        );
        for (const row of result.rows) row.line = lineOfOrder(row);
        return json(200, { orders: result.rows });
      }

      case 'get_order': {
        const { id } = body;
        if (!id) return json(400, { error: 'Missing id' });
        const result = await db.query(
          `SELECT p.*, c.name AS affiliate_creator_name, c.email AS affiliate_creator_email
           FROM pet_orders p
           LEFT JOIN affiliate_creators c ON c.id = p.affiliate_creator_id
           WHERE p.id = $1`,
          [id]
        );
        if (result.rows.length === 0) return json(404, { error: 'Order not found' });
        result.rows[0].line = lineOfOrder(result.rows[0]);
        return json(200, { order: result.rows[0] });
      }

      case 'update_order': {
        const { id, updates } = body;
        if (!id || !updates) return json(400, { error: 'Missing id or updates' });

        // Read the current row first so we can detect transitions and fire emails.
        const priorRes = await db.query(
          `SELECT tracking_number, customer_email, status, shipping_option FROM pet_orders WHERE id = $1`,
          [id]
        );
        const prior = priorRes.rows[0] || {};
        const priorTracking = (prior.tracking_number || '').trim();
        const priorStatus   = (prior.status || '').trim();

        const setClauses = [];
        const values = [];
        let paramIdx = 1;

        for (const key of ALLOWED_ORDER_UPDATES) {
          if (key in updates) {
            setClauses.push(`${key} = $${paramIdx}`);
            values.push(updates[key]);
            paramIdx++;
          }
        }

        if (setClauses.length === 0) return json(400, { error: 'No valid updates' });

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        const upd = await db.query(
          `UPDATE pet_orders SET ${setClauses.join(', ')} WHERE id = $${paramIdx} RETURNING *`,
          values
        );

        const row = upd.rows[0];
        const isGoat = isGoofyOrder(row);
        let emailSent = false;

        // Shipping notification trigger: tracking number just got set
        const newTracking = ((row?.tracking_number) || '').trim();
        const crossedThreshold = !priorTracking && newTracking;
        if (crossedThreshold && row?.customer_email) {
          try {
            if (isGoat) {
              await sendGoofyShippedEmail(env, goofyEmailFields(row, { trackingNumber: row.tracking_number }));
            } else {
              await sendShippingNotificationEmail(env, {
                orderId:        row.order_id,
                customerEmail:  row.customer_email,
                petFirstName:   row.pet_first_name,
                petLastName:    row.pet_last_name,
                trackingNumber: row.tracking_number,
                shippingOption: row.shipping_option,
              });
            }
            emailSent = true;
          } catch (e) {
            console.error('Shipping email failed (non-fatal):', e);
          }
        }

        // Stamp-mail "on its way" email. Fires ONLY when the docs are PRINTED
        // (Print Docs sends notify=true) and the order advances to 'processed' —
        // never on a download or a manual status edit. 'processed' == the stamp
        // order has been printed & dropped in the mail. (The order confirmation
        // already went out at payment time via the Stripe webhook.)
        const justProcessed = body.notify === true && priorStatus !== 'processed' && row?.status === 'processed';
        if (justProcessed && row?.shipping_option === 'stamp' && row?.customer_email) {
          try {
            if (isGoat) {
              await sendGoofyShippedEmail(env, goofyEmailFields(row, { trackingNumber: '' }));
            } else {
              await sendStampShippedEmail(env, {
                orderId:       row.order_id,
                customerEmail: row.customer_email,
                petFirstName:  row.pet_first_name,
                petLastName:   row.pet_last_name,
              });
            }
            emailSent = true;
          } catch (e) {
            console.error('Stamp shipped email failed (non-fatal):', e);
          }
        }

        // Shopify-store orders: mark the Shopify order fulfilled once every
        // license from it is printed or shipped (no-op for everything else).
        let shopify;
        if (row && row.src === 'shopify' && (justProcessed || crossedThreshold || ['processed', 'shipped', 'complete'].includes(row.status))) {
          shopify = await syncShopifyFulfillment(env, db, row);
        }

        return json(200, { success: true, emailSent, shopify });
      }

      // ── Override USPS + fulfil ─────────────────────────────────────────
      // Admin escape hatch for an address_invalid order: ship the address the
      // customer actually entered (USPS false-negatives on real addresses do
      // happen), optionally lightly corrected. Captures the held auth, marks
      // the order paid, credits any affiliate, and sends the confirmation email.
      case 'force_fulfill': {
        const { id, address } = body;
        if (!id) return json(400, { error: 'Missing id' });

        const res = await db.query('SELECT * FROM pet_orders WHERE id = $1', [id]);
        const order = res.rows[0];
        if (!order) return json(404, { error: 'Order not found' });

        // 1. Optionally overwrite the shipping address with admin-supplied values.
        if (address && typeof address === 'object') {
          const a = {
            line1:   clean(address.line1),
            line2:   clean(address.line2),
            city:    clean(address.city),
            state:   clean(address.state, 2).toUpperCase(),
            zip:     clean(address.zip, 12),
            country: clean(address.country, 2).toUpperCase() || 'US',
          };
          if (!a.line1 || !a.city || !a.state || !a.zip) {
            return json(400, { error: 'Address needs at least line1, city, state, and ZIP.' });
          }
          await db.query(
            `UPDATE pet_orders SET
               ship_addr_line1 = $1, ship_addr_line2 = $2, ship_city = $3,
               ship_state = $4, ship_zip = $5, ship_country = $6, updated_at = NOW()
             WHERE id = $7`,
            [a.line1, a.line2, a.city, a.state, a.zip, a.country, id]
          );
          Object.assign(order, {
            ship_addr_line1: a.line1, ship_addr_line2: a.line2, ship_city: a.city,
            ship_state: a.state, ship_zip: a.zip, ship_country: a.country,
          });
        }

        // 2. Capture the held auth. A $0 order (e.g. 100% freebie) has no PI —
        //    that's fine, there's simply nothing to charge.
        const stripe = new Stripe(env.STRIPE_SECRET_KEY);
        let captured = false;
        let captureNote = '';
        const piId = await getPaymentIntentId(stripe, order);
        if (piId) {
          try {
            await stripe.paymentIntents.capture(piId);
            captured = true;
          } catch (err) {
            const msg = String(err?.message || err);
            if (/already.*captured/i.test(msg)) {
              captured = true;
              captureNote = 'already captured';
            } else if (/canceled|cannot capture|expired|requires_payment_method/i.test(msg)) {
              return json(409, {
                error: `Could not capture payment: ${msg}. The card hold may have expired — ask the customer to check out again.`,
              });
            } else {
              throw err;
            }
          }
        } else {
          captureNote = 'no payment intent (free order — nothing to charge)';
        }

        // 3. Mark paid + clear the verification error.
        await db.query(
          `UPDATE pet_orders SET status = 'paid', verification_error = NULL, updated_at = NOW()
           WHERE id = $1`,
          [id]
        );

        // 4. Credit the affiliate creator if a coupon/ref was used (non-fatal).
        let isFreebie = !!order.affiliate_is_freebie;
        if (order.stripe_session_id) {
          try {
            const attr = await attributeOrder(env, db, stripe, { id: order.stripe_session_id }, order.order_id);
            isFreebie = isFreebie || !!attr?.isFreebie;
          } catch (err) {
            console.error('force_fulfill affiliate attribution failed (non-fatal):', err);
          }
        }

        // 5. Send the confirmation email (non-fatal).
        if (order.customer_email) {
          try {
            if (isGoofyOrder(order)) {
              await sendGoofyConfirmationEmail(env, goofyEmailFields(order, { total: isFreebie ? 'Free' : order.total }));
            } else {
              await sendOrderConfirmationEmail(env, {
                orderId:        order.order_id,
                customerEmail:  order.customer_email,
                customerName:   order.customer_name,
                petFirstName:   order.pet_first_name,
                petLastName:    order.pet_last_name,
                packCount:      order.pack_count,
                format:         order.variant,
                addOn:          order.add_on,
                chipSize:       order.chip_size,
                shippingOption: order.shipping_option,
                // order.total is the client-submitted full price; a freebie was
                // actually $0, so don't show "$14.90" on a free creator order.
                total:          isFreebie ? 'Free' : order.total,
                shipAddrLine1:  order.ship_addr_line1,
                shipAddrLine2:  order.ship_addr_line2,
                shipCity:       order.ship_city,
                shipState:      order.ship_state,
                shipZip:        order.ship_zip,
                shipCountry:    order.ship_country,
              });
            }
          } catch (err) {
            console.error('force_fulfill confirmation email failed (non-fatal):', err);
          }
        }

        // Return the refreshed row (joined with creator name) for the UI.
        const out = await db.query(
          `SELECT p.id, p.order_id, p.status, p.created_at, p.updated_at, p.pet_first_name, p.pet_last_name,
                  p.customer_email, p.customer_name, p.shipping_option, p.total, p.pack_count, p.add_on, p.addon_refunded,
                  p.chip_size, p.tracking_number, p.notes, p.stripe_payment_id,
                  p.ship_addr_line1, p.ship_addr_line2, p.ship_city, p.ship_state, p.ship_zip, p.ship_country,
                  p.verification_error, p.verification_attempts,
                  p.affiliate_creator_id, p.affiliate_coupon_code, p.affiliate_commission_rate,
                  p.affiliate_commission_cents, p.affiliate_is_freebie,
                  c.name AS affiliate_creator_name
           FROM pet_orders p
           LEFT JOIN affiliate_creators c ON c.id = p.affiliate_creator_id
           WHERE p.id = $1`,
          [id]
        );
        return json(200, { success: true, captured, captureNote, order: out.rows[0] });
      }

      case 'delete_all_orders': {
        await db.query('DELETE FROM pet_orders');
        return json(200, { success: true });
      }

      // ── Photo replacement (non-destructive) ─────────────────────────────
      // Swap the photo used for rendering WITHOUT touching the original.
      // photo_url stays the immutable customer upload; the replacement lives
      // in active_photo_url, and revert_photo clears it to fall back to the
      // original. These dedicated actions are the ONLY write path to the photo
      // columns — photo_url is intentionally absent from ALLOWED_ORDER_UPDATES
      // so the original can never be a generic update target.
      case 'replace_photo': {
        const { id, photo } = body;
        if (!id) return json(400, { error: 'Missing id' });
        if (typeof photo !== 'string' || !/^data:image\/[a-z0-9.+-]+;base64,/i.test(photo)) {
          return json(400, { error: 'photo must be a base64 image data URL' });
        }
        // Mirror submit-order's 750KB cap so a replacement can't bloat the row.
        if (photo.length > 750 * 1024) {
          return json(400, { error: 'Replacement photo too large. Please use a smaller image.' });
        }
        const r = await db.query(
          `UPDATE pet_orders SET active_photo_url = $1, updated_at = NOW()
           WHERE id = $2 RETURNING id`,
          [photo, id]
        );
        if (r.rowCount === 0) return json(404, { error: 'Order not found' });
        return json(200, { success: true });
      }

      case 'revert_photo': {
        const { id } = body;
        if (!id) return json(400, { error: 'Missing id' });
        const r = await db.query(
          `UPDATE pet_orders SET active_photo_url = NULL, updated_at = NOW()
           WHERE id = $1 RETURNING id`,
          [id]
        );
        if (r.rowCount === 0) return json(404, { error: 'Order not found' });
        return json(200, { success: true });
      }

      // ── Shipping label (EasyPost) ──────────────────────────────────────
      case 'create_shipping_label': {
        const { id } = body;
        if (!id) return json(400, { error: 'Missing id' });

        // Load full order — need shipping address, shipping_option, pack_count, etc.
        const res = await db.query('SELECT * FROM pet_orders WHERE id = $1', [id]);
        if (res.rows.length === 0) return json(404, { error: 'Order not found' });
        const order = res.rows[0];

        if (order.status !== 'paid' && order.status !== 'shipped') {
          return json(400, { error: `Order status is "${order.status}" — must be paid first.` });
        }
        if ((order.shipping_option || 'stamp') === 'stamp') {
          return json(400, { error: 'Stamp-tier orders are hand-stamped. No label is generated.' });
        }
        if (order.tracking_number) {
          return json(400, { error: `Order already has tracking: ${order.tracking_number}` });
        }
        if (!order.ship_addr_line1 || !order.ship_city || !order.ship_state || !order.ship_zip) {
          return json(400, { error: 'Order is missing a complete shipping address.' });
        }

        // Call EasyPost
        let result;
        try {
          result = await createAndBuyLabel(env, order);
        } catch (err) {
          console.error('EasyPost error:', err);
          return json(502, { error: err.message || 'EasyPost request failed' });
        }

        // Persist tracking + label URL, flip status to 'shipped'
        await db.query(
          `UPDATE pet_orders SET
             tracking_number    = $1,
             shipping_label_url = $2,
             status             = 'shipped',
             updated_at         = NOW()
           WHERE id = $3`,
          [result.tracking_number, result.label_url, id]
        );

        // Fire shipping-notification email — tracking just transitioned empty → set
        if (order.customer_email) {
          try {
            if (isGoofyOrder(order)) {
              await sendGoofyShippedEmail(env, goofyEmailFields(order, { trackingNumber: result.tracking_number }));
            } else {
              await sendShippingNotificationEmail(env, {
                orderId:        order.order_id,
                customerEmail:  order.customer_email,
                petFirstName:   order.pet_first_name,
                petLastName:    order.pet_last_name,
                trackingNumber: result.tracking_number,
                shippingOption: order.shipping_option,
              });
            }
          } catch (e) {
            console.error('Shipping email failed (non-fatal):', e);
          }
        }

        const shopify = order.src === 'shopify'
          ? await syncShopifyFulfillment(env, db, { ...order, status: 'shipped', tracking_number: result.tracking_number })
          : undefined;

        return json(200, {
          success:         true,
          shopify,
          tracking_number: result.tracking_number,
          label_url:       result.label_url,
          rate:            result.rate,
          currency:        result.currency,
          carrier:         result.carrier,
          service:         result.service,
        });
      }

      // ── Waitlists (coming-soon lines + suggestion box) ─────────────────
      // Rows come from /api/waitlist. The table is created lazily on the first
      // signup, so a missing table just means "no signups yet".
      case 'list_waitlist': {
        const counts = Object.fromEntries(WAITLIST_LINES.map((l) => [l, 0]));
        try {
          const c = await db.query(`SELECT line, COUNT(*)::int AS n FROM plf_waitlist GROUP BY line`);
          for (const r of c.rows) counts[r.line] = r.n;
          const e = await db.query(
            `SELECT id, line, email, idea, source, created_at FROM plf_waitlist
              ORDER BY created_at DESC LIMIT 500`
          );
          const total = Object.values(counts).reduce((a, b) => a + b, 0);
          return json(200, { counts, total, entries: e.rows });
        } catch (err) {
          if (err && err.code === '42P01') return json(200, { counts, total: 0, entries: [] });
          throw err;
        }
      }

      // ── Tasks ───────────────────────────────────────────────────────────

      case 'list_tasks': {
        const result = await db.query('SELECT * FROM admin_tasks ORDER BY created_at ASC');
        return json(200, { tasks: result.rows });
      }

      case 'add_task': {
        const { text } = body;
        if (!text || typeof text !== 'string') return json(400, { error: 'Missing text' });
        const result = await db.query(
          'INSERT INTO admin_tasks (text, done) VALUES ($1, false) RETURNING *',
          [text.slice(0, 500)]
        );
        return json(200, { task: result.rows[0] });
      }

      case 'toggle_task': {
        const { id, done } = body;
        if (!id) return json(400, { error: 'Missing id' });
        await db.query('UPDATE admin_tasks SET done = $1 WHERE id = $2', [!!done, id]);
        return json(200, { success: true });
      }

      case 'delete_task': {
        const { id } = body;
        if (!id) return json(400, { error: 'Missing id' });
        await db.query('DELETE FROM admin_tasks WHERE id = $1', [id]);
        return json(200, { success: true });
      }

      // ── Mint 100%-off gift codes (single-use, 30-day expiry) ─────────────
      // Same redemption behaviour as a creator welcome freebie. No creator row,
      // so no commission is recorded when redeemed.
      case 'create_comp_code': {
        const label = (body.label || '').toString().slice(0, 80);
        const count = Math.min(Math.max(parseInt(body.count) || 1, 1), 10);
        const codes = [];
        for (let i = 0; i < count; i++) {
          const res = await createCompCoupon(env, { label });
          codes.push({ code: res.code, expiresAt: res.expiresAt });
        }
        return json(200, { codes });
      }

      // Backfill historical orders so the stored total matches what Stripe
      // actually charged (amount_total: post-discount, incl. shipping). The
      // webhook does this for new orders; this fixes ones paid before that fix.
      // Reads from Stripe + UPDATEs total only — no emails, no side effects.
      // Cursor-paged in small batches so one request stays well under the
      // Cloudflare Workers subrequest cap; the client loops until done.
      case 'reconcile_totals': {
        const stripe = new Stripe(env.STRIPE_SECRET_KEY);
        const limit  = Math.min(Math.max(parseInt(body.limit) || 20, 1), 50);
        const cursor = parseInt(body.cursor) || null;   // process orders with id < cursor

        const res = await db.query(
          `SELECT id, order_id, total, stripe_session_id, stripe_payment_intent
             FROM pet_orders
            WHERE status <> 'pending'
              AND (stripe_session_id IS NOT NULL
                   OR (stripe_payment_intent IS NOT NULL AND stripe_payment_intent <> ''))
              AND ($1::int IS NULL OR id < $1)
            ORDER BY id DESC
            LIMIT $2`,
          [cursor, limit]
        );

        let checked = 0, updated = 0, failed = 0, lastId = null;
        const changes = [];
        for (const o of res.rows) {
          checked++; lastId = o.id;
          let cents = null;
          try {
            if (o.stripe_session_id) {
              const s = await stripe.checkout.sessions.retrieve(o.stripe_session_id);
              if (Number.isFinite(s?.amount_total)) cents = s.amount_total;
            }
          } catch (e) { /* fall through to the PaymentIntent */ }
          if (cents === null && o.stripe_payment_intent) {
            try {
              const pi = await stripe.paymentIntents.retrieve(o.stripe_payment_intent);
              const a = pi?.amount_received ?? pi?.amount;
              if (Number.isFinite(a)) cents = a;
            } catch (e) { /* leave null — counted as failed below */ }
          }
          if (cents === null) { failed++; continue; }
          const newTotal = '$' + (cents / 100).toFixed(2);
          if (newTotal !== o.total) {
            await db.query('UPDATE pet_orders SET total = $1, updated_at = NOW() WHERE id = $2', [newTotal, o.id]);
            updated++;
            changes.push({ orderId: o.order_id, from: o.total || '—', to: newTotal });
          }
        }

        const done = res.rows.length < limit;
        return json(200, { checked, updated, failed, changes, nextCursor: done ? null : lastId, done });
      }

      // Read-only lookup of the contact info Stripe collected at checkout for
      // this order — surfaced on the dashboard when the order-confirmation
      // email bounces, so an admin has another way to reach the customer
      // (phone, a corrected email, etc). Never returns card/payment details.
      case 'get_stripe_contact': {
        const { id } = body;
        if (!id) return json(400, { error: 'Missing id' });

        const res = await db.query(
          `SELECT id, order_id, customer_email, stripe_session_id, stripe_payment_intent
             FROM pet_orders WHERE id = $1`,
          [id]
        );
        if (res.rows.length === 0) return json(404, { error: 'Order not found' });
        const order = res.rows[0];

        // $0 freebie/gift-code orders (and any legacy row that never reached
        // Stripe) have neither field — nothing to look up.
        if (!order.stripe_session_id && !order.stripe_payment_intent) {
          return json(200, {
            hasSession: false,
            message: 'No Stripe session on this order — likely a $0 freebie/gift-code order, which never goes through a paid checkout.',
          });
        }

        const stripe = new Stripe(env.STRIPE_SECRET_KEY);
        let cd = null;
        try {
          if (order.stripe_session_id) {
            const session = await stripe.checkout.sessions.retrieve(order.stripe_session_id);
            cd = session?.customer_details || null;
            // Shipping name/address lives in a separate object from billing
            // customer_details — fall back to it if billing details are thin.
            if (session?.shipping_details) {
              cd = cd || {};
              if (!cd.name) cd.name = session.shipping_details.name || null;
              if (!cd.address) cd.address = session.shipping_details.address || null;
            }
          }
          if (!cd && order.stripe_payment_intent) {
            // Fallback for the rare row with a PaymentIntent but no stored
            // session id. Uses only the PI's own shipping/receipt fields —
            // no charge/payment_method expansion, so no card data in reach.
            const pi = await stripe.paymentIntents.retrieve(order.stripe_payment_intent);
            cd = {
              name:    pi?.shipping?.name || null,
              email:   pi?.receipt_email || null,
              phone:   pi?.shipping?.phone || null,
              address: pi?.shipping?.address || null,
            };
          }
        } catch (err) {
          console.error('get_stripe_contact: Stripe retrieve failed:', err);
          return json(502, { error: 'Could not retrieve Stripe contact info: ' + (err.message || err) });
        }

        if (!cd) {
          return json(200, {
            hasSession: true, name: null, email: null, phone: null, address: null,
            message: 'Stripe has a session for this order but recorded no customer contact details.',
          });
        }

        const email = cd.email || null;
        const addr = cd.address || null;

        return json(200, {
          hasSession: true,
          name:  cd.name  || null,
          email,
          phone: cd.phone || null,
          address: addr ? {
            line1:       addr.line1       || null,
            line2:       addr.line2       || null,
            city:        addr.city        || null,
            state:       addr.state       || null,
            postal_code: addr.postal_code || null,
            country:     addr.country     || null,
          } : null,
          emailMatchesBounced: !!(email && order.customer_email
            && email.trim().toLowerCase() === String(order.customer_email).trim().toLowerCase()),
        });
      }

      // Bounce-recovery resend: the Stripe contact lookup above surfaced an
      // email that differs from the one that bounced — send the standard
      // order confirmation to that address and, on success, correct
      // customer_email so future shipping/tracking emails land too. Refuses
      // unless the order's *current* address actually has a bounce/dropped
      // event on file, so this can't be used as a generic "change email"
      // backdoor. Re-running it after a successful resend fails the
      // "differs from current" check by design — that's the idempotency
      // guard, not a bug.
      case 'resend_confirmation_to': {
        const { id, email } = body;
        if (!id) return json(400, { error: 'Missing id' });

        const target = String(email || '').trim();
        if (!target || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
          return json(400, { error: 'Please provide a valid email address.' });
        }

        const res = await db.query('SELECT * FROM pet_orders WHERE id = $1', [id]);
        const order = res.rows[0];
        if (!order) return json(404, { error: 'Order not found' });

        if (!order.customer_email) {
          return json(400, { error: 'This order has no customer email on file to recover from.' });
        }
        if (target.toLowerCase() === String(order.customer_email).trim().toLowerCase()) {
          return json(400, {
            error: 'That email matches the order\'s current address — nothing to resend to. '
              + '(If you already resent to this address, the order was already updated — that\'s expected.)',
          });
        }

        // This action is only for bounce recovery, not a general "resend to
        // whoever" tool — require an actual bounce/dropped event against the
        // order's current email.
        const bounced = await db.query(
          `SELECT 1 FROM email_events
             WHERE order_id = $1 AND event IN ('bounce', 'dropped')
               AND lower(email) = lower($2)
             LIMIT 1`,
          [order.order_id, order.customer_email]
        );
        if (bounced.rows.length === 0) {
          return json(400, {
            error: 'No bounced/dropped email event on record for this order\'s current address — resend-to-new-email is only for bounce recovery.',
          });
        }

        let sendResult;
        try {
          sendResult = isGoofyOrder(order)
            ? await sendGoofyConfirmationEmail(env, goofyEmailFields(order, {
                customerEmail: target,
                total: order.affiliate_is_freebie ? 'Free' : order.total,
              }))
            : await sendOrderConfirmationEmail(env, {
            orderId:        order.order_id,
            customerEmail:  target,
            customerName:   order.customer_name,
            petFirstName:   order.pet_first_name,
            petLastName:    order.pet_last_name,
            packCount:      order.pack_count,
            format:         order.variant,
            addOn:          order.add_on,
            chipSize:       order.chip_size,
            shippingOption: order.shipping_option,
            // Mirrors force_fulfill: order.total is the client-submitted full
            // price, but a 100%-off creator freebie actually cost $0.
            total:          order.affiliate_is_freebie ? 'Free' : order.total,
            shipAddrLine1:  order.ship_addr_line1,
            shipAddrLine2:  order.ship_addr_line2,
            shipCity:       order.ship_city,
            shipState:      order.ship_state,
            shipZip:        order.ship_zip,
            shipCountry:    order.ship_country,
          });
        } catch (err) {
          console.error('resend_confirmation_to: send failed:', err);
          return json(502, { error: 'Could not send confirmation email: ' + (err.message || err) });
        }

        if (sendResult && sendResult.skipped) {
          return json(502, { error: 'Email send was skipped (' + (sendResult.reason || 'no SendGrid key configured') + ') — order was not updated.' });
        }
        if (sendResult && sendResult.success === false) {
          return json(502, { error: 'SendGrid rejected the send: ' + (sendResult.error || 'unknown error') + ' — order was not updated.' });
        }

        const previousEmail = order.customer_email;
        await db.query(
          `UPDATE pet_orders SET customer_email = $1, updated_at = NOW() WHERE id = $2`,
          [target, id]
        );

        return json(200, { success: true, previousEmail, newEmail: target, orderId: order.order_id });
      }

      default:
        return json(400, { error: `Unknown action: ${action}` });
    }
  } catch (err) {
    console.error('Admin API error:', err);
    return json(500, { error: err.message });
  }
}
