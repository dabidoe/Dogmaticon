/**
 * Dynamic Open Graph HTML Injector for `/s/:slug`.
 *
 * Security & privacy rule:
 *  - Only curated gallery items and user records with `visibility === 'public'`
 *    receive descriptive OG metadata.
 *  - Private or unknown slugs receive `noindex, nofollow` and generic site meta
 *    so social link crawlers can NEVER scrape private drafts.
 */

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOgMetadata(record, { baseUrl = 'https://dogmaticon.app' } = {}) {
  const cleanBase = String(baseUrl || 'https://dogmaticon.app').replace(/\/+$/, '');

  const defaultImage = `${cleanBase}/images/og-default.png`;

  if (!record || record.visibility !== 'public') {
    return {
      isPublic: false,
      title: 'Dogmaticon — What if belief systems were programmable?',
      description: 'Compile any post into a structured Belief IR, see its deterministic worldview breakdown, and transform its axioms without losing its logic.',
      url: cleanBase,
      image: defaultImage,
      robots: 'noindex, nofollow',
    };
  }

  const shareUrl = `${cleanBase}/s/${encodeURIComponent(record.slug)}`;

  if (record.kind === 'editorial_case') {
    const img = record.ogImage ? `${cleanBase}${record.ogImage}` : defaultImage;
    return {
      isPublic: true,
      title: `${record.title} | Dogmaticon`,
      description: String(record.description || '').slice(0, 200),
      url: shareUrl,
      image: img,
      robots: 'index, follow',
    };
  }

  if (record.kind === 'belief' && record.ir) {
    const mixStr = (record.worldviewMix?.matches || [])
      .map((m) => `${m.percent}% ${m.name}`)
      .join(' · ');
    const desc = [mixStr, record.ir.verdict || record.ir.summary].filter(Boolean).join(' — ');
    return {
      isPublic: true,
      title: `${record.ir.title || record.title} | Dogmaticon`,
      description: (desc || 'Verified Belief IR and deterministic worldview mix on Dogmaticon.').slice(0, 200),
      url: shareUrl,
      image: defaultImage,
      robots: 'index, follow',
    };
  }

  if (record.kind === 'transform' && record.transform) {
    const lens = record.transform.targetLens || 'Transform';
    const desc = record.transform.transformedText || record.transform.verdict || 'Move-preserving worldview transform on Dogmaticon.';
    return {
      isPublic: true,
      title: `[${lens}] ${record.title} | Dogmaticon`,
      description: desc.slice(0, 200),
      url: shareUrl,
      image: defaultImage,
      robots: 'index, follow',
    };
  }

  if (record.kind === 'swap' && record.swap) {
    const archetype = record.swap.parodyIdentity?.archetypeTitle || record.title;
    const desc = record.swap.dogmaticonVerdict
      || record.swap.swappedTake?.slice(0, 180)
      || 'Satirical move-preserving worldview remix on Dogmaticon.';
    const artUrl = record.swap.art?.imageDataUrl && !record.swap.art.imageDataUrl.startsWith('data:')
      ? (record.swap.art.imageDataUrl.startsWith('http') ? record.swap.art.imageDataUrl : `${cleanBase}${record.swap.art.imageDataUrl}`)
      : null;
    return {
      isPublic: true,
      title: `${record.title} · ${archetype} | Dogmaticon`,
      description: `[Parody Remix] ${desc}`.slice(0, 200),
      url: shareUrl,
      image: artUrl,
      robots: 'index, follow',
    };
  }

  if (record.kind === 'crucible' && record.crucible) {
    const lenses = (record.crucible.runs || []).map((r) => r.lensName.split(' (')[0]).join(' vs. ');
    const desc = record.crucible.dogmaticonVerdict
      || record.crucible.contrastSummary
      || 'Incompatible philosophical frameworks collided on Dogmaticon.';
    return {
      isPublic: true,
      title: `${record.title} · ${lenses} | Dogmaticon Crucible`,
      description: desc.slice(0, 200),
      url: shareUrl,
      image: null,
      robots: 'index, follow',
    };
  }

  const tag = record.spectrum?.archetypeTag || 'Argument X-Ray';
  const desc = record.spectrum?.verdict || record.analysis?.summary || 'Verified argument X-Ray and rubric-backed Spectrum on Dogmaticon.';
  return {
    isPublic: true,
    title: `${record.title} · ${tag} | Dogmaticon`,
    description: desc.slice(0, 200),
    url: shareUrl,
    image: null,
    robots: 'index, follow',
  };
}

export function injectOgMetaIntoHtml(html, meta) {
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="robots" content="${escapeHtml(meta.robots)}" />`,
    `<meta property="og:site_name" content="Dogmaticon" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(meta.url)}" />`,
    meta.image ? `<meta property="og:image" content="${escapeHtml(meta.image)}" />` : '',
    `<meta name="twitter:card" content="${meta.image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    meta.image ? `<meta name="twitter:image" content="${escapeHtml(meta.image)}" />` : '',
  ].filter(Boolean).join('\n    ');

  const stripped = String(html || '').replace(/<title>[\s\S]*?<\/title>/i, '');
  if (stripped.includes('</head>')) {
    return stripped.replace('</head>', `    ${tags}\n  </head>`);
  }
  return `<!doctype html><html><head>${tags}</head><body><div id="root"></div></body></html>`;
}
