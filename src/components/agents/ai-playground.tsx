'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { Bot, RotateCcw, Send, UserCircle2, ArrowRight } from 'lucide-react';
import { TypingIndicator } from '@/components/inbox/typing-indicator';
import { EmptyState } from '@/components/ui/empty-state';
import { createFadeUpVariants, useReducedMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface Turn {
  role: 'user' | 'assistant';
  content: string;
  /** assistant-only: the agent signalled a human handoff on this turn. */
  handoff?: boolean;
}

export function AiPlayground({ onGoToSetup }: { onGoToSetup?: () => void }) {
  const t = useTranslations('Agents.playground');
  const reducedMotion = useReducedMotion();
  const turnVariants = createFadeUpVariants(reducedMotion, 8);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [turns, sending]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;

    const next: Turn[] = [...turns, { role: 'user', content: text }];
    setTurns(next);
    setInput('');
    setSending(true);
    try {
      const res = await fetch('/api/ai/playground', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Send only role+content — the server ignores anything else.
        body: JSON.stringify({
          messages: next.map((t) => ({ role: t.role, content: t.content })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.code === 'ai_not_configured') {
          toast.error(t('notConfigured'));
        } else {
          toast.error(data.error ?? t('noReply'));
        }
        // Roll the unsent user turn back so the transcript stays clean.
        setTurns(turns);
        setInput(text);
        return;
      }
      setTurns([
        ...next,
        {
          role: 'assistant',
          content:
            typeof data.reply === 'string' && data.reply.trim()
              ? data.reply
              : '',
          handoff: Boolean(data.handoff),
        },
      ]);
    } catch {
      toast.error(t('unreachable'));
      setTurns(turns);
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  return (
    <div className="flex h-[60vh] min-h-[420px] flex-col rounded-xl border border-border bg-card">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium text-foreground">{t('title')}</span>
          <span className="text-xs text-muted-foreground">
            {t('subtitle')}
          </span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setTurns([])}
          disabled={turns.length === 0 || sending}
          className="text-muted-foreground"
        >
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> {t('reset')}
        </Button>
      </div>

      {/* Transcript */}
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
        {turns.length === 0 && (
          <div className="flex h-full items-center justify-center">
            <EmptyState
              illustration={
                <span className="flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <Bot className="size-5" aria-hidden="true" />
                </span>
              }
              title={t('emptyTitle')}
              description={t('emptyDesc')}
              action={
                onGoToSetup ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onGoToSetup}
                  >
                    {t('goToSetup')} <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
                  </Button>
                ) : undefined
              }
              className="border-none bg-transparent py-6 shadow-none"
            />
          </div>
        )}

        {turns.map((turn, i) => (
          <motion.div
            key={i}
            variants={turnVariants}
            initial="hidden"
            animate="visible"
            className={cn(
              'flex gap-2',
              turn.role === 'user' ? 'justify-end' : 'justify-start',
            )}
          >
            {turn.role === 'assistant' && (
              <Bot className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            )}
            <div
              className={cn(
                'max-w-[80%] rounded-[14px] px-3.5 py-2 text-sm shadow-soft-1',
                turn.role === 'user'
                  ? 'rounded-tr-sm border border-primary/15 bg-primary-soft text-foreground'
                  : 'rounded-tl-sm border border-border bg-surface-muted text-foreground',
              )}
            >
              {turn.content && <p className="whitespace-pre-wrap">{turn.content}</p>}
              {turn.role === 'assistant' && turn.handoff && (
                <p
                  className={cn(
                    'flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400',
                    turn.content && 'mt-1.5 border-t border-border/50 pt-1.5',
                  )}
                >
                  <UserCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('handoff')}
                </p>
              )}
            </div>
            {turn.role === 'user' && (
              <UserCircle2 className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            )}
          </motion.div>
        ))}

        {sending && (
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <TypingIndicator active label={t('thinking')} />
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="flex items-end gap-2 border-t border-border p-3">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t('placeholder')}
          rows={1}
          className="min-h-11 sm:min-h-9 flex-1 resize-none rounded-lg border border-input bg-surface px-3.5 py-2 text-sm text-foreground placeholder:text-text-tertiary shadow-soft-1 outline-none transition-[border-color,box-shadow] duration-150 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35"
        />
        <Button
          size="icon"
          onClick={send}
          loading={sending}
          disabled={!input.trim()}
          aria-label={t('title')}
          className="h-11 w-11 sm:h-9 sm:w-9 shrink-0"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
