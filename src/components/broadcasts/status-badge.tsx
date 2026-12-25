'use client';

import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MessageCircle,
  Send,
  Slash,
} from 'lucide-react';
import type { StatusDisplay } from '@/lib/broadcast-status';
import { useReducedMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';

function StatusGlyph({
  icon,
  pulse,
  reducedMotion,
}: {
  icon: StatusDisplay['icon'];
  pulse?: boolean;
  reducedMotion: boolean;
}) {
  switch (icon) {
    case 'draft':
      return <FileText className="size-3 shrink-0" aria-hidden="true" />;
    case 'scheduled':
    case 'pending':
      return <Clock className="size-3 shrink-0" aria-hidden="true" />;
    case 'sending':
    case 'running':
      return (
        <Loader2
          className={cn(
            'size-3 shrink-0',
            pulse && !reducedMotion && 'animate-spin',
          )}
          aria-hidden="true"
        />
      );
    case 'sent':
      return <Send className="size-3 shrink-0" aria-hidden="true" />;
    case 'delivered':
      return <Check className="size-3 shrink-0" aria-hidden="true" />;
    case 'read':
      return <CheckCheck className="size-3 shrink-0" aria-hidden="true" />;
    case 'replied':
      return <MessageCircle className="size-3 shrink-0" aria-hidden="true" />;
    case 'completed':
      return <CheckCircle2 className="size-3 shrink-0" aria-hidden="true" />;
    case 'waiting':
      return <AlertTriangle className="size-3 shrink-0" aria-hidden="true" />;
    case 'failed':
      return <AlertCircle className="size-3 shrink-0" aria-hidden="true" />;
    case 'cancelled':
    case 'skipped':
    default:
      return <Slash className="size-3 shrink-0" aria-hidden="true" />;
  }
}

export function StatusPill({
  status,
  label,
  className,
}: {
  status: StatusDisplay;
  label: string;
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium',
        status.classes,
        className,
      )}
    >
      <StatusGlyph
        icon={status.icon}
        pulse={status.pulse}
        reducedMotion={reducedMotion}
      />
      <span>{label}</span>
    </span>
  );
}
