import { useState } from 'react';
import { ArrowRight, Check, Copy, ExternalLink } from 'lucide-react';
import { EDITORIAL_CASES } from '../content/cases';
import { formatXBotReply } from '../../shared/voice.js';

const GITHUB_URL = 'https://github.com/dabidoe/Dogmaticon';

const MCP_CONFIG_SNIPPET = JSON.stringify(
  {
    mcpServers: {
      dogmaticon: {
        url: 'https://dogmaticon.org/mcp',
      },
    },
  },
  null,
  2,
);

const REST_ENDPOINTS = [
  { method: 'POST', path: '/api/chat', desc: 'Compile Belief IR (premises, assumptions, operators, worldview mix) or run transforms.' },
  { method: 'POST', path: '/api/swap', desc: 'Perspective-swap a passage into a target worldview while preserving structure.' },
  { method: 'POST', path: '/api/xray', desc: 'Take X-Ray with exact Unicode span verification and Spectrum rubric.' },
  { method: 'POST', path: '/api/crucible', desc: 'Collide a moral or strategic dilemma across competing philosophical lenses.' },
  { method: 'POST', path: '/api/persona/chat', desc: 'In-voice conversation with any of 22 thinkers powered by Benchmark-1 intact kernels.' },
  { method: 'GET', path: '/api/presets', desc: 'Full taxonomy ($0): 42 worldviews, 12 operators, target frameworks, starter dilemmas.' },
  { method: 'GET', path: '/api/export.jsonl', desc: 'Verified public Belief IR JSONL feed for offline analysis.' },
];

export function ApiView({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const hustleCase = EDITORIAL_CASES.find((c) => c.slug === 'slow-tax') || EDITORIAL_CASES[0];
  const sampleXReply = formatXBotReply(hustleCase.ir, hustleCase.worldviewMix, { maxChars: 280 });

  const [copiedMcp, setCopiedMcp] = useState(false);
  const [copiedReply, setCopiedReply] = useState(false);

  const copyText = async (text: string, setDone: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl py-10">
      {/* Header */}
      <header className="border-b border-[#0a0a0a] pb-6">
        <div className="font-mono text-[11px] text-[#71717a]">
          MCP · REST API · OPEN SOURCE (MIT)
        </div>
        <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.025em] text-[#0a0a0a] sm:text-4xl">
          Connect Dogmaticon to any agent or app.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#3f3f46]">
          Use Dogmaticon as a remote Streamable HTTP MCP server, call the REST API directly, or run the deterministic belief compiler and intact persona kernels on your own LLM at <strong className="font-semibold text-[#0a0a0a]">$0 API cost</strong>.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 bg-[#0a0a0a] px-3.5 py-2 font-mono text-xs text-white transition hover:bg-[#0044cc]"
          >
            GitHub Repository
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href="/llms.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 border border-[#d4d4d8] bg-white px-3.5 py-2 font-mono text-xs text-[#0a0a0a] transition hover:border-[#0a0a0a]"
          >
            /llms.txt
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href="/method"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return;
              e.preventDefault();
              onNavigate('/method');
            }}
            className="inline-flex items-center gap-1.5 border border-[#d4d4d8] bg-white px-3.5 py-2 font-mono text-xs text-[#3f3f46] transition hover:border-[#0a0a0a] hover:text-[#0a0a0a]"
          >
            Method &amp; Rubric
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      {/* Section 1: Remote MCP Server */}
      <section className="grid gap-8 border-b border-[#e4e4e7] py-8 md:grid-cols-12">
        <div className="md:col-span-5">
          <div className="font-mono text-[11px] text-[#0044cc]">STREAMABLE HTTP · STATELESS</div>
          <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
            Remote MCP Connector
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#3f3f46]">
            Point Claude, Cursor, ChatGPT Connectors, Antigravity, or any MCP client at{' '}
            <code className="bg-[#f4f4f5] px-1 py-0.5 font-mono text-xs text-[#0a0a0a]">
              https://dogmaticon.org/mcp
            </code>
            .
          </p>
          <p className="mt-3 text-xs leading-relaxed text-[#52525b]">
            <strong className="text-[#0a0a0a]">$0 Agent-Native Mode:</strong> External agents can spend their own tokens using{' '}
            <code className="font-mono text-[#0a0a0a]">compile_belief_ir</code> /{' '}
            <code className="font-mono text-[#0a0a0a]">dogmaticon_get_persona_kernel</code> and pass draft IR JSON to{' '}
            <code className="font-mono text-[#0a0a0a]">dogmaticon_verify_and_score</code> for deterministic span verification and scoring against 42 worldviews.
          </p>
        </div>

        <div className="md:col-span-7">
          <div className="flex items-center justify-between border border-b-0 border-[#0a0a0a] bg-[#f4f4f5] px-3.5 py-2">
            <span className="font-mono text-[11px] font-medium text-[#0a0a0a]">
              MCP CLIENT CONFIG
            </span>
            <button
              type="button"
              onClick={() => copyText(MCP_CONFIG_SNIPPET, setCopiedMcp)}
              className="inline-flex items-center gap-1 border border-[#0a0a0a] bg-white px-2 py-0.5 font-mono text-[10px] text-[#0a0a0a] hover:bg-[#0a0a0a] hover:text-white"
            >
              {copiedMcp ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
              {copiedMcp ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
          <pre className="overflow-x-auto border border-[#0a0a0a] bg-white p-4 font-mono text-xs leading-relaxed text-[#0a0a0a]">
            {MCP_CONFIG_SNIPPET}
          </pre>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="border border-[#e4e4e7] bg-[#fafafa] p-3">
              <div className="font-mono text-[10px] font-semibold uppercase text-emerald-800">
                $0 Agent-Native Tools &amp; Prompts
              </div>
              <ul className="mt-1.5 space-y-1 font-mono text-[11px] text-[#27272a]">
                <li>dogmaticon_get_persona_kernel</li>
                <li>dogmaticon_verify_and_score</li>
                <li>dogmaticon_presets</li>
                <li>prompt: compile_belief_ir</li>
                <li>prompt: embody_persona</li>
              </ul>
            </div>
            <div className="border border-[#e4e4e7] bg-[#fafafa] p-3">
              <div className="font-mono text-[10px] font-semibold uppercase text-[#0044cc]">
                Hosted Tools (or BYOK Header)
              </div>
              <ul className="mt-1.5 space-y-1 font-mono text-[11px] text-[#27272a]">
                <li>dogmaticon_analyze</li>
                <li>dogmaticon_transform</li>
                <li>dogmaticon_crucible</li>
                <li>dogmaticon_persona_chat</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: REST API */}
      <section className="border-b border-[#e4e4e7] py-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="font-mono text-[11px] text-[#71717a]">HTTP / JSON</div>
            <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#0a0a0a]">
              REST Endpoints
            </h2>
          </div>
          <span className="font-mono text-[11px] text-[#52525b]">
            BYOK header: <code className="bg-[#f4f4f5] px-1 py-0.5 text-[#0a0a0a]">X-Dogmaticon-Api-Key</code>
          </span>
        </div>

        <div className="mt-4 divide-y divide-[#e4e4e7] border border-[#e4e4e7]">
          {REST_ENDPOINTS.map((ep) => (
            <div key={ep.path} className="grid gap-1.5 bg-white px-4 py-3 sm:grid-cols-12 sm:items-baseline sm:gap-3">
              <div className="flex items-center gap-2 sm:col-span-4">
                <span
                  className={`inline-block w-11 text-center font-mono text-[10px] font-semibold ${
                    ep.method === 'GET' ? 'bg-emerald-50 text-emerald-800' : 'bg-[#eef2ff] text-[#0044cc]'
                  } px-1.5 py-0.5`}
                >
                  {ep.method}
                </span>
                <code className="font-mono text-xs font-medium text-[#0a0a0a]">{ep.path}</code>
              </div>
              <p className="text-xs leading-relaxed text-[#52525b] sm:col-span-8">{ep.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: @dogmaticon X Bot (Condensed) */}
      <section className="grid gap-8 py-8 md:grid-cols-12">
        <div className="md:col-span-5">
          <div className="font-mono text-[11px] text-[#71717a]">@DOGMATICON · X BOT (APPROVAL-GATED)</div>
          <h2 className="mt-1 font-mono text-lg font-semibold text-[#0a0a0a]">@dogmaticon compile</h2>
          <p className="mt-2 text-xs leading-relaxed text-[#3f3f46]">
            Minimal-cost X proof of concept running on the same Belief IR pipeline. Stays in{' '}
            <code className="bg-[#f4f4f5] px-1 py-0.5 font-mono text-[#0a0a0a]">dry-run</code> until X grants written approval for automated replies. Zero URLs in replies, opt-out support, and hard $5 spend cap.
          </p>
          <div className="mt-4">
            <a
              href="/examine"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                onNavigate('/examine');
              }}
              className="inline-flex items-center gap-1.5 border border-[#0a0a0a] px-3 py-1.5 font-mono text-xs text-[#0a0a0a] hover:bg-[#0a0a0a] hover:text-white"
            >
              Test the compiler in Examine
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="md:col-span-7">
          <div className="flex items-center justify-between border border-b-0 border-[#e4e4e7] bg-[#fafafa] px-3.5 py-2">
            <span className="font-mono text-[11px] font-medium text-[#3f3f46]">
              SAMPLE X REPLY ({sampleXReply.length}/280 CHARS)
            </span>
            <button
              type="button"
              onClick={() => copyText(sampleXReply, setCopiedReply)}
              className="inline-flex items-center gap-1 border border-[#d4d4d8] bg-white px-2 py-0.5 font-mono text-[10px] text-[#0a0a0a] hover:border-[#0a0a0a]"
            >
              {copiedReply ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
              {copiedReply ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="overflow-x-auto border border-[#e4e4e7] bg-white p-3.5 font-mono text-xs leading-relaxed text-[#0a0a0a]">
            {sampleXReply}
          </pre>
        </div>
      </section>
    </div>
  );
}
