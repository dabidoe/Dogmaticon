import type { DogmaticonRecord } from './types';

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.length > 0) {
    const joined = lines.join(' ');
    if (joined.length < text.trim().length - 4) {
      lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:!?]?$/, '')}…`;
    }
  }
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function downloadEditorialCardPng(record: DogmaticonRecord): Promise<void> {
  const width = 1200;
  const height = 675;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Warm newsprint paper base
  ctx.fillStyle = '#f6f2e8';
  ctx.fillRect(0, 0, width, height);

  // Outer double editorial rule
  ctx.strokeStyle = '#141413';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, width - 40, height - 40);
  ctx.lineWidth = 1;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  if (record.kind === 'swap' && record.swap) {
    const s = record.swap;
    // Unremovable top parody banner
    ctx.fillStyle = '#c8372d';
    ctx.fillRect(28, 28, width - 56, 46);
    ctx.fillStyle = '#faf7f0';
    ctx.font = '700 16px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('DOGMATICON · WORLDVIEW REMIX · SATIRICAL ALTERNATE TIMELINE (NOT A REAL QUOTE)', 48, 57);

    // Avatar or geometric risograph badge
    const avatarX = 52;
    const avatarY = 98;
    const avatarSize = 148;
    const img = s.art?.imageDataUrl ? await loadImage(s.art.imageDataUrl) : null;
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(avatarX, avatarY, avatarSize, avatarSize);
      ctx.clip();
      ctx.drawImage(img, avatarX, avatarY, avatarSize, avatarSize);
      ctx.restore();
      ctx.strokeStyle = '#141413';
      ctx.lineWidth = 2;
      ctx.strokeRect(avatarX, avatarY, avatarSize, avatarSize);
    } else {
      ctx.fillStyle = s.art?.palette?.bg || '#1e293b';
      ctx.fillRect(avatarX, avatarY, avatarSize, avatarSize);
      ctx.fillStyle = s.art?.palette?.accent || '#f59e0b';
      ctx.fillRect(avatarX, avatarY + avatarSize - 16, avatarSize, 16);
      ctx.fillStyle = s.art?.palette?.ink || '#faf7f0';
      ctx.font = '700 44px Georgia, serif';
      const initials = (s.parodyIdentity?.archetypeTitle || 'DG')
        .replace(/^the\s+/i, '')
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('');
      ctx.fillText(initials || 'DG', avatarX + 38, avatarY + 86);
      ctx.font = '700 11px ui-monospace, Menlo, monospace';
      ctx.fillText('ALT-TIMELINE', avatarX + 26, avatarY + 116);
    }

    // Header identity next to avatar
    const headerX = avatarX + avatarSize + 28;
    ctx.fillStyle = '#141413';
    ctx.font = '700 30px Georgia, serif';
    ctx.fillText(s.parodyIdentity.archetypeTitle.slice(0, 44), headerX, 132);
    ctx.fillStyle = '#57534e';
    ctx.font = '600 17px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(`${s.parodyIdentity.displayName}  ·  ${s.parodyIdentity.handle}`, headerX, 162);
    ctx.fillStyle = '#a16207';
    ctx.font = '700 14px ui-monospace, Menlo, monospace';
    ctx.fillText(`TARGET AXIOMS: ${s.targetFramework.slice(0, 68).toUpperCase()}`, headerX, 192);
    ctx.fillStyle = '#44403c';
    ctx.font = 'italic 15px Georgia, serif';
    const bioLines = wrapLines(ctx, s.parodyIdentity.bio || s.cadenceNotes, width - headerX - 54, 2);
    bioLines.forEach((line, idx) => ctx.fillText(line, headerX, 220 + idx * 20));

    // Rule
    ctx.strokeStyle = '#d6cfc0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(52, 268);
    ctx.lineTo(width - 52, 268);
    ctx.stroke();

    // Swapped quote body
    ctx.fillStyle = '#141413';
    ctx.font = '400 25px Georgia, serif';
    const quoteLines = wrapLines(ctx, `“${s.swappedTake}”`, width - 104, 6);
    quoteLines.forEach((line, idx) => {
      ctx.fillText(line, 52, 312 + idx * 35);
    });

    // Verified moves strip
    const stripY = 532;
    ctx.fillStyle = '#ede7d8';
    ctx.fillRect(52, stripY, width - 104, 48);
    ctx.strokeStyle = '#d6cfc0';
    ctx.strokeRect(52, stripY, width - 104, 48);
    ctx.fillStyle = '#141413';
    ctx.font = '700 14px ui-monospace, Menlo, monospace';
    const ops = s.preservedMoves.map((m) => m.operator).join('  →  ') || 'REVALUE';
    ctx.fillText(
      `MOVES HELD CONSTANT: ${ops}   (${s.verification.verifiedSpans}/${s.verification.totalSpans} spans verified)`,
      68,
      stripY + 30,
    );

    // Footer verdict + branding
    ctx.fillStyle = '#c8372d';
    ctx.font = '700 15px ui-monospace, Menlo, monospace';
    ctx.fillText('@DOGMATICON VERDICT:', 52, 616);
    ctx.fillStyle = '#141413';
    ctx.font = 'italic 16px Georgia, serif';
    const verdictLine = wrapLines(ctx, s.dogmaticonVerdict || s.fractureNote, width - 290, 1)[0] || '';
    ctx.fillText(verdictLine, 250, 616);

    ctx.fillStyle = '#57534e';
    ctx.font = '700 13px ui-monospace, Menlo, monospace';
    ctx.fillText('DOGMATICON · Remix the architecture of belief.', 52, 642);
  } else if (record.kind === 'xray' && record.spectrum && record.analysis) {
    const sp = record.spectrum;
    const an = record.analysis;

    // Top bar
    ctx.fillStyle = '#141413';
    ctx.fillRect(28, 28, width - 56, 46);
    ctx.fillStyle = '#faf7f0';
    ctx.font = '700 16px ui-monospace, Menlo, monospace';
    ctx.fillText('DOGMATICON · ARGUMENT X-RAY & RUBRIC SPECTRUM (ZERO ARBITRARY PERCENTAGES)', 48, 57);

    // Title & Archetype
    ctx.fillStyle = '#c8372d';
    ctx.font = '700 15px ui-monospace, Menlo, monospace';
    ctx.fillText(sp.archetypeTag.toUpperCase(), 52, 114);
    ctx.fillStyle = '#141413';
    ctx.font = '700 32px Georgia, serif';
    ctx.fillText(record.title.slice(0, 56), 52, 154);

    // Deterministic receipts line
    const g = sp.deterministicMetrics.evidenceGrounding;
    const p = sp.deterministicMetrics.premiseExplicitness;
    ctx.fillStyle = '#57534e';
    ctx.font = '700 14px ui-monospace, Menlo, monospace';
    ctx.fillText(
      `VERIFIED SPANS: ${g.verified}/${g.total}   ·   EXPLICIT PREMISES: ${p.explicit}/${p.total}   ·   MOVES: ${sp.deterministicMetrics.operatorChain.join(' → ')}`,
      52,
      188,
    );

    // 3 Anchored Rubric Bars (1–5)
    const scales = [
      sp.rubricScores.epistemicRigidity,
      sp.rubricScores.rhetoricalHeat,
      sp.rubricScores.axiomVisibility,
    ];
    scales.forEach((sc, idx) => {
      const y = 228 + idx * 62;
      ctx.fillStyle = '#141413';
      ctx.font = '700 16px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(`${sc.label}: ${sc.score ?? '?'}/5${sc.levelLabel ? ` (${sc.levelLabel})` : ''}`, 52, y);
      for (let pip = 1; pip <= 5; pip += 1) {
        const px = 420 + (pip - 1) * 58;
        ctx.fillStyle = sc.score !== null && pip <= sc.score ? '#c8372d' : '#e5dfd1';
        ctx.fillRect(px, y - 16, 48, 18);
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 1;
        ctx.strokeRect(px, y - 16, 48, 18);
      }
      ctx.fillStyle = '#57534e';
      ctx.font = '400 13px ui-sans-serif, system-ui, sans-serif';
      const note = wrapLines(ctx, sc.evidenceNote || sc.levelCriterion || '', width - 104, 1)[0] || '';
      ctx.fillText(note, 52, y + 22);
    });

    // Hidden axiom box
    const boxY = 428;
    ctx.fillStyle = '#ede7d8';
    ctx.fillRect(52, boxY, width - 104, 72);
    ctx.strokeStyle = '#d6cfc0';
    ctx.strokeRect(52, boxY, width - 104, 72);
    ctx.fillStyle = '#a16207';
    ctx.font = '700 13px ui-monospace, Menlo, monospace';
    ctx.fillText('INFERRED HIDDEN AXIOM (SEPARATE FROM VERIFIED TEXT):', 68, boxY + 26);
    ctx.fillStyle = '#141413';
    ctx.font = '400 17px Georgia, serif';
    const axLine = wrapLines(ctx, sp.inferredInterpretations.hiddenAxioms[0] || an.stoppingCondition.bedrock || '—', width - 136, 1)[0] || '—';
    ctx.fillText(axLine, 68, boxY + 54);

    // @dogmaticon Verdict
    ctx.fillStyle = '#c8372d';
    ctx.font = '700 15px ui-monospace, Menlo, monospace';
    ctx.fillText('@DOGMATICON VERDICT:', 52, 540);
    ctx.fillStyle = '#141413';
    ctx.font = 'italic 22px Georgia, serif';
    const vLines = wrapLines(ctx, `“${sp.verdict}”`, width - 104, 2);
    vLines.forEach((line, idx) => ctx.fillText(line, 52, 574 + idx * 28));

    ctx.fillStyle = '#57534e';
    ctx.font = '700 13px ui-monospace, Menlo, monospace';
    ctx.fillText('DOGMATICON · Remix the architecture of belief.', 52, 638);
  } else if (record.kind === 'crucible' && record.crucible) {
    const cr = record.crucible;
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(28, 28, width - 56, 46);
    ctx.fillStyle = '#faf7f0';
    ctx.font = '700 16px ui-monospace, Menlo, monospace';
    ctx.fillText('DOGMATICON · DECISION CRUCIBLE · INCOMPATIBLE WORLDVIEW COLLISION', 48, 57);

    ctx.fillStyle = '#141413';
    ctx.font = '700 30px Georgia, serif';
    ctx.fillText(cr.title.slice(0, 56), 52, 118);

    ctx.fillStyle = '#44403c';
    ctx.font = 'italic 16px Georgia, serif';
    const dLines = wrapLines(ctx, `“${cr.dilemma}”`, width - 104, 2);
    dLines.forEach((line, idx) => ctx.fillText(line, 52, 148 + idx * 22));

    const colW = Math.floor((width - 104 - 28) / Math.max(1, cr.runs.length));
    cr.runs.slice(0, 3).forEach((run, idx) => {
      const x = 52 + idx * (colW + 14);
      const y = 204;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, colW, 300);
      ctx.strokeStyle = '#141413';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, colW, 300);

      ctx.fillStyle = '#c8372d';
      ctx.font = '700 12px ui-monospace, Menlo, monospace';
      ctx.fillText(run.lensName.split(' (')[0].toUpperCase().slice(0, 28), x + 14, y + 26);

      ctx.fillStyle = '#141413';
      ctx.font = '700 14px ui-sans-serif, system-ui, sans-serif';
      const actionLines = wrapLines(ctx, run.concreteAction, colW - 28, 5);
      actionLines.forEach((line, lIdx) => ctx.fillText(line, x + 14, y + 54 + lIdx * 20));

      ctx.fillStyle = '#57534e';
      ctx.font = 'italic 13px Georgia, serif';
      const blindLines = wrapLines(ctx, `Blind spot: ${run.blindSpotOnThisCase}`, colW - 28, 3);
      blindLines.forEach((line, lIdx) => ctx.fillText(line, x + 14, y + 196 + lIdx * 19));
    });

    ctx.fillStyle = '#c8372d';
    ctx.font = '700 15px ui-monospace, Menlo, monospace';
    ctx.fillText('@DOGMATICON VERDICT:', 52, 548);
    ctx.fillStyle = '#141413';
    ctx.font = 'italic 20px Georgia, serif';
    const vLines = wrapLines(ctx, `“${cr.dogmaticonVerdict}”`, width - 104, 2);
    vLines.forEach((line, idx) => ctx.fillText(line, 52, 580 + idx * 26));

    ctx.fillStyle = '#57534e';
    ctx.font = '700 13px ui-monospace, Menlo, monospace';
    ctx.fillText('DOGMATICON · Remix the architecture of belief.', 52, 640);
  }

  const link = document.createElement('a');
  link.download = `dogmaticon-${record.slug}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
