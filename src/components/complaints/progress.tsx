import { Check, RotateCcw } from 'lucide-react';
import { PROGRESS_STEPS, STATUS_META } from '@/lib/constants';
import { cn, formatDateTime, timeAgo } from '@/lib/utils';
import type { ComplaintStatus, ComplaintUpdate } from '@/types';

/** Horizontal 5-stage progress tracker. */
export function StatusStepper({ status }: { status: ComplaintStatus }) {
  if (status === 'withdrawn' || status === 'rejected') {
    return (
      <div className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
        <strong className="text-foreground">{STATUS_META[status].label}.</strong> {STATUS_META[status].description}
      </div>
    );
  }
  const current = PROGRESS_STEPS.findIndex((s) => s.statuses.includes(status));
  const done = status === 'closed';

  return (
    <ol className="grid grid-cols-5 gap-1" aria-label="Complaint progress">
      {PROGRESS_STEPS.map((step, i) => {
        const complete = i < current || done || (i === current && status === 'resolved');
        const active = i === current && !complete;
        return (
          <li key={step.key} className="flex flex-col items-center text-center">
            <div className="relative flex w-full items-center">
              <div className={cn('h-1 flex-1 rounded-full', i === 0 ? 'opacity-0' : i <= current ? 'bg-brand-500' : 'bg-slate-200')} />
              <span
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition',
                  complete && 'border-emerald-500 bg-emerald-500 text-white',
                  active && 'border-brand-600 bg-brand-600 text-white ring-4 ring-brand-100',
                  !complete && !active && 'border-slate-200 bg-white text-slate-400',
                )}
                aria-current={active ? 'step' : undefined}
              >
                {complete ? <Check className="size-4" strokeWidth={3} /> : status === 'reopened' && active ? <RotateCcw className="size-3.5" /> : i + 1}
              </span>
              <div
                className={cn(
                  'h-1 flex-1 rounded-full',
                  i === PROGRESS_STEPS.length - 1 ? 'opacity-0' : i < current || done ? 'bg-brand-500' : 'bg-slate-200',
                )}
              />
            </div>
            <span className={cn('mt-2 text-[0.7rem] font-semibold leading-tight sm:text-xs', active || complete ? 'text-foreground' : 'text-muted-foreground')}>
              {status === 'reopened' && active ? 'Reopened' : step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export interface TimelineItem {
  id: string;
  kind: 'status' | 'response';
  status?: ComplaintStatus;
  title: string;
  body?: string | null;
  at: string;
  actor?: string;
}

export function buildTimeline(updates: ComplaintUpdate[], responses: { id: string; response: string; created_at: string }[], placeName: string) {
  const items: TimelineItem[] = [
    ...updates.map((u) => ({
      id: u.id,
      kind: 'status' as const,
      status: u.new_status,
      title: STATUS_META[u.new_status].label,
      body: u.message,
      at: u.created_at,
    })),
    ...responses.map((r) => ({
      id: r.id,
      kind: 'response' as const,
      title: `Response from ${placeName}`,
      body: r.response,
      at: r.created_at,
    })),
  ];
  return items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="relative space-y-6 before:absolute before:bottom-2 before:left-[0.9rem] before:top-2 before:w-px before:bg-border">
      {items.map((item, idx) => {
        const meta = item.status ? STATUS_META[item.status] : null;
        return (
          <li key={item.id} className="relative flex gap-4 animate-fade-up" style={{ animationDelay: `${Math.min(idx, 6) * 40}ms` }}>
            <span
              className={cn(
                'relative z-10 mt-0.5 flex size-7.5 shrink-0 items-center justify-center rounded-full ring-4 ring-white',
                item.kind === 'response' ? 'bg-violet-100' : 'bg-slate-100',
              )}
            >
              <span className={cn('size-2.5 rounded-full', item.kind === 'response' ? 'bg-violet-500' : meta?.dot)} />
            </span>
            <div className="min-w-0 flex-1 pb-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="text-sm font-bold text-foreground">{item.title}</p>
                <time className="text-xs text-muted-foreground" dateTime={item.at} title={formatDateTime(item.at)}>
                  {formatDateTime(item.at)} · {timeAgo(item.at)}
                </time>
              </div>
              {item.body && (
                <p
                  className={cn(
                    'mt-1.5 whitespace-pre-line text-sm leading-relaxed',
                    item.kind === 'response'
                      ? 'rounded-xl rounded-tl-sm border border-violet-100 bg-violet-50/60 px-3.5 py-2.5 text-foreground'
                      : 'text-muted-foreground',
                  )}
                >
                  {item.body}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
