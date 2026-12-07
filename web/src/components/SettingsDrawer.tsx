import { useState } from 'react';
import { X } from 'lucide-react';
import type { BudgetStatus, ByokSettings, QuotaStatus } from '../lib/types';

interface Props {
  open: boolean;
  onClose: () => void;
  byok: ByokSettings;
  onSaveByok: (next: ByokSettings) => void;
  budget: BudgetStatus | null;
  quota: QuotaStatus | null;
}

export function SettingsDrawer({ open, onClose, byok, onSaveByok, budget, quota }: Props) {
  const [apiKey, setApiKey] = useState(byok.apiKey);
  const [baseUrl, setBaseUrl] = useState(byok.baseUrl);
  const [model, setModel] = useState(byok.model);

  if (!open) return null;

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
      <div className="w-full max-w-md rounded-none border border-[#e4e4e7] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#e4e4e7] px-5 py-4">
          <h2 className="font-editorial text-lg text-[#0a0a0a]">Free runs &amp; API key</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-[#71717a] hover:text-[#0a0a0a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5 text-sm">
          {(quota || budget) && (
            <div className="rounded-none bg-[#f4f4f5] p-4 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-medium text-[#0a0a0a]">Free runs</span>
                <span className={(quota ? quota.remaining > 0 : budget?.hostedInferenceAvailable) ? 'text-emerald-800' : 'text-[#b91c1c]'}>
                  {(quota ? quota.remaining > 0 : budget?.hostedInferenceAvailable) ? 'Available' : 'Used up'}
                </span>
              </div>
              <p className="text-sm font-medium text-[#0a0a0a]">
                {quota
                  ? `${quota.remaining} of ${quota.limit} ${quota.mode === 'user' ? 'runs left today.' : 'free runs left.'}`
                  : budget?.ipRemaining === null
                    ? `Up to ${budget?.ipDailyLimit} free runs a day.`
                    : `${budget?.ipRemaining} of ${budget?.ipDailyLimit} free runs left today.`}
              </p>
              <p className="mt-2.5 leading-relaxed text-[#71717a]">
                Worked examples are always free. Need more? Sign in with Google or add your own API key below.
              </p>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-3.5">
            <p className="text-xs leading-relaxed text-[#3f3f46]">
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
                className="w-full rounded-none border border-[#e4e4e7] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#0a0a0a]"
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
                  className="w-full rounded-none border border-[#e4e4e7] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#0a0a0a]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#44403c]">Model</label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="muse-ember-1.0"
                  className="w-full rounded-none border border-[#e4e4e7] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#0a0a0a]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={handleClear}
                className="text-xs text-[#71717a] hover:text-[#b91c1c]"
              >
                Clear saved key
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-none border border-[#e4e4e7] px-3 py-1.5 text-xs text-[#44403c] hover:border-[#0a0a0a]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-none bg-[#0a0a0a] px-4 py-1.5 text-xs font-medium text-[#f4f4f5] hover:bg-[#b91c1c]"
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
