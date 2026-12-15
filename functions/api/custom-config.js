// Goofy Licenses: Custom AI Studio Client Config + Signed Anti-Bot Challenge
// GET /api/custom-config
// Returns:
//   - turnstileSiteKey: public Cloudflare Turnstile site key (if configured)
//   - challenge: { ts, nonce, diff, sig } short-lived HMAC-signed token for
//     lightweight browser proof-of-work + single-use replay protection.
// ---------------------------------------------------------------------------

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), { status: 405, headers: CORS_HEADERS });
  }

  const secret = env.ADMIN_JWT_SECRET || env.OPENROUTER_API_KEY || env.GEMINI_API_KEY || 'goofy-wizard-local-dev';
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'local';
  const ts = Date.now();
  const rnd = new Uint8Array(12);
  crypto.getRandomValues(rnd);
  const nonce = Array.from(rnd).map((b) => b.toString(16).padStart(2, '0')).join('');
  // Difficulty 14 leading zero bits: ~16k SHA-256 hashes (~25-60ms in a real browser,
  // completely invisible to humans while adding friction to naive HTTP scripts).
  const diff = 14;
  const sig = await hmacHex(secret, `wiz:${ts}:${nonce}:${diff}:${ip}`);

  const dailyLimit = Math.max(1, Math.min(20, parseInt(env.AI_GEN_DAILY_LIMIT || '3', 10) || 3));

  return new Response(JSON.stringify({
    turnstileSiteKey: env.TURNSTILE_SITE_KEY || '',
    dailyLimit,
    challenge: { ts, nonce, diff, sig },
  }), { status: 200, headers: CORS_HEADERS });
}
