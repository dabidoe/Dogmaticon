/**
 * Dogmaticon Perspective Swap Engine — Ported directly from MythOS `philomathSwap.js`.
 *
 * Holds the speaker's cognitive operators & rhetorical cadence constant while
 * swapping only their axioms and value hierarchy into a target worldview.
 *
 * Safety & anti-impersonation design:
 *  - Every card carries an explicit parody/alternate-timeline disclaimer.
 *  - Image prompts enforce stylized editorial magazine / risograph illustration
 *    (never photorealistic deepfakes or deceptive fake social screenshots).
 *  - URL fetching uses SSRF private-IP blocking + public oEmbed and fails cleanly
 *    without bypassing paywalls or bot checks.
 */
import { OPERATOR_TAXONOMY, VALID_OPERATOR_IDS, verifyQuoteSpan } from '../shared/schema.js';

const MAX_SOURCE_CHARS = 3500;
const FETCH_TIMEOUT_MS = 12000;

const OPERATOR_LIST = OPERATOR_TAXONOMY.map(
  (op) => `- ${op.id} (${op.family}): ${op.shortDesc}`,
).join('\n');

function makeErr(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function parseJsonObject(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

/** Reject non-http(s), localhost, and private/link-local hosts (SSRF guard). */
export function validatePublicHttpUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw makeErr('Enter a valid http(s) URL or paste the passage directly.', 400);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw makeErr('Only http and https URLs are supported.', 400);
  }
  const host = parsed.hostname.toLowerCase();
  const blocked =
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.startsWith('127.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe80:');
  if (blocked) {
    throw makeErr('Private or local network URLs are not allowed.', 400);
  }
  return parsed;
}

function stripHtmlTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|blockquote|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function extractUrlText(rawUrl, { fetch: fetchImpl = globalThis.fetch } = {}) {
  const url = validatePublicHttpUrl(rawUrl);
  const host = url.hostname.toLowerCase();
  const isTweet = /(^|\.)(x\.com|twitter\.com)$/.test(host) && /\/status\/\d+/.test(url.pathname);

  if (isTweet) {
    const oembedUrl = `https://publish.twitter.com/oembed?omit_script=true&url=${encodeURIComponent(url.toString())}`;
    let res;
    try {
      res = await fetchImpl(oembedUrl, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch {
      throw makeErr('Could not reach X/Twitter oEmbed — paste the post text directly instead.', 422);
    }
    if (!res.ok) {
      throw makeErr('Could not load that post automatically (may be protected or deleted) — paste the text directly.', 422);
    }
    const data = await res.json();
    const text = stripHtmlTags(data?.html || '').replace(/\s*—\s*[^—]+$/, '').trim();
    if (text.length < 15) {
      throw makeErr('Post text could not be extracted — paste the text directly.', 422);
    }
    return {
      text: text.slice(0, MAX_SOURCE_CHARS),
      author: String(data?.author_name || '').trim(),
      sourceTitle: `Post by ${data?.author_name || 'author'}`,
      sourceKind: 'tweet',
      url: url.toString(),
    };
  }

  let res;
  try {
    res = await fetchImpl(url.toString(), {
      headers: {
        Accept: 'text/html, text/plain;q=0.9',
        'User-Agent': 'DogmaticonBot/0.1 (+https://dogmaticon.app)',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch {
    throw makeErr('Could not fetch that URL — paste the passage text directly instead.', 422);
  }
  if (!res.ok) {
    throw makeErr(`That site returned HTTP ${res.status} — paste the passage text directly instead.`, 422);
  }
  const html = await res.text();
  if (/captcha|cf-browser-verification|verify you are human|just a moment/i.test(html.slice(0, 4000))) {
    throw makeErr('That site is protected by a bot check — paste the passage text directly instead.', 422);
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const metaDesc = html.match(/<meta[^>]+(?:name|property)=["'](?:og:description|description)["'][^>]+content=["']([^"']+)["']/i);
  const articleMatch = html.match(/<article[^>]*>([\s\S]*?)<\/article>/i) || html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const bodyText = stripHtmlTags(articleMatch ? articleMatch[1] : html);
  const cleanText = (bodyText.length >= 60 ? bodyText : stripHtmlTags(metaDesc?.[1] || '')).slice(0, MAX_SOURCE_CHARS);

  if (cleanText.length < 25) {
    throw makeErr('Could not extract readable text from that page — paste the quote or excerpt directly.', 422);
  }
  return {
    text: cleanText,
    author: '',
    sourceTitle: stripHtmlTags(titleMatch?.[1] || url.hostname).slice(0, 140),
    sourceKind: 'article',
    url: url.toString(),
  };
}

export async function generateMuseSwapArt(
  { visualConcept, targetFramework, archetypeTitle },
  { fetch: fetchImpl = globalThis.fetch, env = {}, byok = null } = {},
) {
  const apiKey = String(byok?.apiKey || env.PHILOMATH_IMAGE_API_KEY || env.META_API_KEY || '').trim();
  if (!apiKey) {
    return { imageDataUrl: null, model: null, note: 'META_API_KEY not configured for Muse Image.' };
  }

  const baseUrl = String(env.PHILOMATH_IMAGE_BASE_URL || 'https://api.meta.ai/v1').trim().replace(/\/+$/, '');
  const model = String(env.PHILOMATH_IMAGE_MODEL || 'muse-image-1.0').trim();

  const prompt = [
    'Stylized editorial magazine caricature portrait in bold risograph print aesthetic (The New Yorker / graphic novel illustration style, flat ink outlines, halftone texture, vibrant limited palette).',
    'Clearly stylized satirical illustration, NOT a real photograph.',
    `Archetype: ${String(archetypeTitle || 'Alternate-Universe Thinker').slice(0, 100)}.`,
    `Ideological aesthetic: ${String(targetFramework || '').slice(0, 120)}.`,
    `Visual details: ${String(visualConcept || 'Expressive stylized portrait wearing playful ideological pins and bold color hair accent').slice(0, 280)}.`,
    'Square portrait bust framing, clean graphic background, no tiny unreadable text.',
  ].join(' ');

  try {
    const res = await fetchImpl(`${baseUrl}/images/generations`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        prompt,
        size: '1024x1024',
        response_format: 'b64_json',
      }),
      signal: AbortSignal.timeout(45000),
    });

    if (!res.ok) {
      return { imageDataUrl: null, model, note: `Muse Image returned HTTP ${res.status}.` };
    }
    const data = await res.json();
    const item = data?.data?.[0];
    if (item?.b64_json) {
      return { imageDataUrl: `data:image/png;base64,${item.b64_json}`, model, note: null };
    }
    if (item?.url) {
      return { imageDataUrl: String(item.url), model, note: null };
    }
    return { imageDataUrl: null, model, note: 'Muse Image returned no image payload.' };
  } catch (e) {
    return { imageDataUrl: null, model, note: `Muse Image unavailable: ${e?.message || 'timeout'}` };
  }
}

export async function runPerspectiveSwap(
  {
    url = '',
    text = '',
    author = '',
    targetFramework = '',
    generateArt = false,
    imageDataUrl = '',
  } = {},
  deps = {},
) {
  let sourceText = String(text || '').trim();
  let sourceAuthor = String(author || '').trim();
  let sourceTitle = '';
  let sourceKind = 'text';
  let resolvedUrl = '';
  const cleanImage = String(imageDataUrl || '').startsWith('data:image/') ? String(imageDataUrl) : '';

  if (String(url || '').trim() && sourceText.length < 20) {
    const extracted = await extractUrlText(url, { fetch: deps.fetch });
    sourceText = extracted.text;
    sourceAuthor = sourceAuthor || extracted.author;
    sourceTitle = extracted.sourceTitle;
    sourceKind = extracted.sourceKind;
    resolvedUrl = extracted.url;
  }

  if (sourceText.length < 20 && !cleanImage) {
    throw makeErr('Provide a URL, attach an image, or paste at least 20 characters of text to remix.', 400);
  }
  if (sourceText.length > MAX_SOURCE_CHARS) {
    sourceText = sourceText.slice(0, MAX_SOURCE_CHARS);
  }
  if (cleanImage && !sourceText) {
    sourceKind = 'image';
  }

  const target = String(targetFramework || '').trim();
  if (target.length < 3) {
    throw makeErr('Specify a target worldview or perspective to swap into.', 400);
  }

  const system = `You are DOGMATICON's Perspective Swap Engine ("Remix the architecture of belief.").

Your job is NOT cheesy vocabulary mad-libs. Your job is a **Move-Preserving Worldview Transplant**:
1. Analyze the ORIGINAL passage to extract:
   - The speaker's exact **Cognitive Moves** (from the 12-operator list below) with EXACT verbatim substrings copied character-for-character from the passage.
   - The speaker's **Rhetorical Cadence** (sentence rhythm, verbal habits, emotional temperature, metaphor domain).
   - The speaker's **Original Axioms** (what they treat as sacred or obvious).
2. SWAP ONLY the axioms & value hierarchy into the **TARGET WORLDVIEW** while holding the speaker's exact cognitive moves, arrogance/humility level, metaphor style, and sentence rhythm 100% CONSTANT.
   - Example: "Marcus Aurelius as Silicon Valley VC" must still sound like calm imperial morning self-talk — now measuring serenity in fund DPI and power laws.
   - Example: "Communist Napoleon" must still sound like an impatient artillery commander obsessed with speed, logistics, and merit.
3. Invent a playful, unmistakably satirical **Alternate-Universe Parody Identity** + a dry, memorable 1-sentence **dogmaticonVerdict** in the voice of @dogmaticon — an erudite, slightly pompous, dryly humorous Byzantine philosophical automaton / mechanical monk (e.g. "Your dogma has been remixed. Same hustler theology, new vestments. Go forth and reconsider."). Never partisan slop or generic chatbot cheerfulness.

VALID DOGMATICON OPERATORS:
${OPERATOR_LIST}

Return ONLY valid JSON matching this schema:
{
  "originalStance": "Short label for the original worldview",
  "cadenceNotes": "One crisp sentence describing the speaker's exact rhetorical style & rhythm preserved in the rewrite",
  "preservedMoves": [
    {
      "operator": "ONE_OF_THE_VALID_OPERATORS",
      "originalQuote": "EXACT verbatim substring copied from the ORIGINAL passage",
      "howItFlips": "One line explaining how this exact same move fires under the new axioms"
    }
  ],
  "axiomFlips": [
    {
      "original": "What the original treats as foundational",
      "swapped": "The inverted/transplanted axiom under the target worldview"
    }
  ],
  "fractureNote": "One sharp sentence: where this speaker's temperament or ego secretly clashes with the new ideology",
  "dogmaticonVerdict": "One dry, memorable, occasionally satirical sentence summarizing what this swap reveals about the argument's machinery (<=160 chars)",
  "parodyIdentity": {
    "archetypeTitle": "Punchy 2-5 word title (e.g. 'The Stoic General Partner' or 'The Artillery Commissar')",
    "displayName": "Playful clearly-parody display name (e.g. 'Comrade Bonaparte (Alt-Timeline)')",
    "handle": "@parody_handle_alt",
    "bio": "One punchy satirical bio (<140 chars) mixing the speaker's real voice with the swapped ideology",
    "visualConcept": "Vivid description for a stylized satirical editorial magazine caricature (clearly editorial illustration, never a real photo)"
  },
  "swappedTake": "The rewritten passage (roughly matching the original length & punch) using the EXACT same cognitive moves and voice cadence, now arguing fiercely from the TARGET WORLDVIEW"
}`;

  const userText = [
    sourceAuthor ? `SPEAKER / AUTHOR: ${sourceAuthor}` : '',
    sourceTitle ? `SOURCE: ${sourceTitle}` : '',
    `TARGET WORLDVIEW TO SWAP INTO: ${target}`,
    sourceText
      ? `ORIGINAL PASSAGE:\n"""\n${sourceText}\n"""`
      : 'ORIGINAL PASSAGE: Transcribe the quote/post shown in the attached image and perform the worldview swap on it.',
  ].filter(Boolean).join('\n\n');

  const userContent = cleanImage
    ? [
        { type: 'text', text: userText },
        { type: 'image_url', image_url: { url: cleanImage } },
      ]
    : userText;

  const res = await deps.complete(
    [
      { role: 'system', content: system },
      { role: 'user', content: userContent },
    ],
    { max_tokens: 2100, temperature: 0.45, json_mode: true, reasoning_effort: 'low', timeoutMs: 45000 },
  );

  const raw = parseJsonObject(res?.response);
  if (!raw || typeof raw !== 'object' || !String(raw.swappedTake || '').trim()) {
    throw makeErr('Model returned an unreadable swap payload — try again.', 502);
  }

  const preservedMoves = (Array.isArray(raw.preservedMoves) ? raw.preservedMoves : [])
    .map((m) => {
      const op = String(m?.operator || 'DECOUPLE').trim().toUpperCase().replace(/[\s-]+/g, '_');
      const quote = String(m?.originalQuote || '').trim();
      const span = quote ? verifyQuoteSpan(sourceText, quote) : null;
      return {
        operator: VALID_OPERATOR_IDS.has(op) ? op : 'DECOUPLE',
        originalQuote: quote,
        howItFlips: String(m?.howItFlips || '').trim(),
        span,
      };
    })
    .slice(0, 4);

  const verifiedCount = preservedMoves.filter((m) => m.span?.verified).length;
  const axiomFlips = (Array.isArray(raw.axiomFlips) ? raw.axiomFlips : [])
    .map((f) => ({
      original: String(f?.original || '').trim(),
      swapped: String(f?.swapped || '').trim(),
    }))
    .filter((f) => f.original && f.swapped)
    .slice(0, 4);

  const parody = raw.parodyIdentity && typeof raw.parodyIdentity === 'object' ? raw.parodyIdentity : {};
  const parodyIdentity = {
    archetypeTitle: String(parody.archetypeTitle || `${target} Variant`).trim().slice(0, 100),
    displayName: String(parody.displayName || `${sourceAuthor || 'Speaker'} (Alt-Timeline)`).trim().slice(0, 90),
    handle: String(parody.handle || '@alt_timeline_swap').trim().slice(0, 45),
    bio: String(parody.bio || '').trim().slice(0, 180),
    visualConcept: String(parody.visualConcept || '').trim().slice(0, 320),
  };

  let art = { imageDataUrl: null, model: null, note: null };
  if (generateArt) {
    const artFn = deps.generateArt || generateMuseSwapArt;
    art = await artFn(
      {
        visualConcept: parodyIdentity.visualConcept,
        targetFramework: target,
        archetypeTitle: parodyIdentity.archetypeTitle,
      },
      { fetch: deps.fetch, env: deps.env, byok: deps.byok },
    );
  }

  return {
    swap: {
      parodyDisclaimer: 'DOGMATICON · WORLDVIEW REMIX · SATIRICAL ALTERNATE TIMELINE (NOT A REAL QUOTE)',
      source: {
        text: sourceText,
        author: sourceAuthor || 'Original Speaker',
        title: sourceTitle || null,
        kind: sourceKind,
        url: resolvedUrl || null,
      },
      targetFramework: target,
      originalStance: String(raw.originalStance || '').trim(),
      cadenceNotes: String(raw.cadenceNotes || '').trim(),
      preservedMoves,
      verification: {
        totalSpans: preservedMoves.filter((m) => m.originalQuote).length,
        verifiedSpans: verifiedCount,
      },
      axiomFlips,
      fractureNote: String(raw.fractureNote || '').trim(),
      dogmaticonVerdict: String(raw.dogmaticonVerdict || raw.fractureNote || '').trim().slice(0, 200),
      parodyIdentity,
      swappedTake: String(raw.swappedTake || '').trim(),
      art,
      modelUsed: res?.model || null,
    },
  };
}
