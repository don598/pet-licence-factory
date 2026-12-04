// ── Shopify store: design BEFORE checkout (Cloudflare Pages Function) ───────
// The Shopify product page opens our builder in an iframe (/shopify-builder,
// embed mode). When the buyer finishes, the builder POSTs the design here and
// gets a token back; the store puts that token on the cart item as the
// hidden line item property `_plf_design`. When the paid order arrives,
// /api/shopify-webhook looks the token up and fills the license in, so the
// buyer is never asked to design again.
//
// POST /api/shopify-predesign            → { token }
// GET  /api/shopify-predesign?preview=T  → the rendered license preview (JPEG)
// ---------------------------------------------------------------------------

import { getDb } from '../_shared/db.js';
import { ensurePredesignTable, randomToken } from '../_shared/shopify.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS },
});

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const db = getDb(env);
  try { await ensurePredesignTable(db); } catch (e) { console.warn('predesign DDL (non-fatal):', e); }

  if (request.method === 'GET') {
    const t = new URL(request.url).searchParams.get('preview') || '';
    if (!/^[0-9a-f]{24,64}$/.test(t)) return new Response('Not found', { status: 404 });
    const r = await db.query(`SELECT preview FROM shopify_predesigns WHERE token = $1`, [t]);
    const dataUrl = r.rows[0] && r.rows[0].preview;
    const m = dataUrl && /^data:(image\/(?:jpeg|png));base64,(.+)$/.exec(dataUrl);
    if (!m) return new Response('Not found', { status: 404 });
    const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
    return new Response(bytes, { headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=3600' } });
  }

  if (request.method !== 'POST') return json(405, { error: 'Method Not Allowed' });

  let body;
  try { body = await request.json(); } catch { return json(400, { error: 'Invalid JSON' }); }
  const s = (v, d) => (v || d || '').toString().slice(0, 500);
  if (!body.photo) return json(400, { error: "Please add your pet's photo." });
  if (body.photo.length > 750 * 1024) return json(400, { error: 'Photo too large. Please use a smaller image.' });
  if (!s(body.petFirstName) || !s(body.petLastName)) return json(400, { error: "Please enter your pet's name." });
  const preview = typeof body.preview === 'string' && body.preview.length < 600 * 1024 ? body.preview : null;

  const design = {
    petFirstName: s(body.petFirstName), petLastName: s(body.petLastName),
    dlNumber: s(body.dlNumber), dob: s(body.dob), expDate: s(body.expDate), issDate: s(body.issDate),
    addrLine1: s(body.addrLine1, '456 Woofington Drive'), addrLine2: s(body.addrLine2, 'Tailwag, TX 76543'),
    sex: s(body.sex), height: s(body.height), weight: s(body.weight), eyeColor: s(body.eyeColor),
    species: s(body.species).toLowerCase(), chipSize: body.chipSize === 'standard' ? 'standard' : 'mini',
    format: s(body.format), packQty: parseInt(body.packQty, 10) === 2 ? 2 : 1,
  };

  // Opportunistic cleanup: designs nobody bought within 30 days.
  try { await db.query(`DELETE FROM shopify_predesigns WHERE created_at < NOW() - INTERVAL '30 days' AND used_at IS NULL`); } catch {}

  const token = randomToken();
  await db.query(
    `INSERT INTO shopify_predesigns (token, design, photo, preview) VALUES ($1, $2, $3, $4)`,
    [token, JSON.stringify(design), body.photo, preview]);
  return json(200, { token });
}
