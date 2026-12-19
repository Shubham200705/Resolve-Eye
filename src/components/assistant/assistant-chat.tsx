'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUp, Bot, FilePlus2, RotateCcw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { Avatar } from '@/components/ui/misc';
import { cn } from '@/lib/utils';

interface Msg {
  role: 'user' | 'assistant';
  content: string;
}

const STORAGE_KEY = 'resolveeye:assistant';
const STARTERS = [
  'There has been no water in my PG since morning. How do I report it?',
  'Help me write a complaint about stale food at a restaurant.',
  'What evidence should I collect for a hygiene problem?',
  'Management marked my complaint resolved but it’s not fixed. What can I do?',
];

/** Renders **bold** and line breaks safely without HTML injection. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i) => (
        <p key={i} className={cn(line.trim() === '' ? 'h-2' : 'leading-relaxed')}>
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
            part.startsWith('**') && part.endsWith('**') ? <strong key={j}>{part.slice(2, -2)}</strong> : <span key={j}>{part.replace(/^\s*[*-]\s/, '• ')}</span>,
          )}
        </p>
      ))}
    </>
  );
}

function extractDraft(text: string) {
  const idx = text.search(/draft:/i);
  return idx >= 0 ? text.slice(idx).replace(/^draft:\s*/i, '').trim() : null;
}

export function AssistantChat({ userName, enabled }: { userName: string; enabled: boolean }) {
  const router = useRouter();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore conversation from this tab's session
    if (saved) setMessages(JSON.parse(saved) as Msg[]);
  }, []);
  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || busy) return;
    const history: Msg[] = [...messages, { role: 'user', content }];
    setMessages([...history, { role: 'assistant', content: '' }]);
    setInput('');
    setBusy(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.slice(-12) }),
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: 'Something went wrong.' }));
        throw new Error(err.error);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages([...history, { role: 'assistant', content: acc }]);
      }
    } catch (e) {
      setMessages([...history, { role: 'assistant', content: `⚠️ ${e instanceof Error ? e.message : 'Something went wrong.'}` }]);
    } finally {
      setBusy(false);
    }
  };

  const applyDraft = (text: string) => {
    sessionStorage.setItem('resolveeye:draft', extractDraft(text) ?? text);
    router.push('/report');
  };

  return (
    <div className="flex h-[calc(100dvh-13rem)] min-h-[30rem] flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-card">
      <div className="scrollbar-thin flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
        {messages.length === 0 ? (
          <div className="mx-auto flex max-w-xl flex-col items-center py-6 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-navy-800 text-white shadow-lg shadow-brand-600/25">
              <Sparkles className="size-7" />
            </span>
            <h2 className="mt-4 text-xl font-bold">How can I help, {userName}?</h2>
            <p className="mt-1 text-sm text-muted-foreground">I can help you describe a problem clearly, pick the right category and write a complaint draft.</p>
            <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
              {STARTERS.map((s) => (
                <button key={s} type="button" disabled={!enabled} onClick={() => send(s)} className="rounded-xl border border-border p-3 text-left text-sm text-foreground transition hover:border-brand-300 hover:bg-brand-50 disabled:opacity-50">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={cn('flex gap-3', m.role === 'user' && 'flex-row-reverse')}>
              {m.role === 'user' ? (
                <Avatar name={userName} className="size-8" />
              ) : (
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-900 text-white">
                  <Bot className="size-4" />
                </span>
              )}
              <div className={cn('max-w-[85%] space-y-2 rounded-2xl px-4 py-3 text-sm', m.role === 'user' ? 'rounded-tr-sm bg-brand-600 text-white' : 'rounded-tl-sm bg-muted text-foreground')}>
                {m.content ? <Rich text={m.content} /> : <span className="inline-flex gap-1"><span className="size-1.5 animate-bounce rounded-full bg-slate-400" /><span className="size-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:120ms]" /><span className="size-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:240ms]" /></span>}
                {m.role === 'assistant' && m.content && !busy && /draft:/i.test(m.content) && (
                  <Button size="sm" variant="outline" className="mt-1 bg-white" onClick={() => applyDraft(m.content)}>
                    <FilePlus2 /> Use this draft in a new complaint
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>
      <div className="border-t border-border bg-slate-50/60 p-3 sm:p-4">
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            maxLength={2000}
            disabled={!enabled}
            placeholder={enabled ? 'Describe your problem or ask a question…' : 'The AI assistant is unavailable right now.'}
            className="max-h-36 min-h-11 resize-none"
            aria-label="Message"
          />
          {messages.length > 0 && (
            <Button type="button" variant="outline" size="icon" onClick={() => setMessages([])} aria-label="New conversation" disabled={busy}>
              <RotateCcw />
            </Button>
          )}
          <Button type="submit" size="icon" disabled={!input.trim() || busy || !enabled} aria-label="Send">
            <ArrowUp />
          </Button>
        </form>
        <p className="mt-2 text-center text-[0.7rem] text-muted-foreground">AI can make mistakes. Review suggestions before submitting. For emergencies call 112.</p>
      </div>
    </div>
  );
}
