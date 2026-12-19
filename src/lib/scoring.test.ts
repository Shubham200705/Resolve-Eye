import { describe, expect, it } from 'vitest';
import { computeResolutionScore, resolutionTimeScore, responseTimeScore, gradeFor } from './scoring';
import type { ScoreFact } from '@/types';

const NOW = new Date('2026-12-18T12:00:00Z');
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 36e5).toISOString();

function rated(overrides: Partial<ScoreFact> = {}): ScoreFact {
  return {
    place_id: 'p1',
    severity: 'medium',
    status: 'closed',
    created_at: hoursAgo(100),
    first_response_at: hoursAgo(98), // 2 h to respond
    resolved_at: hoursAgo(76), // 24 h to resolve
    reopen_count: 0,
    problem_solved: true,
    effectiveness_rating: 5,
    speed_rating: 5,
    responsiveness_rating: 5,
    satisfaction_rating: 5,
    ...overrides,
  };
}

describe('time scores', () => {
  it('gives full marks within target and zero at 4x target', () => {
    expect(resolutionTimeScore('critical', 10)).toBe(100);
    expect(resolutionTimeScore('critical', 96)).toBe(0);
    expect(resolutionTimeScore('critical', 60)).toBe(50);
  });
  it('response time falls from 24h to 7 days', () => {
    expect(responseTimeScore(5)).toBe(100);
    expect(responseTimeScore(168)).toBe(0);
    expect(responseTimeScore(96)).toBe(50);
  });
});

describe('computeResolutionScore', () => {
  it('returns "not enough data" below the minimum', () => {
    const r = computeResolutionScore([rated(), rated()], NOW);
    expect(r.score).toBeNull();
    expect(r.grade).toBeNull();
    expect(r.ratedCount).toBe(2);
    expect(r.minRequired).toBe(5);
  });

  it('scores a perfect place at 100', () => {
    const r = computeResolutionScore(Array.from({ length: 5 }, () => rated()), NOW);
    expect(r.score).toBe(100);
    expect(r.grade).toBe('Excellent');
    expect(r.factors).toEqual({ effectiveness: 100, speed: 100, responsiveness: 100, satisfaction: 100 });
  });

  it('applies the 40/30/20/10 weights', () => {
    // All ratings 1 (→0), but measured times are perfect: speed = 60, responsiveness = 60.
    const facts = Array.from({ length: 5 }, () =>
      rated({ effectiveness_rating: 1, speed_rating: 1, responsiveness_rating: 1, satisfaction_rating: 1 }),
    );
    const r = computeResolutionScore(facts, NOW);
    expect(r.factors).toEqual({ effectiveness: 0, speed: 60, responsiveness: 60, satisfaction: 0 });
    expect(r.score).toBe(Math.round(60 * 0.3 + 60 * 0.2));
  });

  it('zeroes effectiveness when the reporter says it was not solved', () => {
    const facts = [...Array.from({ length: 4 }, () => rated()), rated({ problem_solved: false })];
    expect(computeResolutionScore(facts, NOW).factors!.effectiveness).toBe(80);
  });

  it('penalises reopened complaints', () => {
    const facts = [...Array.from({ length: 4 }, () => rated()), rated({ reopen_count: 2 })];
    expect(computeResolutionScore(facts, NOW).factors!.effectiveness).toBe(90);
  });

  it('counts overdue open complaints against speed and responsiveness', () => {
    const good = Array.from({ length: 5 }, () => rated());
    const ignored: ScoreFact = {
      ...rated(),
      status: 'sent',
      severity: 'critical',
      created_at: hoursAgo(200),
      first_response_at: null,
      resolved_at: null,
      problem_solved: null,
      effectiveness_rating: null,
      speed_rating: null,
      responsiveness_rating: null,
      satisfaction_rating: null,
    };
    const before = computeResolutionScore(good, NOW).score!;
    const after = computeResolutionScore([...good, ignored], NOW);
    expect(after.score!).toBeLessThan(before);
    expect(after.ratedCount).toBe(5);
    expect(after.openCount).toBe(1);
  });

  it('reports averages even without a score', () => {
    const r = computeResolutionScore([rated()], NOW);
    expect(r.avgResolutionHours).toBeCloseTo(24);
    expect(r.avgFirstResponseHours).toBeCloseTo(2);
  });

  it('grades bands', () => {
    expect(gradeFor(90)).toBe('Excellent');
    expect(gradeFor(70)).toBe('Good');
    expect(gradeFor(55)).toBe('Fair');
    expect(gradeFor(10)).toBe('Poor');
  });
});
