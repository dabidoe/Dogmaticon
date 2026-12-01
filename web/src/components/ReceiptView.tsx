import { useEffect, useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { fetchRecord, patchVisibility } from '../lib/api';
import type { DogmaticonRecord } from '../lib/types';
import { findEditorialCase } from '../content/cases';
import { ArgumentSpread } from './ArgumentSpread';

export function ReceiptView({
  slug,
  onNavigate,
  onOpenMethod,
}: {
  slug: string;
  onNavigate: (path: string) => void;
  onOpenMethod: (anchor?: string) => void;
}) {
  const curated = findEditorialCase(slug);
  const [record, setRecord] = useState<DogmaticonRecord | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(!curated);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (curated) {
      setLoading(false);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    fetchRecord(slug)
      .then((res) => {
        if (!active) return;
        setRecord(res.record);
        setCanManage(Boolean(res.canManageVisibility));
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Receipt not found or private.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, curated]);

  if (curated) {
    return (
      <div className="mx-auto w-full max-w-5xl py-10">
        <ArgumentSpread
          key={curated.slug}
          issueNumber={curated.issueNumber}
          headline={curated.headline}
          dek={curated.dek}
          sourceLabel={curated.sourceLabel}
          sourceText={curated.sourceText}
          plateImage={curated.plateImage}
          plateCaption={curated.plateCaption}
          provenanceNote={curated.provenanceNote}
          premiseQuestion={curated.premiseQuestion}
          premiseFrom={curated.premiseFrom}
          premiseTo={curated.premiseTo}
          seamNote={curated.seamNote}
          spanPairs={curated.spanPairs}
          ir={curated.ir}
          worldviewMix={curated.worldviewMix}
          transform={curated.transform}
          compactReply={curated.compactReply}
          slug={curated.slug}
          visibility="public"
          onTryAnotherPremise={() => onNavigate(`/examine?from=${encodeURIComponent(curated.slug)}`)}
          onOpenMethod={onOpenMethod}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 items-center justify-center py-20 font-mono text-xs text-[#71717a]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading receipt…
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="mx-auto w-full max-w-2xl py-20">
        <h1 className="text-2xl font-semibold text-[#0a0a0a]">Receipt unavailable</h1>
        <p className="mt-2 text-sm text-[#3f3f46]">
          {error || 'This Dogmaticon receipt is private or no longer exists.'}
        </p>
        <a
          href="/examine"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            onNavigate('/examine');
          }}
          className="mt-5 inline-flex items-center gap-1.5 bg-[#0a0a0a] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0044cc]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Examine a passage
        </a>
      </div>
    );
  }

  const handleToggleVisibility = async () => {
    const next = record.visibility === 'public' ? 'private' : 'public';
    const updated = await patchVisibility(record.slug, next);
    setRecord({ ...record, visibility: updated.visibility });
  };

  const sourceText =
    record.ir?.source?.text
    || record.swap?.source?.text
    || record.analysis?.source?.text
    || '';

  return (
    <div className="mx-auto w-full max-w-5xl py-10">
      <ArgumentSpread
        key={record.slug}
        headline={record.ir?.title || record.title}
        dek={record.ir?.summary || record.analysis?.summary || null}
        sourceLabel={record.ir?.source?.author || record.ir?.source?.url || 'Shared Receipt'}
        sourceText={sourceText}
        ir={record.ir || null}
        analysis={record.analysis}
        worldviewMix={record.worldviewMix || null}
        transform={record.transform || null}
        compactReply={record.compactReply || null}
        slug={record.slug}
        visibility={record.visibility}
        canManageVisibility={canManage}
        onToggleVisibility={canManage ? handleToggleVisibility : undefined}
        onTryAnotherPremise={() => onNavigate(`/examine?from=${encodeURIComponent(record.slug)}`)}
        onOpenMethod={onOpenMethod}
      />
    </div>
  );
}
