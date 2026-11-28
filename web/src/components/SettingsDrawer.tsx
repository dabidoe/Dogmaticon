import { useState } from 'react';
import { KeyRound, ShieldAlert, X } from 'lucide-react';
import type { BudgetStatus, ByokSettings } from '../lib/types';

interface Props {
  open: boolean;
  onClose: () => void;
  byok: ByokSettings;
  onSaveByok: (next: ByokSettings) => void;
  budget: BudgetStatus | null;
}

export function SettingsDrawer({ open, onClose, byok, onSaveByok, budget }: Props) {
  const [apiKey, setApiKey] = useState(byok.apiKey);
  const [baseUrl, setBaseUrl] = useState(byok.baseUrl);
  const [model, setModel] = useState(byok.model);

  if (!open) return null;

  const fmtDollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveByok({ apiKey: apiKey.trim(), baseUrl: baseUrl.trim(), model: model.trim() });
    onClose();
  };

  const handleClear = () => {
    setApiKey('');
    setBaseUrl('');
    setModel('');
    onSaveByok({ apiKey: '', baseUrl: '', model: '' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg border-2 border-[#141413] bg-[#fcfaf4] shadow-[8px_8px_0_0_#141413]">
        <div className="flex items-center justify-between border-b border-[#141413] bg-[#141413] px-5 py-3 text-[#faf7f0]">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider">
            <KeyRound className="h-4 w-4 text-[#f59e0b]" />
            Inference Budget &amp; Optional BYOK
          </div>
          <button type="button" onClick={onClose} className="hover:text-[#f59e0b]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {budget && (
            <div className="border border-[#d6cfc0] bg-[#f4efe3] p-4 text-xs">
              <div className="mb-2 flex items-center justify-between font-mono font-bold uppercase text-[#141413]">
                <span>Hosted Global Spend Guardrail</span>
                <span className={budget.hostedInferenceAvailable ? 'text-emerald-800' : 'text-[#c8372d]'}>
                  {budget.hostedInferenceAvailable ? 'Active' : 'Cap Reached'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 font-mono text-[11px]">
                <div>
                  <div className="text-[#57534e]">Today ({budget.dayKey})</div>
                  <div className="text-sm font-bold text-[#141413]">
                    {fmtDollars(budget.dailySpentCents)} / {fmtDollars(budget.dailyBudgetCents)}
                  </div>
                </div>
                <div>
                  <div className="text-[#57534e]">Month ({budget.monthKey})</div>
                  <div className="text-sm font-bold text-[#141413]">
                    {fmtDollars(budget.monthlySpentCents)} / {fmtDollars(budget.monthlyBudgetCents)}
                  </div>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-[#57534e]">
                Guests get up to {budget.ipDailyLimit} free runs/day while global spend is under cap. Curated gallery
                examples always cost $0.
              </p>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-3">
            <div className="flex items-start gap-2 border border-amber-800/30 bg-amber-50 p-3 text-xs text-amber-950">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                <strong>Bring Your Own Key (BYOK):</strong> Stored only in your browser’s{' '}
                <code>localStorage</code> and sent per-request to bypass hosted quotas. Dogmaticon never logs or
                persists your key on the server.
              </p>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#141413]">
                API Key (Meta Muse, OpenAI, OpenRouter, xAI, etc.)
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Paste your provider API key (optional)"
                className="w-full border border-[#141413] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#141413]">
                  Base URL (Optional)
                </label>
                <input
                  type="text"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://api.meta.ai/v1"
                  className="w-full border border-[#141413] bg-white px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#141413]">
                  Model (Optional)
                </label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="muse-ember-1.0"
                  className="w-full border border-[#141413] bg-white px-3 py-2 font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={handleClear}
                className="font-mono text-xs text-[#57534e] underline hover:text-[#c8372d]"
              >
                Clear saved key
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="border border-[#141413] bg-white px-3 py-1.5 font-mono text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="border border-[#141413] bg-[#141413] px-4 py-1.5 font-mono text-xs font-bold text-[#faf7f0] hover:bg-[#c8372d] hover:border-[#c8372d]"
                >
                  Save in Browser
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
