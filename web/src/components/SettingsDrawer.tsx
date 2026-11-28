import { useState } from 'react';
import { X } from 'lucide-react';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-sm border border-[#e7e2d8] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#efeae0] px-5 py-4">
          <h2 className="font-editorial text-lg text-[#1c1917]">Budget &amp; API key</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-[#78716c] hover:text-[#1c1917]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5 text-sm">
          {budget && (
            <div className="rounded-sm bg-[#faf8f4] p-4 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-medium text-[#1c1917]">Hosted free budget</span>
                <span className={budget.hostedInferenceAvailable ? 'text-emerald-800' : 'text-[#b91c1c]'}>
                  {budget.hostedInferenceAvailable ? 'Available' : 'Cap reached'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 font-mono text-[11px] text-[#57534e]">
                <div>
                  <div>Today</div>
                  <div className="mt-0.5 text-sm font-medium text-[#1c1917]">
                    {fmtDollars(budget.dailySpentCents)} / {fmtDollars(budget.dailyBudgetCents)}
                  </div>
                </div>
                <div>
                  <div>This month</div>
                  <div className="mt-0.5 text-sm font-medium text-[#1c1917]">
                    {fmtDollars(budget.monthlySpentCents)} / {fmtDollars(budget.monthlyBudgetCents)}
                  </div>
                </div>
              </div>
              <p className="mt-2.5 leading-relaxed text-[#78716c]">
                Up to {budget.ipDailyLimit} free runs/day per visitor. Worked examples are always free.
              </p>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-3.5">
            <p className="text-xs leading-relaxed text-[#57534e]">
              Optional: paste your own Meta Muse, OpenAI, OpenRouter, or xAI key to bypass hosted quotas. Stored only in
              your browser’s <code className="font-mono text-[11px]">localStorage</code> and never logged server-side.
            </p>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#44403c]">API key</label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Paste provider API key (optional)"
                className="w-full rounded-sm border border-[#e7e2d8] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#1c1917]"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#44403c]">Base URL</label>
                <input
                  type="text"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://api.meta.ai/v1"
                  className="w-full rounded-sm border border-[#e7e2d8] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#1c1917]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#44403c]">Model</label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="muse-ember-1.0"
                  className="w-full rounded-sm border border-[#e7e2d8] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#1c1917]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={handleClear}
                className="text-xs text-[#78716c] hover:text-[#b91c1c]"
              >
                Clear saved key
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-sm border border-[#e7e2d8] px-3 py-1.5 text-xs text-[#44403c] hover:border-[#1c1917]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-sm bg-[#1c1917] px-4 py-1.5 text-xs font-medium text-[#faf8f4] hover:bg-[#b91c1c]"
                >
                  Save
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
