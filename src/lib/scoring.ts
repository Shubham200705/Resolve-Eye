/**
 * ResolveEye Resolution Score
 * ===========================
 * Measures how well a place HANDLES reported problems (not how much people
 * like it). Full explanation for users: docs/RESOLUTION_SCORE.md.
 *
 *   Score = Effectiveness × 0.40 + Speed × 0.30 + Responsiveness × 0.20 + Satisfaction × 0.10
 *
 * Every factor is normalised to 0–100:
 *
 * • Effectiveness (rated complaints): the reporter's effectiveness rating
 *   ((r − 1) / 4 × 100). It is 0 when the reporter says the problem was NOT
 *   solved, and is reduced by 25 % for each time the complaint had to be reopened.
 *
 * • Speed: 60 % measured time-to-resolve against a severity target
 *   (critical 24 h, high 72 h, medium 7 d, low 14 d — 100 within target,
 *   falling linearly to 0 at 4× target), 40 % reporters' speed rating.
 *   Open complaints that are already past their target are included in the
 *   measured part, so ignoring complaints lowers the score.
 *
 * • Responsiveness: 60 % measured time to first management action
 *   (100 within 24 h, 0 at 7 days; unanswered complaints count with their
 *   current waiting time), 40 % reporters' responsiveness rating.
 *
 * • Satisfaction: reporters' overall satisfaction rating.
 *
 * Rules: withdrawn and moderator-removed complaints are excluded (the database
 * never returns them). Community support never changes the score. A public score
 * is only shown once at least SCORE_MIN_RATED complaints have feedback.
 */
import { SCORE_MIN_RATED } from '@/lib/constants';
import type { ScoreFact, Severity } from '@/types';

export const SCORE_WEIGHTS = {
  effectiveness: 0.4,
  speed: 0.3,
  responsiveness: 0.2,
  satisfaction: 0.1,
} as const;

/** Target resolution time per severity, in hours. */
export const RESOLUTION_TARGET_HOURS: Record<Severity, number> = {
  critical: 24,
  high: 72,
  medium: 168,
  low: 336,
};

export const RESPONSE_TARGET_HOURS = 24;
export const RESPONSE_ZERO_HOURS = 168;
const MEASURED_SHARE = 0.6;
const OPEN_STATUSES = new Set(['reported', 'sent', 'responded', 'in_progress', 'reopened']);

export interface ScoreFactors {
  effectiveness: number;
  speed: number;
  responsiveness: number;
  satisfaction: number;
}

export interface ResolutionScore {
  /** 0–100, or null when there is not enough data. */
  score: number | null;
  grade: 'Excellent' | 'Good' | 'Fair' | 'Poor' | null;
  /** Complaints with feedback that the score is based on. */
  ratedCount: number;
  /** All eligible complaints for the place (excludes withdrawn/removed). */
  totalComplaints: number;
  resolvedCount: number;
  openCount: number;
  minRequired: number;
  factors: ScoreFactors | null;
  avgResolutionHours: number | null;
  avgFirstResponseHours: number | null;
}

const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));
const rating100 = (r: number) => clamp(((r - 1) / 4) * 100);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const hours = (from: string, to: Date | string) => (new Date(to).getTime() - new Date(from).getTime()) / 36e5;

/** 100 at or below target, linear to 0 at `zeroAt` hours. */
function timeScore(h: number, target: number, zeroAt: number) {
  if (h <= target) return 100;
  if (h >= zeroAt) return 0;
  return clamp(100 * (1 - (h - target) / (zeroAt - target)));
}

export function resolutionTimeScore(severity: Severity, h: number) {
  const target = RESOLUTION_TARGET_HOURS[severity];
  return timeScore(h, target, target * 4);
}

export function responseTimeScore(h: number) {
  return timeScore(h, RESPONSE_TARGET_HOURS, RESPONSE_ZERO_HOURS);
}

export function gradeFor(score: number): NonNullable<ResolutionScore['grade']> {
  if (score >= 85) return 'Excellent';
  if (score >= 70) return 'Good';
  if (score >= 50) return 'Fair';
  return 'Poor';
}

export function computeResolutionScore(
  facts: ScoreFact[],
  now: Date = new Date(),
  minRequired = SCORE_MIN_RATED,
): ResolutionScore {
  const rated = facts.filter((f) => f.effectiveness_rating != null);
  const open = facts.filter((f) => OPEN_STATUSES.has(f.status));
  const resolved = facts.filter((f) => f.resolved_at);

  const avgResolutionHours = mean(resolved.map((f) => hours(f.created_at, f.resolved_at!)));
  const avgFirstResponseHours = mean(
    facts.filter((f) => f.first_response_at).map((f) => hours(f.created_at, f.first_response_at!)),
  );

  const base = {
    ratedCount: rated.length,
    totalComplaints: facts.length,
    resolvedCount: resolved.length,
    openCount: open.length,
    minRequired,
    avgResolutionHours,
    avgFirstResponseHours,
  };

  if (rated.length < minRequired) {
    return { ...base, score: null, grade: null, factors: null };
  }

  // Effectiveness
  const effectiveness = mean(
    rated.map((f) => {
      if (!f.problem_solved) return 0;
      const penalty = Math.max(0, 1 - 0.25 * f.reopen_count);
      return rating100(f.effectiveness_rating!) * penalty;
    }),
  )!;

  // Speed — measured part covers rated complaints plus overdue open ones.
  const speedMeasured: number[] = rated
    .filter((f) => f.resolved_at)
    .map((f) => resolutionTimeScore(f.severity, hours(f.created_at, f.resolved_at!)));
  for (const f of open) {
    const elapsed = hours(f.created_at, now);
    if (elapsed > RESOLUTION_TARGET_HOURS[f.severity]) {
      speedMeasured.push(resolutionTimeScore(f.severity, elapsed));
    }
  }
  const speedRated = mean(rated.map((f) => rating100(f.speed_rating!)))!;
  const speedObjective = mean(speedMeasured) ?? speedRated;
  const speed = MEASURED_SHARE * speedObjective + (1 - MEASURED_SHARE) * speedRated;

  // Responsiveness — measured part covers rated complaints plus unanswered ones past 24 h.
  const respMeasured: number[] = rated.map((f) =>
    responseTimeScore(hours(f.created_at, f.first_response_at ?? f.resolved_at ?? now)),
  );
  for (const f of open) {
    if (!f.first_response_at) {
      const waiting = hours(f.created_at, now);
      if (waiting > RESPONSE_TARGET_HOURS) respMeasured.push(responseTimeScore(waiting));
    }
  }
  const respRated = mean(rated.map((f) => rating100(f.responsiveness_rating!)))!;
  const responsiveness = MEASURED_SHARE * mean(respMeasured)! + (1 - MEASURED_SHARE) * respRated;

  const satisfaction = mean(rated.map((f) => rating100(f.satisfaction_rating!)))!;

  const factors: ScoreFactors = {
    effectiveness: Math.round(effectiveness),
    speed: Math.round(speed),
    responsiveness: Math.round(responsiveness),
    satisfaction: Math.round(satisfaction),
  };

  const score = Math.round(
    effectiveness * SCORE_WEIGHTS.effectiveness +
      speed * SCORE_WEIGHTS.speed +
      responsiveness * SCORE_WEIGHTS.responsiveness +
      satisfaction * SCORE_WEIGHTS.satisfaction,
  );

  return { ...base, score, grade: gradeFor(score), factors };
}

export function groupFactsByPlace(facts: ScoreFact[]) {
  const map = new Map<string, ScoreFact[]>();
  for (const f of facts) {
    const list = map.get(f.place_id) ?? [];
    list.push(f);
    map.set(f.place_id, list);
  }
  return map;
}
