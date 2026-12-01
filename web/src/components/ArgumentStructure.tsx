import { OPERATOR_MAP } from '../../shared/schema.js';
import { CANONICAL_VALUE_MAP } from '../../shared/worldviews.js';
import type { BeliefAxiom, BeliefIr, VerifiedSpan, XrayAnalysis } from '../lib/types';
import { AnalysisTerm } from './AnalysisTerm';

const heading = 'text-xs font-semibold text-[#52525b]';
const evidenceTiers = {
  verbatim: { label: 'Verbatim', definition: 'A source excerpt supports this premise.', color: 'border border-[#d4d4d8] bg-[#f4f4f5] text-[#0a0a0a]' },
  explicit: { label: 'Explicit', definition: 'A premise stated in the passage and presented here in paraphrase.', color: 'border border-[#e4e4e7] bg-white text-[#3f3f46]' },
  inferred: { label: 'Inferred', definition: 'An unstated premise reconstructed from the argument.', color: 'border border-[#e4e4e7] bg-[#fafafa] text-[#71717a]' },
};

export function sourceExcerpt(source: string[], span?: VerifiedSpan | null) {
  if (!span?.verified || !span.matchedText || span.start == null || span.end == null) return null;
  const text = source.slice(span.start, span.end).join('');
  return text === span.matchedText ? text : null;
}

export function ArgumentStructure({
  ir,
  analysis,
  excerpt,
  onOpenMethod,
}: {
  ir: BeliefIr | null;
  analysis?: XrayAnalysis | null;
  excerpt: (id: string, span: VerifiedSpan | null) => React.ReactNode;
  onOpenMethod?: (anchor?: string) => void;
}) {
  if (!ir && !analysis) return null;

  const premises: BeliefAxiom[] = ir?.axioms || (analysis?.before || []).map((premise) => ({ ...premise, quote: premise.span?.quote || null }));
  const moves = ir?.operators || (analysis?.steps || []).map((step) => ({
    ...step, op: step.operator, label: OPERATOR_MAP[step.operator]?.label || step.operator, effect: step.transformation,
  }));
  const values = ir?.values || [];

  return (
    <section aria-label="Argument structure" className="space-y-6 border-b border-[#e4e4e7] py-6">
      <div className="grid gap-6 md:grid-cols-2">
        <section>
          <h2 className={heading}>Premises detected</h2>
          {premises.length ? (
            <ul className="mt-2 space-y-3">
              {premises.map((premise) => {
                const tier = evidenceTiers[premise.evidenceTier || (premise.span?.verified
                  ? 'verbatim' : premise.provenance === 'explicit_in_text' ? 'explicit' : 'inferred')];
                return (
                  <li key={premise.id} className="border-l border-[#e4e4e7] pl-3 text-sm">
                    <span className={`mr-2 px-1.5 py-0.5 font-mono text-[10px] ${tier.color}`}>
                      <AnalysisTerm definition={tier.definition}>{tier.label}</AnalysisTerm>
                    </span>
                    {premise.claim}
                    {excerpt(`ax-${premise.id}`, premise.span)}
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-2 text-sm text-[#71717a]">No premises detected.</p>}
        </section>

        <section>
          <h2 className={heading}>Cognitive operators</h2>
          {moves.length ? (
            <ol className="mt-2 space-y-3">
              {moves.map((move) => {
                const definition = OPERATOR_MAP[move.op];
                return (
                  <li key={move.order} className="border-l border-[#e4e4e7] pl-3 text-sm">
                    <div className="font-medium">
                      <AnalysisTerm definition={definition?.shortDesc || move.effect}>{move.label}</AnalysisTerm>
                      {onOpenMethod && (
                        <button type="button" aria-label={`Read ${move.label} in Method`} onClick={() => onOpenMethod(`op-${move.op}`)} className="ml-2 text-[#0044cc]">↗</button>
                      )}
                    </div>
                    <p className="mt-0.5 break-words text-[#3f3f46]">
                      {move.target && move.target !== 'core premise' && <>{move.target} · </>}{move.effect}
                    </p>
                    {excerpt(`op-${move.order}`, move.span)}
                  </li>
                );
              })}
            </ol>
          ) : <p className="mt-2 text-sm text-[#71717a]">No cognitive operators detected.</p>}
        </section>
      </div>

      {analysis?.after.length ? (
        <section>
          <h2 className={heading}>Conclusions</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {analysis.after.map((claim) => (
              <li key={claim.id}>{claim.claim}{excerpt(`after-${claim.id}`, claim.span)}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {ir && (
        <section>
          <h2 className={heading}>Value signals</h2>
          {values.length ? (
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              {(['promote', 'subordinate'] as const).map((polarity) => {
                const matching = values.filter((value) => value.polarity === polarity);
                if (!matching.length) return null;
                return (
                  <div key={polarity}>
                    <h3 className="text-xs font-medium text-[#3f3f46]">{polarity === 'promote' ? 'Elevated' : 'Subordinated'}</h3>
                    <ul className="mt-1 flex flex-wrap gap-2">
                      {matching.map((value) => (
                        <li key={value.key} className="min-w-0 max-w-full border border-[#e4e4e7] bg-white px-2 py-1 text-sm">
                          <AnalysisTerm definition={CANONICAL_VALUE_MAP[value.key]?.desc || value.label}>{value.label}</AnalysisTerm>
                          {excerpt(`value-${value.key}`, value.span)}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          ) : <p className="mt-2 text-sm text-[#71717a]">No value signals detected.</p>}
        </section>
      )}

      {analysis?.competingReading && (
        <section>
          <h2 className={heading}>Alternative reading</h2>
          <p className="mt-2 text-sm">{analysis.competingReading.summary}</p>
          {analysis.competingReading.whyUncertain && <p className="mt-1 text-sm text-[#71717a]">{analysis.competingReading.whyUncertain}</p>}
        </section>
      )}
    </section>
  );
}
