'use client';

import { useState, useTransition } from 'react';
import { CircleCheck, RotateCcw, Star, ThumbsDown, ThumbsUp } from 'lucide-react';
import { toast } from 'sonner';
import { reopenComplaint, submitFeedback } from '@/actions/complaints';
import { Button } from '@/components/ui/button';
import { Field, Textarea } from '@/components/ui/input';
import { Alert } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import type { Feedback } from '@/types';

const QUESTIONS = [
  { key: 'effectiveness', label: 'How well was the problem fixed?' },
  { key: 'speed', label: 'Was it fixed in reasonable time?' },
  { key: 'responsiveness', label: 'How responsive was management?' },
  { key: 'satisfaction', label: 'Overall, how satisfied are you?' },
] as const;
type Key = (typeof QUESTIONS)[number]['key'];

function Stars({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex gap-1" role="radiogroup" aria-label={label} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(n)}
          className="rounded p-0.5 transition hover:scale-110"
        >
          <Star className={cn('size-7', (hover || value) >= n ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} />
        </button>
      ))}
    </div>
  );
}

export function FeedbackPanel({ complaintId, canReopen, reopenBlockedReason }: { complaintId: string; canReopen: boolean; reopenBlockedReason?: string }) {
  const [solved, setSolved] = useState<boolean | null>(null);
  const [ratings, setRatings] = useState<Record<Key, number>>({ effectiveness: 0, speed: 0, responsiveness: 0, satisfaction: 0 });
  const [comments, setComments] = useState('');
  const [reason, setReason] = useState('');
  const [mode, setMode] = useState<'rate' | 'reopen'>('rate');
  const [pending, start] = useTransition();

  const complete = Object.values(ratings).every((v) => v > 0);

  const send = () =>
    start(async () => {
      const r = await submitFeedback({ complaintId, problemSolved: solved, ...ratings, comments: comments || undefined });
      if (r.ok) toast.success(r.message);
      else toast.error(r.error);
    });

  const reopen = () =>
    start(async () => {
      const r = await reopenComplaint(complaintId, reason);
      if (r.ok) toast.success(r.message);
      else toast.error(r.error);
    });

  return (
    <div id="feedback" className="scroll-mt-24 space-y-5">
      <div>
        <p className="font-bold text-foreground">Was the problem actually solved?</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setSolved(true);
              setMode('rate');
            }}
            className={cn('flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition', solved === true ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600' : 'border-border hover:bg-muted')}
          >
            <ThumbsUp className="size-4" /> Yes, it’s fixed
          </button>
          <button
            type="button"
            onClick={() => {
              setSolved(false);
              setMode(canReopen ? 'reopen' : 'rate');
            }}
            className={cn('flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition', solved === false ? 'border-rose-600 bg-rose-50 text-rose-800 ring-1 ring-rose-600' : 'border-border hover:bg-muted')}
          >
            <ThumbsDown className="size-4" /> No, not really
          </button>
        </div>
      </div>

      {solved === false && mode === 'reopen' && (
        <div className="space-y-3 animate-fade-up">
          <Field label="What is still wrong?" htmlFor="reopen-reason" hint="Management will be notified and the complaint goes back to them.">
            <Textarea id="reopen-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={1000} placeholder="e.g. The leak stopped for a day but started again this morning." />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={reopen} loading={pending} disabled={reason.trim().length < 10}>
              {!pending && <RotateCcw />} Reopen complaint
            </Button>
            <Button variant="ghost" onClick={() => setMode('rate')}>
              Rate and close instead
            </Button>
          </div>
        </div>
      )}

      {solved === false && !canReopen && reopenBlockedReason && <Alert tone="warning">{reopenBlockedReason} You can still rate the outcome below.</Alert>}

      {solved !== null && mode === 'rate' && (
        <div className="space-y-4 animate-fade-up">
          {QUESTIONS.map((q) => (
            <div key={q.key} className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-medium">{q.label}</p>
              <Stars label={q.label} value={ratings[q.key]} onChange={(v) => setRatings((r) => ({ ...r, [q.key]: v }))} />
            </div>
          ))}
          <Field label="Anything else?" htmlFor="fb-comments" optional>
            <Textarea id="fb-comments" value={comments} onChange={(e) => setComments(e.target.value)} rows={3} maxLength={1000} />
          </Field>
          <Button variant="success" onClick={send} loading={pending} disabled={!complete} className="w-full sm:w-auto">
            {!pending && <CircleCheck />} Submit feedback & close
          </Button>
          <p className="text-xs text-muted-foreground">Your rating can be given once and counts toward this place’s Resolution Score.</p>
        </div>
      )}
    </div>
  );
}

export function FeedbackSummary({ feedback }: { feedback: Feedback }) {
  const rows = [
    ['Effectiveness', feedback.effectiveness_rating],
    ['Speed', feedback.speed_rating],
    ['Responsiveness', feedback.responsiveness_rating],
    ['Satisfaction', feedback.satisfaction_rating],
  ] as const;
  return (
    <div className="space-y-3">
      <p className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold', feedback.problem_solved ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700')}>
        {feedback.problem_solved ? <ThumbsUp className="size-3.5" /> : <ThumbsDown className="size-3.5" />}
        {feedback.problem_solved ? 'Reporter confirmed it was solved' : 'Reporter says it was not fully solved'}
      </p>
      <dl className="grid grid-cols-2 gap-2">
        {rows.map(([label, v]) => (
          <div key={label} className="rounded-lg bg-muted px-3 py-2">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="flex items-center gap-1 text-sm font-bold">
              {v}/5 <Star className="size-3.5 fill-amber-400 text-amber-400" />
            </dd>
          </div>
        ))}
      </dl>
      {feedback.comments && <p className="rounded-lg border border-border p-3 text-sm italic text-muted-foreground">“{feedback.comments}”</p>}
    </div>
  );
}
