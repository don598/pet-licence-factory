// Goofy Licenses: Serve R2-cached AI Custom License Backgrounds
// GET /api/custom-asset?id=ai_xxxxx_yyyyyy
// Immutable public image endpoint with CORS headers so GoofyCard canvas renders
// cleanly in the builder, success page, and Command Station Silhouette sheets.
// ---------------------------------------------------------------------------

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      },
    });
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const url = new URL(request.url);
  const id = String(url.searchParams.get('id') || '').trim();
  if (!/^ai_[a-z0-9_-]{6,40}$/i.test(id)) {
    return new Response('Invalid asset id', { status: 400 });
  }

  if (!env.CREATOR_UPLOADS) {
    return new Response('Asset storage not configured', { status: 503 });
  }

  try {
    const obj = await env.CREATOR_UPLOADS.get(`ai-custom-bg/${id}`);
    if (!obj) {
      return new Response('Not found', { status: 404 });
    }
    const headers = new Headers();
    obj.writeHttpMetadata(headers);
    if (!headers.get('Content-Type')) headers.set('Content-Type', 'image/jpeg');
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    headers.set('Access-Control-Allow-Origin', '*');
    return new Response(request.method === 'HEAD' ? null : obj.body, { status: 200, headers });
  } catch (err) {
    console.error('custom-asset error:', err);
    return new Response('Asset fetch failed', { status: 500 });
  }
}
