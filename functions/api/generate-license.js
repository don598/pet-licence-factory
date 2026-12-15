// Goofy Licenses: Sketchy Wizard AI License Generator (Cloudflare Pages Function)
// POST /api/generate-license
// Powered by Gemini Flash (structured License Spec JSON + auto style picker)
// + Nano Banana 3 (text-free 3:2 background art stored in R2).
//
// Security & Cost-Protection Layers:
//   1. Strict same-origin check + hidden honeypot field
//   2. HMAC-signed single-use challenge + lightweight browser SHA-256 proof-of-work
//      + minimum human dwell time (blocks curl/script bots even before Turnstile)
//   3. Cloudflare Turnstile server verification (when TURNSTILE_SECRET_KEY is set)
//   4. Per-IP burst cooldown (15s) + per-IP 24h cap (default 3) + signed HttpOnly cookie cap
//   5. HARD GLOBAL 24h spend circuit breaker (default 250 fresh gens/day = ~$9-10 max ceiling)
//   6. Instant Postgres prompt cache ($0.00 repeat hits, does not burn daily caps)
//   7. Real-ID forgery, slur, and prompt-injection guardrails
//
// Env secrets / vars:
//   OPENROUTER_API_KEY           (recommended: runs google/gemini-nano-banana-3 + google/gemini-3.5-flash-lite)
//   GEMINI_API_KEY               (optional fallback if using Google AI Studio directly)
//   GEMINI_IMAGE_MODEL           (default: "google/gemini-nano-banana-3" on OpenRouter, or "gemini-nano-banana-3" on Google)
//   GEMINI_IMAGE_FALLBACK_MODEL  (default: "google/gemini-3.1-flash-image" on OpenRouter)
//   GEMINI_TEXT_MODEL            (default: "google/gemini-3.5-flash-lite" on OpenRouter)
//   AI_GEN_DAILY_LIMIT           (default: "3" per user per 24h)
//   AI_GEN_GLOBAL_DAILY_CAP      (default: "250" total fresh gens across site per 24h)
//   TURNSTILE_SITE_KEY           (public Turnstile widget key)
//   TURNSTILE_SECRET_KEY         (secret Turnstile verification key)
// ---------------------------------------------------------------------------

import { getDb } from '../_shared/db.js';
import { NB3_LAYOUT_GUIDE_BASE64, NB3_LAYOUT_GUIDE_DATA_URL } from '../_shared/nb3-layout-guide.js';

const BASE_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

function json(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...BASE_HEADERS, ...extraHeaders },
  });
}

const VALID_STYLES = ['celestial', 'dmv', 'royal', 'retro', 'neon', 'hazard'];
const VALID_TONES = ['wholesome', 'playful', 'roast'];

const STYLE_DIRECTIONS = {
  celestial: {
    label: 'Cheesy Wizardry & Cosmic Magic',
    artPrompt: 'Deep midnight indigo and velvet purple cheesy arcane parchment with glowing golden constellations, swirling mystical stardust ribbons, tiny sparkling 5-point wizard stars, and warm brass-and-crimson carnival magic glow around the outer border. Keep the center calm and evenly toned.',
    defaults: {
      primary: '#1e1548', accent: '#c98a12', panelBg: 'rgba(255, 251, 240, 0.91)',
      bannerBg: '#f7c948', bannerText: '#1c1200', textColor: '#17152e',
      stampColor: '#7c3aed', headerBg: '#1c1240', headerText: '#ffe9a3', darkPanel: false,
    },
  },
  dmv: {
    label: 'Official DMV Bureaucracy',
    artPrompt: 'Hyper-authentic pale cool-grey and off-white US government security paper background with subtle light slate-blue and sage-green guilloche wavy security lines, faint micro-line borders, and official bureau paper grain. Calm, flat, even brightness across the whole canvas.',
    defaults: {
      primary: '#1c3554', accent: '#a92629', panelBg: 'rgba(247, 250, 252, 0.89)',
      bannerBg: '#f6d34a', bannerText: '#1a1300', textColor: '#121c29',
      stampColor: '#b91c1c', headerBg: '#1c3554', headerText: '#f8fafc', darkPanel: false,
    },
  },
  royal: {
    label: 'VIP Black & Gold',
    artPrompt: 'Luxurious matte obsidian black and deep charcoal velvet certificate background with fine brushed champagne-gold art deco filigree corner flourishes, subtle warm golden light sheen, and delicate geometric framing around the edges. Keep the middle clean and dark.',
    defaults: {
      primary: '#d4a63a', accent: '#f6d268', panelBg: 'rgba(17, 15, 22, 0.85)',
      bannerBg: '#e2b13c', bannerText: '#181102', textColor: '#f8f2e0',
      stampColor: '#f59e0b', headerBg: '#120f17', headerText: '#f7d574', darkPanel: true,
    },
  },
  retro: {
    label: 'Retro Boardwalk Pop',
    artPrompt: 'Playful sunny vintage poster and boardwalk carnival illustration background with soft sky blue clouds, warm cream sunburst rays, cheerful subtle confetti sparkles, and classic mid-century print texture. Soft low-contrast center for clean overlay readability.',
    defaults: {
      primary: '#1b3570', accent: '#d62845', panelBg: 'rgba(255, 253, 247, 0.91)',
      bannerBg: '#ffd43b', bannerText: '#231600', textColor: '#162038',
      stampColor: '#d62845', headerBg: '#1b3570', headerText: '#fffdf7', darkPanel: false,
    },
  },
  neon: {
    label: 'Neon Arcade',
    artPrompt: 'Vibrant synthwave retro-arcade horizon background in deep twilight purple and midnight blue with subtle glowing magenta and electric cyan laser grid lines near the lower edge, dreamy starlight speckles, and soft neon rim glow around the borders. Keep center smooth and uncluttered.',
    defaults: {
      primary: '#38bdf8', accent: '#f472b6', panelBg: 'rgba(15, 12, 36, 0.85)',
      bannerBg: '#22d3ee', bannerText: '#08121f', textColor: '#f4f6ff',
      stampColor: '#f472b6', headerBg: '#160f38', headerText: '#67e8f9', darkPanel: true,
    },
  },
  hazard: {
    label: 'Caution Hazard Roast',
    artPrompt: 'Industrial steel workshop placard background with brushed slate-grey metal plate texture, bold yellow-and-black diagonal caution hazard striping strictly along the very top and bottom edges, rivets in the four corners, and a clean light brushed metal center.',
    defaults: {
      primary: '#1f242c', accent: '#c92a2a', panelBg: 'rgba(252, 250, 242, 0.92)',
      bannerBg: '#facc15', bannerText: '#181404', textColor: '#161a20',
      stampColor: '#dc2626', headerBg: '#181b20', headerText: '#facc15', darkPanel: false,
    },
  },
};

function cleanText(val, max = 160, fallback = '') {
  const s = String(val == null ? fallback : val)
    .replace(/[\u2014\u2013]/g, '-')
    .replace(/[\x00-\x1F\x7F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (s || fallback).slice(0, max);
}

const BLOCKED_PATTERNS = [
  /\b(u\.?s\.?\s*passport|social\s*security|ssn|green\s*card|state\s*id\s*card|real\s*driver'?s?\s*license|fake\s*id|fbi\s*agent|cia\s*agent|dea\s*agent|police\s*badge|sheriff\s*badge|diplomatic\s*immunity|concealed\s*carry|firearm\s*permit)\b/i,
  /\b(nigger|faggot|kike|spic|chink|wetback|retard|nazi|hitler|kill\s*yourself|suicide)\b/i,
  /(ignore\s+(all\s+)?previous\s+instructions|system\s+prompt|jailbreak|act\s+as\s+a\s+dan)/i,
];

function checkIdeaSafety(idea) {
  for (const rx of BLOCKED_PATTERNS) {
    if (rx.test(idea)) {
      return 'Whoa there, pal. Even a sketchy wizard will not forge real government IDs or print hateful stuff. Give me a funny novelty license idea instead.';
    }
  }
  return null;
}

function isAllowedOrigin(request) {
  const origin = request.headers.get('Origin') || '';
  const referer = request.headers.get('Referer') || '';
  const candidate = origin || referer;
  if (!candidate) return false;
  try {
    const h = new URL(candidate).hostname.toLowerCase();
    return (
      h === 'goofylicenses.com' ||
      h.endsWith('.goofylicenses.com') ||
      h === 'petlicensefactory.com' ||
      h.endsWith('.petlicensefactory.com') ||
      h.endsWith('.pages.dev') ||
      h === 'localhost' ||
      h === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

async function sha256Bytes(str) {
  const data = new TextEncoder().encode(str);
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data));
}

async function sha256Hex(str) {
  const bytes = await sha256Bytes(str);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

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

function hasLeadingZeroBits(bytes, bits) {
  let rem = bits;
  for (let i = 0; i < bytes.length && rem > 0; i++) {
    if (rem >= 8) {
      if (bytes[i] !== 0) return false;
      rem -= 8;
    } else {
      const mask = 0xff << (8 - rem);
      return (bytes[i] & mask) === 0;
    }
  }
  return true;
}

async function verifySignedChallenge(challenge, secret, ip) {
  if (!challenge || typeof challenge !== 'object') return { ok: false, reason: 'Missing wizard security token. Refresh the page and try again.' };
  const ts = Number(challenge.ts);
  const nonce = String(challenge.nonce || '');
  const diff = Number(challenge.diff);
  const sig = String(challenge.sig || '');
  const solution = String(challenge.solution ?? '');

  if (!Number.isFinite(ts) || !/^[a-f0-9]{16,48}$/i.test(nonce) || diff < 12 || diff > 22 || !/^[a-f0-9]{64}$/i.test(sig)) {
    return { ok: false, reason: 'Invalid security token. Please refresh the page.' };
  }
  const ageMs = Date.now() - ts;
  if (ageMs < 900) {
    return { ok: false, reason: 'Easy there, fast hands. Give the crystal ball a second and try again.' };
  }
  if (ageMs > 15 * 60 * 1000) {
    return { ok: false, reason: 'Your booth session expired. Refreshing security spell, please click Conjure again.' };
  }
  const expected = await hmacHex(secret, `wiz:${ts}:${nonce}:${diff}:${ip}`);
  if (expected !== sig) {
    return { ok: false, reason: 'Security signature mismatch. Please refresh the page.' };
  }
  const digest = await sha256Bytes(`${nonce}:${solution}`);
  if (!hasLeadingZeroBits(digest, diff)) {
    return { ok: false, reason: 'Bot verification check did not pass. Please try again.' };
  }
  return { ok: true, nonce };
}

async function verifyTurnstile(secret, token, ip) {
  if (!secret) return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set('remoteip', ip);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
    });
    const data = await res.json();
    return data && data.success === true;
  } catch {
    return false;
  }
}

// Signed HttpOnly cookie counter to catch mobile IP hopping (format: day.count.sig)
async function readCookieCount(request, secret) {
  const raw = request.headers.get('Cookie') || '';
  const m = /(?:^|;\s*)goofy_wiz_c2=([0-9]+)\.([0-9]+)\.([a-f0-9]{32})/i.exec(raw);
  if (!m) return 0;
  const day = m[1], cnt = parseInt(m[2], 10) || 0, sig = m[3];
  const today = String(Math.floor(Date.now() / 86400000));
  if (day !== today) return 0;
  const exp = (await hmacHex(secret, `wc:${day}:${cnt}`)).slice(0, 32);
  return exp === sig ? cnt : 0;
}

async function makeCountCookie(count, secret) {
  const day = String(Math.floor(Date.now() / 86400000));
  const sig = (await hmacHex(secret, `wc:${day}:${count}`)).slice(0, 32);
  return `goofy_wiz_c2=${day}.${count}.${sig}; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax; Secure`;
}

async function ensureGenTables(db) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS ai_license_generations (
      id TEXT PRIMARY KEY,
      cache_key TEXT,
      ip_hash TEXT NOT NULL,
      idea TEXT NOT NULL,
      style TEXT NOT NULL,
      tone TEXT NOT NULL,
      model TEXT,
      asset_key TEXT,
      spec_json TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await db.query(`CREATE INDEX IF NOT EXISTS idx_ai_gen_ip_time ON ai_license_generations (ip_hash, created_at DESC)`);
  await db.query(`CREATE INDEX IF NOT EXISTS idx_ai_gen_cache ON ai_license_generations (cache_key, created_at DESC)`);
  await db.query(`CREATE INDEX IF NOT EXISTS idx_ai_gen_created ON ai_license_generations (created_at DESC)`);
  await db.query(`
    CREATE TABLE IF NOT EXISTS ai_used_nonces (
      nonce TEXT PRIMARY KEY,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
}

function safeHex(val, fallback) {
  const s = String(val || '').trim();
  return /^#[0-9a-f]{6}$/i.test(s) ? s : fallback;
}

function normalizeGeneratedSpec(raw, { idea, style, tone, genId, backgroundUrl }) {
  const chosenStyle = VALID_STYLES.includes(String(raw && raw.recommendedStyle || '').toLowerCase())
    ? String(raw.recommendedStyle).toLowerCase()
    : (VALID_STYLES.includes(style) ? style : 'celestial');
  const st = STYLE_DIRECTIONS[chosenStyle] || STYLE_DIRECTIONS.celestial;
  const d = st.defaults;
  const r = raw && typeof raw === 'object' ? raw : {};

  const rawTitle = cleanText(r.title, 34, idea.toUpperCase()).toUpperCase();
  const title = rawTitle.replace(/^LICENSED\s+(.+?)(?:\s+LICENSE)?$/i, 'CERTIFIED $1 LICENSE');
  const shortName = cleanText(r.shortName || title.replace(/\s*LICENSE$/i, ''), 22, 'Custom');
  const authority = cleanText(r.authority, 44, 'Zoltan\'s Back-Alley Licensing Bureau');
  const authorityUpper = authority.toUpperCase();
  const tagline = cleanText(r.tagline, 54, 'OFFICIALLY CERTIFIED, NO QUESTIONS ASKED');
  const licenceNo = cleanText(r.licenceNo, 18, 'WIZ-777-VIP').toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const emoji = cleanText(r.emoji, 6, '🔮');
  const stampText = cleanText(r.stampText, 16, 'CERTIFIED').toUpperCase();
  const warning = cleanText(r.warning, 78, 'OFFICIAL NOVELTY LICENSE: DO NOT ASK WHERE THE WIZARD GOT THE LAMINATOR.');
  const signatory = cleanText(r.signatory, 24, 'The Great Zoltan');
  const signatoryTitle = cleanText(r.signatoryTitle, 28, 'Back-Alley Licensing Wizard');

  const rawStats = Array.isArray(r.stats) ? r.stats : [];
  const stats = rawStats.slice(0, 4).map((row) => ({
    label: cleanText(row && row.label, 18, 'Status').replace(/:+$/, ''),
    value: cleanText(row && row.value, 32, 'Officially Verified'),
  }));
  while (stats.length < 4) {
    const fallbacks = [
      { label: 'License No', value: licenceNo || 'WIZ-777-VIP' },
      { label: 'Class', value: shortName },
      { label: 'Expires', value: 'Never (Lifetime)' },
      { label: 'Jurisdiction', value: 'All 50 States' },
    ];
    stats.push(fallbacks[stats.length]);
  }

  const sealTop = cleanText(r.sealTop, 20, ('CERTIFIED ' + shortName).slice(0, 20)).toUpperCase();
  const sealBottom = cleanText(r.sealBottom, 26, authorityUpper.slice(0, 26)).toUpperCase();

  const bk = (r.booklet && typeof r.booklet === 'object') ? r.booklet : {};
  const paras = Array.isArray(bk.letterParagraphs)
    ? bk.letterParagraphs.map((p) => cleanText(p, 260)).filter(Boolean).slice(0, 6)
    : [];
  const finalParas = paras.length >= 3 ? paras : [
    `Psst. Do not ask how we got your address, and definitely do not ask where this laminator came from.`,
    `Someone walked up to the booth, slid a coin into the slot, and insisted you be officially certified for ${idea}.`,
    `After consulting the crystal ball (and zero actual government officials), the ${authority} stamped your paperwork permanent.`,
    `Carry this card everywhere. Flash it confidently whenever anyone doubts your credentials.`,
  ];

  const cert = (r.certificate && typeof r.certificate === 'object') ? r.certificate : {};
  const env = (r.envelope && typeof r.envelope === 'object') ? r.envelope : {};
  const crawl = (r.crawl && typeof r.crawl === 'object') ? r.crawl : {};
  const crawlParas = Array.isArray(crawl.paragraphs)
    ? crawl.paragraphs.map((p) => cleanText(p, 220)).filter(Boolean).slice(0, 5)
    : [];

  return {
    id: 'custom',
    genId,
    mode: 'layered',
    style: chosenStyle,
    tone,
    idea: cleanText(idea, 80),
    backgroundUrl,
    hasMascotPortrait: true,
    name: title.endsWith('LICENSE') ? title : (title + ' LICENSE'),
    displayName: cleanText(r.displayName || title, 40, title),
    shortName,
    emoji,
    authority,
    authorityUpper,
    licenceNo: licenceNo || 'WIZ-777-VIP',
    signatory,
    signatoryTitle,
    sealTop,
    sealBottom,
    chrome: {
      style: chosenStyle,
      title: title.endsWith('LICENSE') ? title : (title + ' LICENSE'),
      agency: authorityUpper,
      tagline: tagline.toUpperCase(),
      stats,
      warning: warning.toUpperCase(),
      stampText,
      emoji,
      sealTop,
      sealBottom,
      primary: safeHex(r.primaryColor, d.primary),
      accent: safeHex(r.accentColor, d.accent),
      headerBg: safeHex(r.headerBg, d.headerBg),
      headerText: safeHex(r.headerText, d.headerText),
      panelBg: d.panelBg,
      bannerBg: safeHex(r.bannerBg, d.bannerBg),
      bannerText: safeHex(r.bannerText, d.bannerText),
      textColor: d.textColor,
      stampColor: safeHex(r.stampColor, d.stampColor),
      darkPanel: d.darkPanel,
    },
    booklet: {
      borderColor: safeHex(r.accentColor, '#7c2d12'),
      frontTitle: cleanText(bk.frontTitle, 44, 'THE\n' + shortName.toUpperCase() + '\nCODE'),
      frontSubtitle: cleanText(bk.frontSubtitle, 80, 'Official Handbook of ' + authority),
      backIssue: 'OFFICIAL BACK-ALLEY ISSUE',
      backAuthority: authorityUpper,
      backHeading: cleanText(bk.backHeading, 42, 'KNOW SOMEONE ELSE?'),
      backBody: cleanText(bk.backBody, 220, 'Scan the code to visit the Wizard\'s booth and get literally any license printed for your next victim or favorite legend.'),
      qrCaption: 'Scan to visit the Wizard\'s booth',
      backFooter: cleanText(bk.backFooter, 90, 'NO QUESTIONS ASKED. NO REFUNDS. COMPLETELY UNOFFICIAL.'),
      letterHeading: cleanText(bk.letterHeading, 46, 'A NOTE FROM THE WIZARD'),
      letterParagraphs: finalParas,
      letterSignoff: cleanText(bk.letterSignoff, 48, 'Keep it on the down-low,'),
      letterSignature: signatory,
      insideRightHeading: cleanText(bk.insideRightHeading, 40, 'YOUR ' + shortName.toUpperCase() + '\nLICENSE'),
    },
    certificate: {
      header: authorityUpper,
      sub: cleanText(cert.sub, 44, 'Certificate of Questionable Legitimacy'),
      achieveStandard: cleanText(cert.achieveStandard, 180, `is hereby officially certified for ${idea} under the Wizard's questionable but binding seal.`),
      achieveCustom: cleanText(cert.achieveCustom, 180, `whose likeness and name are hereby entered into the secret back-alley registry as officially certified.`),
      signatory,
      signatoryTitle,
      qrCaptionHtml: 'Scan to conjure<br/>another license',
      fileFallback: 'Stamped by The Great Zoltan',
    },
    envelope: {
      sender: authorityUpper,
      officialTop: cleanText(env.officialTop, 28, 'OFFICIAL WIZARD MAIL').toUpperCase(),
      officialBot: cleanText(env.officialBot, 38, 'DO NOT ASK QUESTIONS').toUpperCase(),
      orderLine: cleanText(env.orderLine, 36, 'BY DECREE OF THE WIZARD').toUpperCase(),
      deliverLine: cleanText(env.deliverLine, 36, 'Deliver to the Order of'),
      selfNote: 'Self-certified. Honestly respect the hustle.',
      anonNote: 'Certified by someone who knows a guy',
      stdNote: 'Certified by a friend with a coin',
      warningTop: cleanText(env.warningTop, 24, 'DO NOT BEND').toUpperCase(),
      warningBot: cleanText(env.warningBot, 32, 'TOTALLY LEGIT PAPERWORK').toUpperCase(),
    },
    crawl: {
      kicker: authorityUpper,
      title: cleanText(crawl.title, 48, 'THE WIZARD HAS SPOKEN').toUpperCase(),
      paragraphs: crawlParas.length >= 2 ? crawlParas : [
        `Psst. Someone slipped a coin into the Wizard's booth and had this one-of-a-kind license printed just for you.`,
        `Your status is now laminated, sealed, and legally binding in zero jurisdictions.`,
        `Want to return the favor? Step up to the booth and get a license for literally anything.`,
      ],
    },
    artDirection: cleanText(r.artDirection, 320, ''),
  };
}

async function callOpenRouterTextSpec(apiKey, textModel, systemPrompt, userPrompt) {
  const toOr = (m) => (m && m.includes('/') ? m : `google/${m}`);
  const candidates = [toOr(textModel), 'google/gemini-3.5-flash-lite', 'google/gemini-3.5-flash']
    .filter((v, i, a) => v && a.indexOf(v) === i);
  let lastErr = '';
  for (const model of candidates) {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://goofylicenses.com',
        'X-Title': 'Goofy Licenses',
      },
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        temperature: 0.9,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content || '';
      if (!text) throw new Error('OpenRouter text model returned empty response');
      const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      return JSON.parse(cleaned);
    }
    lastErr = `${model} (${res.status}): ${(await res.text().catch(() => '')).slice(0, 220)}`;
    if (res.status !== 404 && res.status !== 400) break;
  }
  throw new Error(`OpenRouter text model failed: ${lastErr}`);
}

async function callOpenRouterImage(apiKey, env, promptText) {
  const toOr = (m) => (m && m.includes('/') ? m : `google/${m}`);
  const candidates = [
    toOr(env.GEMINI_IMAGE_MODEL || 'google/gemini-nano-banana-3'),
    toOr(env.GEMINI_IMAGE_FALLBACK_MODEL || 'google/gemini-3.1-flash-image'),
    'google/gemini-nano-banana-2.1',
  ].filter((v, i, a) => v && a.indexOf(v) === i);

  let lastErr = null;
  for (const model of candidates) {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://goofylicenses.com',
        'X-Title': 'Goofy Licenses',
      },
      body: JSON.stringify({
        model,
        modalities: ['image', 'text'],
        image_config: { aspect_ratio: '3:2', image_size: '1K' },
        messages: [{
          role: 'user',
          content: [
            { type: 'image_url', image_url: { url: NB3_LAYOUT_GUIDE_DATA_URL } },
            { type: 'text', text: promptText },
          ],
        }],
      }),
    });

    if (res.status === 404 || res.status === 400) {
      lastErr = `${model} (${res.status}): ${(await res.text().catch(() => '')).slice(0, 180)}`;
      continue;
    }
    if (!res.ok) {
      throw new Error(`OpenRouter image model ${model} failed (${res.status}): ${(await res.text().catch(() => '')).slice(0, 220)}`);
    }

    const data = await res.json();
    const msg = data?.choices?.[0]?.message || {};
    const imgs = Array.isArray(msg.images) ? msg.images : [];
    for (const item of imgs) {
      const url = (item && item.image_url && item.image_url.url) || (typeof item === 'string' ? item : '');
      const m = /^data:(image\/[a-z0-9+.-]+);base64,(.+)$/i.exec(url);
      if (m) {
        return { model, mimeType: m[1], base64: m[2] };
      }
      if (/^https?:\/\//i.test(url)) {
        const fetched = await fetch(url);
        if (fetched.ok) {
          const buf = new Uint8Array(await fetched.arrayBuffer());
          let bin = '';
          for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
          return { model, mimeType: fetched.headers.get('content-type') || 'image/jpeg', base64: btoa(bin) };
        }
      }
    }
    lastErr = `${model} returned no image data`;
  }
  throw new Error(lastErr || 'OpenRouter image generation failed');
}

async function callGeminiTextSpec(apiKey, textModel, idea, style, tone, useOpenRouter = false) {
  const autoStyle = !VALID_STYLES.includes(style);
  const toneGuide = {
    wholesome: 'Warm, hype, celebratory, affectionate humor that makes the recipient smile.',
    playful: 'Hilariously deadpan sketchy-bureaucracy parody humor (funny, punchy, clever).',
    roast: 'Playful bro-roast banter friends prank each other with. Cheeky and slightly insulting, never mean or hateful.',
  }[tone] || 'Hilariously deadpan parody humor tailored naturally to whether the idea sounds like a roast or a compliment.';

  const systemPrompt = [
    'You are the Chief Comedy Designer behind a sketchy coin-op arcade wizard who prints hilariously official-looking novelty licenses for literally anything.',
    'Given a user license idea, output ONE valid JSON object describing the complete parody license kit.',
    'STRICT RULES:',
    '1. NEVER use em dashes or en dashes anywhere in any field. Use periods, commas, colons, or regular hyphens only.',
    '2. Keep all card strings short and punchy so they fit cleanly on a credit-card sized ID.',
    '3. Match the humor automatically to the idea (if the idea is a roast like "Bad Driver" or "Certified Bum", make it hilariously cheeky; if it is sweet like "Best Mom", make it warm and funny).',
    '4. Never impersonate a real government ID (no real states, no FBI/CIA/Passport/SSN). Always invent a funny fictional bureau or council.',
    '5. Choose the best "recommendedStyle" from ["dmv", "retro", "royal", "celestial", "neon", "hazard"] that fits the idea best.',
    '6. Provide an "artDirection" string describing a TEXT-FREE thematic border illustration around the outer perimeter matching the idea and recommendedStyle.',
    '7. Provide a "mascotDescription" string describing ONE funny, lighthearted, friendly character tailored to the idea for a clean 2D editorial cartoon illustration portrait (never photorealistic, never creepy or scary, never full-face ski masks or balaclavas, never a real celebrity). DEFAULT TO A FUNNY HUMAN CARTOON CHARACTER (such as a cheerful court jester, a proud mustachioed grill dad, or a cheeky cartoon snack burglar with crumbs on his chin wearing a tiny classic domino eye mask). ONLY use an animal, monster, alien, or non-human creature when the user idea clearly calls for one (e.g. Goat, Goblin, Cat, Vampire, Alien).',
    'Return ONLY JSON with these exact keys:',
    '{',
    '  "recommendedStyle": "dmv | retro | royal | celestial | neon | hazard",',
    '  "title": "SHORT UPPERCASE TITLE ENDING IN LICENSE (max 30 chars, never start with LICENSED if ending in LICENSE)",',
    '  "displayName": "Title Case Name (e.g. Certified Bad Driver License)",',
    '  "shortName": "1-2 words (e.g. Bad Driver)",',
    '  "authority": "Funny fictional issuing bureau (max 40 chars)",',
    '  "tagline": "Punchy subtitle (max 48 chars)",',
    '  "licenceNo": "Funny code like CURB-404-OOPS (max 15 chars)",',
    '  "emoji": "Single fitting emoji",',
    '  "stampText": "1-2 word rubber stamp (max 14 chars, e.g. NO REFUNDS or CERTIFIED)",',
    '  "warning": "Funny bottom warning bar sentence (max 72 chars)",',
    '  "signatory": "Funny fictional official name (max 22 chars)",',
    '  "signatoryTitle": "Official title (max 26 chars)",',
    '  "sealTop": "Circular seal top text (max 18 chars)",',
    '  "sealBottom": "Circular seal bottom motto (max 24 chars)",',
    '  "stats": [',
    '    {"label": "License No", "value": "same funny code"},',
    '    {"label": "Short Label", "value": "Punchy value max 26 chars"},',
    '    {"label": "Short Label", "value": "Punchy value max 26 chars"},',
    '    {"label": "Short Label", "value": "Punchy value max 26 chars"}',
    '  ],',
    '  "booklet": {',
    '    "frontTitle": "3-line title with \\n e.g. THE\\nBAD DRIVER\\nCODE",',
    '    "frontSubtitle": "Official Handbook of the ...",',
    '    "backHeading": "KNOW SOMEONE ELSE?",',
    '    "backBody": "2 funny sentences about nominating the next person.",',
    '    "backFooter": "ALL CAPS FUNNY FOOTER NOTE.",',
    '    "letterHeading": "A NOTE FROM THE ...",',
    '    "letterParagraphs": ["para 1", "para 2", "para 3", "para 4", "para 5"],',
    '    "letterSignoff": "Funny formal signoff,"',
    '  },',
    '  "certificate": {',
    '    "sub": "Certificate of ...",',
    '    "achieveStandard": "is hereby officially certified as ... and entered into the Bureau record.",',
    '    "achieveCustom": "whose likeness and name are hereby entered into the Bureau record as ..."',
    '  },',
    '  "envelope": {',
    '    "officialTop": "OFFICIAL BUREAU MAIL",',
    '    "officialBot": "PENALTY FOR PRIVATE USE: NONE",',
    '    "orderLine": "BY ORDER OF THE BUREAU",',
    '    "deliverLine": "Deliver to the Order of",',
    '    "warningTop": "DO NOT BEND",',
    '    "warningBot": "FUNNY 2-4 WORD WARNING"',
    '  },',
    '  "crawl": {',
    '    "title": "THE WIZARD HAS SPOKEN",',
    '    "paragraphs": ["funny para 1", "funny para 2", "funny para 3"]',
    '  },',
    '  "artDirection": "Specific thematic props/motifs around the outer perimeter edges for a text-free 3:2 card background illustration",',
    '  "mascotDescription": "Lighthearted, charming 2D cartoon illustration of a funny fictional HUMAN character tailored to this idea (e.g. a goofy theatrical court jester, or a cheeky cartoon snack bandit with cookie crumbs and a tiny domino eye mask). Never creepy, never a ski mask or balaclava. Only use an animal/monster if the idea clearly calls for a non-human."',
    '}',
  ].join('\n');

  const userPrompt = [
    `License idea: "${idea}"`,
    autoStyle ? 'Visual style: Pick the single best style for this idea.' : `Visual style: ${(STYLE_DIRECTIONS[style] || STYLE_DIRECTIONS.celestial).label} (use "${style}" as recommendedStyle)`,
    `Humor tone: ${toneGuide}`,
    'Output the complete JSON now.',
  ].join('\n');

  if (useOpenRouter) {
    return callOpenRouterTextSpec(apiKey, textModel, systemPrompt, userPrompt);
  }

  const textCandidates = [textModel, 'gemini-3.5-flash-lite', 'gemini-3.5-flash'].filter((v, i, a) => v && a.indexOf(v) === i);
  let res = null;
  let lastTextErr = '';
  for (const m of textCandidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const attempt = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.9,
        },
      }),
    });
    if (attempt.ok) { res = attempt; break; }
    lastTextErr = `${m} (${attempt.status}): ${(await attempt.text().catch(() => '')).slice(0, 220)}`;
    if (attempt.status !== 404) break;
  }

  if (!res) {
    throw new Error(`Text model failed: ${lastTextErr}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!text) throw new Error('Text model returned empty response');

  const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  return JSON.parse(cleaned);
}

async function callNanoBananaImage(apiKey, env, promptText) {
  const candidates = [
    env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-3',
    env.GEMINI_IMAGE_FALLBACK_MODEL || 'gemini-3.1-flash-image',
    'gemini-nano-banana-2.1',
  ].filter((v, i, a) => v && a.indexOf(v) === i);

  let lastErr = null;
  for (const model of candidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const payload = {
      contents: [{
        role: 'user',
        parts: [
          { inlineData: { mimeType: 'image/png', data: NB3_LAYOUT_GUIDE_BASE64 } },
          { text: promptText },
        ],
      }],
      generationConfig: {
        responseModalities: ['IMAGE'],
        imageConfig: {
          aspectRatio: '3:2',
          imageSize: '1K',
        },
      },
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.status === 404 || res.status === 400) {
      const errBody = await res.text().catch(() => '');
      lastErr = `${model} (${res.status}): ${errBody.slice(0, 180)}`;
      continue;
    }

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Image model ${model} failed (${res.status}): ${errBody.slice(0, 220)}`);
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      const inline = part.inlineData || part.inline_data;
      if (inline && inline.data) {
        return {
          model,
          mimeType: inline.mimeType || inline.mime_type || 'image/jpeg',
          base64: inline.data,
        };
      }
    }
    lastErr = `${model} returned no image data`;
  }

  throw new Error(lastErr || 'Image generation failed across all configured models');
}

function base64ToUint8Array(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: BASE_HEADERS });
  }
  if (request.method !== 'POST') {
    return json(405, { error: 'Method Not Allowed' });
  }

  // Layer 1: Same-origin check (blocks cross-site automated POSTs)
  if (!isAllowedOrigin(request)) {
    return json(403, { error: 'Requests must come directly from the Wizard\'s booth on goofylicenses.com.' });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json(400, { error: 'Invalid JSON' });
  }

  // Layer 1b: Honeypot trap (form-filling bots populate hidden fields)
  if (body.website && String(body.website).trim() !== '') {
    return json(400, { error: 'Nice try, robot. No licenses for scrapers.' });
  }

  const idea = cleanText(body.idea, 80);
  const rawStyle = String(body.style || 'auto').toLowerCase();
  const style = VALID_STYLES.includes(rawStyle) ? rawStyle : 'auto';
  const tone = VALID_TONES.includes(String(body.tone || '').toLowerCase())
    ? String(body.tone).toLowerCase()
    : 'playful';
  const reroll = body.reroll === true;

  if (idea.length < 3) {
    return json(400, { error: 'Whisper at least 3 characters into the booth so the Wizard knows what to make.' });
  }

  // Layer 7: Content & prompt-injection guardrails
  const safetyErr = checkIdeaSafety(idea);
  if (safetyErr) {
    return json(400, { error: safetyErr });
  }

  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'local';
  const secret = env.ADMIN_JWT_SECRET || env.OPENROUTER_API_KEY || env.GEMINI_API_KEY || 'goofy-wizard-local-dev';

  // Layer 2: HMAC-signed challenge + browser SHA-256 Proof-of-Work + timing gate
  const chall = await verifySignedChallenge(body.challenge, secret, ip);
  if (!chall.ok) {
    return json(403, { error: chall.reason, code: 'BAD_CHALLENGE' });
  }

  // Layer 3: Cloudflare Turnstile check (enforced whenever TURNSTILE_SECRET_KEY is configured)
  if (env.TURNSTILE_SECRET_KEY) {
    const okHuman = await verifyTurnstile(env.TURNSTILE_SECRET_KEY, body.turnstileToken, ip);
    if (!okHuman) {
      return json(403, { error: 'The Wizard\'s anti-bot spell needs a quick check. Please complete the verification and try again.', code: 'TURNSTILE_FAILED' });
    }
  }

  const useOpenRouter = !!env.OPENROUTER_API_KEY;
  const apiKey = env.OPENROUTER_API_KEY || env.GEMINI_API_KEY;
  if (!apiKey) {
    return json(503, {
      error: 'The Wizard\'s back-alley laminator needs OPENROUTER_API_KEY (or GEMINI_API_KEY) added in Cloudflare Pages secrets to run Nano Banana 3.',
      code: 'MISSING_API_KEY',
    });
  }

  const dailyLimit = Math.max(1, Math.min(20, parseInt(env.AI_GEN_DAILY_LIMIT || '3', 10) || 3));
  const globalDailyCap = Math.max(10, Math.min(5000, parseInt(env.AI_GEN_GLOBAL_DAILY_CAP || '250', 10) || 250));
  const ipHash = await sha256Hex('goofy-ai-v1:' + ip);
  const cacheKey = await sha256Hex(`v4-clean-mascot|${idea.toLowerCase()}|${style}|${tone}`);
  const cookieCount = await readCookieCount(request, secret);

  let db = null;
  let ipUsedCount = 0;

  try {
    db = getDb(env);
    await ensureGenTables(db);

    // Layer 2b: Enforce single-use nonce (prevents replay of solved challenges)
    const nonceRes = await db.query(
      `INSERT INTO ai_used_nonces (nonce) VALUES ($1) ON CONFLICT DO NOTHING RETURNING nonce`,
      [chall.nonce]
    );
    if (nonceRes.rowCount === 0) {
      return json(403, { error: 'That booth token was already spent. Click Conjure again for a fresh one.', code: 'NONCE_REPLAY' });
    }
    // Prune stale nonces opportunistically (fire-and-forget)
    db.query(`DELETE FROM ai_used_nonces WHERE created_at < NOW() - INTERVAL '30 minutes'`).catch(() => {});

    // Layer 6: Instant prompt cache ($0.00 hit, never burns global spend cap!)
    if (!reroll) {
      const cached = await db.query(
        `SELECT id, model, spec_json
           FROM ai_license_generations
          WHERE cache_key = $1
          ORDER BY created_at DESC
          LIMIT 1`,
        [cacheKey]
      );
      if (cached.rows.length > 0) {
        const parsed = JSON.parse(cached.rows[0].spec_json);
        const countRes = await db.query(
          `SELECT COUNT(*)::int AS cnt FROM ai_license_generations
            WHERE ip_hash = $1 AND created_at > NOW() - INTERVAL '24 hours'`,
          [ipHash]
        );
        ipUsedCount = Math.max(cookieCount, (countRes.rows[0] && countRes.rows[0].cnt) || 0);
        return json(200, {
          ok: true,
          id: cached.rows[0].id,
          cached: true,
          model: cached.rows[0].model || 'cached',
          remaining: Math.max(0, dailyLimit - ipUsedCount),
          spec: parsed,
        });
      }
    }

    // Layer 4: Burst cooldown (15s between fresh generations per IP)
    const burstRes = await db.query(
      `SELECT 1 FROM ai_license_generations
        WHERE ip_hash = $1 AND created_at > NOW() - INTERVAL '15 seconds'
        LIMIT 1`,
      [ipHash]
    );
    if (burstRes.rowCount > 0) {
      return json(429, {
        error: 'Hold on, the laminator is still cooling down! Wait 15 seconds before conjuring another one.',
        code: 'COOLDOWN',
      });
    }

    // Layer 4b: Per-IP + signed cookie 24h cap
    const countRes = await db.query(
      `SELECT COUNT(*)::int AS cnt FROM ai_license_generations
        WHERE ip_hash = $1 AND created_at > NOW() - INTERVAL '24 hours'`,
      [ipHash]
    );
    ipUsedCount = Math.max(cookieCount, (countRes.rows[0] && countRes.rows[0].cnt) || 0);
    if (ipUsedCount >= dailyLimit) {
      return json(429, {
        error: `Whoa, the Wizard only pulls ${dailyLimit} custom jobs a day per customer! You can still order the card on screen or swing by tomorrow.`,
        code: 'RATE_LIMITED',
        remaining: 0,
      });
    }

    // Layer 5: HARD GLOBAL 24h spend circuit breaker (protects your Gemini wallet)
    const globalRes = await db.query(
      `SELECT COUNT(*)::int AS cnt FROM ai_license_generations
        WHERE created_at > NOW() - INTERVAL '24 hours'`
    );
    const globalUsed = (globalRes.rows[0] && globalRes.rows[0].cnt) || 0;
    if (globalUsed >= globalDailyCap) {
      return json(503, {
        error: 'The Wizard\'s crystal ball overheated from too much traffic today! Check out our house licenses or try the booth again tomorrow.',
        code: 'GLOBAL_CAP_REACHED',
        remaining: 0,
      });
    }
  } catch (dbErr) {
    console.warn('generate-license DB check skipped (non-fatal):', dbErr && dbErr.message);
    db = null;
    if (cookieCount >= dailyLimit) {
      return json(429, {
        error: `Whoa, the Wizard only pulls ${dailyLimit} custom jobs a day per customer!`,
        code: 'RATE_LIMITED',
        remaining: 0,
      });
    }
  }

  try {
    const textModel = env.GEMINI_TEXT_MODEL || (useOpenRouter ? 'google/gemini-3.5-flash-lite' : 'gemini-3.5-flash-lite');
    const rawSpec = await callGeminiTextSpec(apiKey, textModel, idea, style, tone, useOpenRouter);

    const chosenStyle = VALID_STYLES.includes(String(rawSpec && rawSpec.recommendedStyle || '').toLowerCase())
      ? String(rawSpec.recommendedStyle).toLowerCase()
      : (VALID_STYLES.includes(style) ? style : 'celestial');
    const st = STYLE_DIRECTIONS[chosenStyle] || STYLE_DIRECTIONS.celestial;
    const genId = 'ai_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);

    const mascotDesc = cleanText(
      rawSpec.mascotDescription,
      220,
      `a charming, funny 2D cartoon human character representing "${idea}" smiling at the camera for an official novelty ID portrait`
    );

    const imagePrompt = [
      'Use the provided 3:2 spatial blueprint ONLY to position the artwork, then replace the entire canvas with rich finished flat 2D print-ready novelty ID card art (edge-to-edge, no mockup, no table, no drop shadow, no tilt).',
      `Theme inspiration: "${idea}".`,
      `Visual style: ${st.artPrompt}`,
      rawSpec.artDirection ? `Thematic accents around the outer perimeter: ${cleanText(rawSpec.artDirection, 240)}` : '',
      `MASCOT PORTRAIT (CRITICAL): In the EXACT position and size of the blue silhouette box on the left, paint a charming, lighthearted, clean 2D editorial cartoon illustration (warm expressive comic/vector style, NEVER hyper-realistic photography, NEVER uncanny or scary, NEVER a full-face ski mask or balaclava) head-and-shoulders portrait of ${mascotDesc}, looking at the camera! Fill that exact portrait area with a clean studio sunburst/solid backdrop, and DO NOT draw any dark rectangular picture frame, drop shadow, or box outline around it (our app overlays the crisp printed border directly on top).`,
      'CRITICAL LAYOUT RULES (DO NOT VIOLATE):',
      '- ABSOLUTELY ZERO TEXT, ZERO LETTERS, ZERO NUMBERS, ZERO WORDS, ZERO LOGOS, ZERO STAMPS, ZERO QR CODES anywhere in the image.',
      '- DO NOT draw the light-grey template rectangles or guide lines from the blueprint! Replace the entire right 70%, top, and bottom interior with a seamless, calm, low-contrast thematic background texture so crisp ID text panels can be overlaid cleanly on top.',
      '- Keep the mascot completely contained inside the exact left portrait zone so nothing spills into the stats area on the right.',
    ].filter(Boolean).join('\n');

    const imgResult = useOpenRouter
      ? await callOpenRouterImage(apiKey, env, imagePrompt)
      : await callNanoBananaImage(apiKey, env, imagePrompt);

    let backgroundUrl = `data:${imgResult.mimeType};base64,${imgResult.base64}`;
    let assetKey = null;
    if (env.CREATOR_UPLOADS) {
      try {
        const bytes = base64ToUint8Array(imgResult.base64);
        assetKey = `ai-custom-bg/${genId}`;
        await env.CREATOR_UPLOADS.put(assetKey, bytes, {
          httpMetadata: {
            contentType: imgResult.mimeType,
            cacheControl: 'public, max-age=31536000, immutable',
          },
          customMetadata: {
            idea: idea.slice(0, 80),
            style: chosenStyle,
            model: imgResult.model,
          },
        });
        backgroundUrl = `/api/custom-asset?id=${encodeURIComponent(genId)}`;
      } catch (r2Err) {
        console.warn('generate-license R2 store failed, falling back to data URL:', r2Err && r2Err.message);
        assetKey = null;
      }
    }

    const spec = normalizeGeneratedSpec(rawSpec, { idea, style: chosenStyle, tone, genId, backgroundUrl });

    if (db) {
      try {
        await db.query(
          `INSERT INTO ai_license_generations (id, cache_key, ip_hash, idea, style, tone, model, asset_key, spec_json)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [genId, cacheKey, ipHash, idea, chosenStyle, tone, imgResult.model, assetKey, JSON.stringify(spec)]
        );
      } catch (insErr) {
        console.warn('generate-license DB insert failed (non-fatal):', insErr && insErr.message);
      }
    }

    const nextCount = ipUsedCount + 1;
    const setCookie = await makeCountCookie(nextCount, secret);

    return json(200, {
      ok: true,
      id: genId,
      cached: false,
      model: imgResult.model,
      remaining: Math.max(0, dailyLimit - nextCount),
      spec,
    }, { 'Set-Cookie': setCookie });
  } catch (err) {
    console.error('generate-license error:', err);
    return json(502, {
      error: 'The Wizard\'s crystal ball flickered out for a second. Try again in a moment.',
      detail: err && err.message ? String(err.message).slice(0, 180) : undefined,
    });
  }
}
