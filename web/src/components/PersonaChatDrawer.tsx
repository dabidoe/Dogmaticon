import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Loader2, MessageSquare, X } from 'lucide-react';
import { resolvePersonaKernel } from '../../shared/personaKernels.js';
import { loadByokSettings } from '../lib/api';
import { getFirebaseIdToken, type AuthUser } from '../lib/firebase';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

export function PersonaChatDrawer({
  personaId,
  userBrief,
  unresolvedQuestion,
  authUser,
  onSignIn,
  onClose,
}: {
  personaId: string | null;
  userBrief?: string;
  unresolvedQuestion?: string;
  authUser?: AuthUser | null;
  onSignIn?: () => void;
  onClose: () => void;
}) {
  const persona = personaId ? resolvePersonaKernel(personaId) : null;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; needsLogin?: boolean } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!persona) return;
    setMessages([{ role: 'assistant', content: persona.opener }]);
    setDraft('');
    setError(null);
  }, [persona?.id]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  if (!persona) return null;

  const characterPrompts: string[] = Array.isArray(persona.suggestedPrompts) && persona.suggestedPrompts.length > 0
    ? persona.suggestedPrompts
    : [
        'Where do people usually misunderstand your ideas?',
        'What would you make of modern AI?',
        'What did you get wrong in your own life?',
      ];

  const starterChips = unresolvedQuestion
    ? [
        `My open question: "${unresolvedQuestion.slice(0, 120)}${unresolvedQuestion.length > 120 ? '…' : ''}"`,
        ...characterPrompts.slice(0, 2),
      ]
    : characterPrompts.slice(0, 3);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextMessages);
    setDraft('');
    setLoading(true);
    setError(null);

    try {
      const token = await getFirebaseIdToken();
      const byok = loadByokSettings();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };
      if (byok.apiKey.trim()) {
        headers['X-Dogmaticon-Api-Key'] = byok.apiKey.trim();
        if (byok.baseUrl.trim()) headers['X-Dogmaticon-Base-Url'] = byok.baseUrl.trim();
        if (byok.model.trim()) headers['X-Dogmaticon-Model'] = byok.model.trim();
      }
      const res = await fetch('/api/persona/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          personaId: persona.id,
          userBrief: userBrief || '',
          messages: nextMessages.filter((m, idx) => !(idx === 0 && m.role === 'assistant')),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError({
          message: data?.error || 'Could not reach the conversation engine.',
          needsLogin: data?.code === 'LOGIN_REQUIRED',
        });
        setMessages(messages);
        setDraft(trimmed);
        return;
      }
      setMessages([...nextMessages, { role: 'assistant', content: data.reply }]);
    } catch {
      setError({ message: 'Connection error. Please try again.' });
      setMessages(messages);
      setDraft(trimmed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#18181b]/45 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[84vh] sm:h-[600px] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-[#d6d0c4] bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#e5dfd2] bg-[#f7f5f0] px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={persona.image}
              alt={persona.name}
              className="h-11 w-11 shrink-0 rounded-xl object-cover border border-[#d6d0c4]"
            />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <h2 className="truncate font-serif text-lg font-semibold text-[#0a0a0a]">
                  {persona.name}
                </h2>
                <span className="shrink-0 font-mono text-[10px] text-[#71717a]">{persona.era}</span>
              </div>
              <p className="truncate text-xs text-[#52525b]">{persona.role}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close conversation"
            className="rounded-full p-1.5 text-[#71717a] hover:bg-white hover:text-[#0a0a0a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Transcript */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#18181b] text-white'
                    : 'border border-[#e5dfd2] bg-[#f7f5f0] font-serif text-[15px] text-[#18181b]'
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-[#e5dfd2] bg-[#f7f5f0] px-4 py-2.5 text-xs text-[#71717a]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{persona.name} is thinking…</span>
              </div>
            </div>
          )}

          {/* Starter Prompts (only before user sends first message) */}
          {messages.length === 1 && !loading && (
            <div className="pt-2 flex flex-wrap gap-2">
              {starterChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => sendMessage(chip)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#d4d4d8] bg-white px-3 py-1.5 text-left text-xs text-[#27272a] hover:border-[#18181b] hover:bg-[#fafafa]"
                >
                  <MessageSquare className="h-3 w-3 shrink-0 text-[#9a6b32]" />
                  <span className="line-clamp-1">{chip}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Input */}
        <div className="border-t border-[#e4e4e7] bg-white px-4 py-3">
          {error && (
            <div className="mb-2 flex items-center justify-between gap-2 px-1 text-xs text-red-700">
              <span>{error.message}</span>
              {error.needsLogin && onSignIn && !authUser && (
                <button type="button" onClick={onSignIn} className="font-medium text-[#2b5863] underline">
                  Sign in
                </button>
              )}
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={500}
              disabled={loading}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !loading && draft.trim()) sendMessage(draft);
              }}
              placeholder={`Ask ${persona.name} anything…`}
              className="flex-1 rounded-full border border-[#d4d4d8] bg-[#fafafa] px-4 py-2.5 text-sm text-[#18181b] placeholder:text-[#a1a1aa] focus:border-[#18181b] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              disabled={loading || !draft.trim()}
              onClick={() => sendMessage(draft)}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#18181b] text-white hover:bg-[#27272a] disabled:opacity-35"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
