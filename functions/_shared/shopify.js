// ── Shopify store (Shop Campaigns test) — shared helpers ────────────────────
// A separate Shopify store sells the custom pet license through Shop /
// Shop Campaigns. Shopify buyers never see our builder at checkout, so the
// flow is "order first, design after":
//   1. Shopify "Order payment" webhook → /api/shopify-webhook creates one
//      pet_orders row per license (status 'awaiting_design', src 'shopify')
//      and emails the buyer a design link (/?design=<token>).
//   2. The buyer designs it in the normal homepage builder (design mode, no
//      Stripe) → /api/shopify-design fills in the row and flips it to 'paid',
//      so it lands in Command Station's To ship tab like any other order.
//   3. When Command Station marks it processed / shipped, we mark the Shopify
//      order fulfilled (with tracking when there is any).
//
// Env:
//   SHOPIFY_STORE_DOMAIN    xxx.myshopify.com (wrangler.toml [vars])
//   SHOPIFY_WEBHOOK_SECRET  signing secret of the webhook (admin Settings →
//                           Notifications → Webhooks), Cloudflare secret
//   SHOPIFY_CLIENT_ID / SHOPIFY_CLIENT_SECRET
//                           Dev Dashboard app credentials (client-credentials
//                           grant) used for the fulfilment sync. Optional:
//                           without them the sync is skipped.

const API_VERSION = '2025-10';

// SKU → what we print. SKUs are set on the Shopify variants.
const SKU_MAP = {
  'PLC-SKIN-1': { format: 'skin',   packQty: 1 },
  'PLC-SKIN-2': { format: 'skin',   packQty: 2 },
  'PLC-CARD-1': { format: 'card',   packQty: 1 },
  'PLC-CARD-2': { format: 'card',   packQty: 2 },
  'PLC-BUNDLE': { format: 'bundle', packQty: 1 },
};
export function itemOfSku(sku) {
  return SKU_MAP[String(sku || '').trim().toUpperCase()] || null;
}

// Shopify shipping line title → our shipping_option.
export function shippingOptionOf(order) {
  const t = ((order.shipping_lines || [])[0] || {}).title || '';
  if (/priority/i.test(t)) return 'priority';
  if (/ground|tracked/i.test(t)) return 'standard';
  return 'stamp';
}

// Lazy, idempotent columns (same self-heal pattern as submit-order.js).
export async function ensureShopifyColumns(db) {
  await db.query(`ALTER TABLE pet_orders ADD COLUMN IF NOT EXISTS shopify_order_id TEXT`);
  await db.query(`ALTER TABLE pet_orders ADD COLUMN IF NOT EXISTS design_token TEXT`);
  await db.query(`ALTER TABLE pet_orders ADD COLUMN IF NOT EXISTS design_reminder_sent_at TIMESTAMPTZ`);
  await db.query(`ALTER TABLE pet_orders ADD COLUMN IF NOT EXISTS shopify_fulfilled_at TIMESTAMPTZ`);
}

// Designs made on the Shopify product page before checkout (shopify-predesign.js).
export async function ensurePredesignTable(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS shopify_predesigns (
    token TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    design JSONB NOT NULL,
    photo TEXT,
    preview TEXT,
    used_at TIMESTAMPTZ,
    order_id TEXT
  )`);
}

// The predesign token a Shopify line item carries, if any.
export function predesignTokenOf(lineItem) {
  const props = (lineItem && lineItem.properties) || [];
  const list = Array.isArray(props) ? props : Object.entries(props).map(([name, value]) => ({ name, value }));
  const hit = list.find((p) => p && p.name === '_plf_design');
  const t = hit && String(hit.value || '').trim();
  return t && /^[0-9a-f]{24,64}$/.test(t) ? t : null;
}

export function randomToken(bytes = 18) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

// The page a buyer designs their license on.
export function designUrl(env, token) {
  const origin = (env.PLF_ORIGIN || 'https://petlicensefactory.com').replace(/\/$/, '');
  return `${origin}/?design=${encodeURIComponent(token)}#build`;
}

// ── Webhook signature ───────────────────────────────────────────────────────
// X-Shopify-Hmac-Sha256 = base64(HMAC-SHA256(raw body, secret)). Accepts the
// admin-created webhook secret and, if set, the app's client secret (webhooks
// an app subscribes are signed with that instead).
export async function verifyShopifyHmac(env, rawBody, header) {
  if (!header) return false;
  const secrets = [env.SHOPIFY_WEBHOOK_SECRET, env.SHOPIFY_CLIENT_SECRET].filter(Boolean);
  for (const secret of secrets) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody)));
    const b64 = btoa(String.fromCharCode(...sig));
    if (timingSafeEqual(b64, header.trim())) return true;
  }
  return false;
}
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// ── Admin API (client-credentials grant) ────────────────────────────────────
async function adminToken(env) {
  if (!env.SHOPIFY_STORE_DOMAIN || !env.SHOPIFY_CLIENT_ID || !env.SHOPIFY_CLIENT_SECRET) return null;
  const r = await fetch(`https://${env.SHOPIFY_STORE_DOMAIN}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: env.SHOPIFY_CLIENT_ID,
      client_secret: env.SHOPIFY_CLIENT_SECRET,
    }),
  });
  if (!r.ok) throw new Error(`Shopify token ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return (await r.json()).access_token;
}

async function adminGql(env, token, query, variables) {
  const r = await fetch(`https://${env.SHOPIFY_STORE_DOMAIN}/admin/api/${API_VERSION}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
    body: JSON.stringify({ query, variables }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.errors) throw new Error(`Shopify GraphQL ${r.status}: ${JSON.stringify(d.errors || d).slice(0, 300)}`);
  return d.data;
}

function trackingCompany(shippingOption) {
  return shippingOption === 'stamp' ? null : 'USPS';
}

// Mark the Shopify order fulfilled once EVERY license row from it has been
// printed (processed) or shipped. Called after Command Station status /
// tracking changes. Never throws: a failed sync must not break fulfilment.
export async function syncShopifyFulfillment(env, db, row) {
  try {
    if (!row || row.src !== 'shopify' || !row.shopify_order_id) return { skipped: 'not shopify' };
    const sib = await db.query(
      `SELECT status, tracking_number, shipping_option, shopify_fulfilled_at
         FROM pet_orders WHERE shopify_order_id = $1`, [row.shopify_order_id]);
    if (sib.rows.some((r) => r.shopify_fulfilled_at)) return { skipped: 'already fulfilled' };
    const done = sib.rows.every((r) => ['processed', 'shipped', 'complete'].includes(r.status));
    if (!done) return { skipped: 'other licenses still open' };

    const token = await adminToken(env);
    if (!token) return { skipped: 'no Shopify app credentials' };

    const orderGid = `gid://shopify/Order/${row.shopify_order_id}`;
    const data = await adminGql(env, token,
      `query($id:ID!){ order(id:$id){ fulfillmentOrders(first:10){ nodes{ id status } } } }`, { id: orderGid });
    const open = ((data.order && data.order.fulfillmentOrders.nodes) || [])
      .filter((f) => ['OPEN', 'IN_PROGRESS', 'SCHEDULED'].includes(f.status));
    if (!open.length) {
      await db.query(`UPDATE pet_orders SET shopify_fulfilled_at = NOW() WHERE shopify_order_id = $1`, [row.shopify_order_id]);
      return { skipped: 'nothing open on Shopify' };
    }

    const tracked = sib.rows.find((r) => (r.tracking_number || '').trim());
    const fulfillment = {
      lineItemsByFulfillmentOrder: open.map((f) => ({ fulfillmentOrderId: f.id })),
      // Our own PLF emails tell the buyer it shipped; don't double up.
      notifyCustomer: false,
    };
    if (tracked) {
      fulfillment.trackingInfo = { number: tracked.tracking_number.trim(), company: trackingCompany(tracked.shipping_option) || 'USPS' };
    }
    const res = await adminGql(env, token,
      `mutation($f:FulfillmentInput!){ fulfillmentCreate(fulfillment:$f){ fulfillment{ id status } userErrors{ field message } } }`,
      { f: fulfillment });
    const errs = res.fulfillmentCreate.userErrors || [];
    if (errs.length) throw new Error(JSON.stringify(errs));
    await db.query(`UPDATE pet_orders SET shopify_fulfilled_at = NOW() WHERE shopify_order_id = $1`, [row.shopify_order_id]);
    return { fulfilled: true };
  } catch (err) {
    console.error('Shopify fulfilment sync failed (non-fatal):', err);
    return { error: String(err && err.message || err) };
  }
}
