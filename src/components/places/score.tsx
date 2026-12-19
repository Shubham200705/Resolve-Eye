import { Gauge, Info } from 'lucide-react';
import type { ResolutionScore } from '@/lib/scoring';
import { SCORE_WEIGHTS } from '@/lib/scoring';
import { cn, formatDuration } from '@/lib/utils';

export function scoreTone(score: number | null) {
  if (score == null) return { ring: 'stroke-slate-200', text: 'text-slate-500', bg: 'bg-slate-100', bar: 'bg-slate-300' };
  if (score >= 85) return { ring: 'stroke-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50', bar: 'bg-emerald-500' };
  if (score >= 70) return { ring: 'stroke-brand-500', text: 'text-brand-700', bg: 'bg-brand-50', bar: 'bg-brand-500' };
  if (score >= 50) return { ring: 'stroke-amber-500', text: 'text-amber-700', bg: 'bg-amber-50', bar: 'bg-amber-500' };
  return { ring: 'stroke-red-500', text: 'text-red-700', bg: 'bg-red-50', bar: 'bg-red-500' };
}

/** Compact pill used on cards. */
export function ScorePill({ score, className }: { score: ResolutionScore | undefined; className?: string }) {
  if (!score || score.score == null) {
    return (
      <span className={cn('inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600', className)}>
        <Gauge className="size-3.5" />
        Not enough data
      </span>
    );
  }
  const tone = scoreTone(score.score);
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold', tone.bg, tone.text, className)}>
      <Gauge className="size-3.5" />
      {score.score}/100 · {score.grade}
    </span>
  );
}

export function ScoreRing({ score, size = 120 }: { score: number | null; size?: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const tone = scoreTone(score);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r={r} strokeWidth="10" className="fill-none stroke-slate-100" />
        <circle
          cx="60"
          cy="60"
          r={r}
          strokeWidth="10"
          strokeLinecap="round"
          className={cn('fill-none transition-all duration-700', tone.ring)}
          strokeDasharray={c}
          strokeDashoffset={score == null ? c : c - (score / 100) * c}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn('text-3xl font-extrabold tracking-tight', tone.text)}>{score ?? '—'}</span>
        <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">{score == null ? 'No score' : 'of 100'}</span>
      </div>
    </div>
  );
}

const FACTOR_LABELS: { key: keyof typeof SCORE_WEIGHTS; label: string; help: string }[] = [
  { key: 'effectiveness', label: 'Resolution effectiveness', help: 'Were problems actually solved?' },
  { key: 'speed', label: 'Resolution speed', help: 'Time to fix vs. severity targets' },
  { key: 'responsiveness', label: 'Management responsiveness', help: 'Time to first response' },
  { key: 'satisfaction', label: 'Overall satisfaction', help: 'Reporter satisfaction' },
];

export function ScoreBreakdown({ score }: { score: ResolutionScore }) {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-5">
        <ScoreRing score={score.score} />
        <div className="min-w-0">
          {score.score != null ? (
            <>
              <p className={cn('text-xl font-extrabold', scoreTone(score.score).text)}>{score.grade}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Based on <strong className="text-foreground">{score.ratedCount}</strong> rated complaint{score.ratedCount === 1 ? '' : 's'}
                {' '}out of {score.totalComplaints} total.
              </p>
            </>
          ) : (
            <>
              <p className="text-lg font-bold text-foreground">Not enough data yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                A score appears after {score.minRequired} resolved complaints are rated by reporters ({score.ratedCount}/{score.minRequired} so far).
              </p>
            </>
          )}
        </div>
      </div>

      {score.factors && (
        <div className="space-y-3.5">
          {FACTOR_LABELS.map((f) => {
            const value = score.factors![f.key];
            return (
              <div key={f.key}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold text-foreground">
                    {f.label} <span className="font-normal text-muted-foreground">· {Math.round(SCORE_WEIGHTS[f.key] * 100)}%</span>
                  </span>
                  <span className="font-bold tabular-nums text-foreground">{value}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100" title={f.help}>
                  <div className={cn('h-full rounded-full', scoreTone(value).bar)} style={{ width: `${value}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <dl className="grid grid-cols-3 gap-2 rounded-xl bg-muted p-3 text-center">
        <div>
          <dt className="text-[0.7rem] font-medium uppercase tracking-wide text-muted-foreground">Resolved</dt>
          <dd className="text-base font-bold text-foreground">{score.resolvedCount}</dd>
        </div>
        <div>
          <dt className="text-[0.7rem] font-medium uppercase tracking-wide text-muted-foreground">Avg. fix</dt>
          <dd className="text-base font-bold text-foreground">{formatDuration(score.avgResolutionHours)}</dd>
        </div>
        <div>
          <dt className="text-[0.7rem] font-medium uppercase tracking-wide text-muted-foreground">1st reply</dt>
          <dd className="text-base font-bold text-foreground">{formatDuration(score.avgFirstResponseHours)}</dd>
        </div>
      </dl>
      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <Info className="mt-px size-3.5 shrink-0" />
        Calculated only from real complaint timings and verified reporter feedback. Community support does not affect it.
      </p>
    </div>
  );
}
