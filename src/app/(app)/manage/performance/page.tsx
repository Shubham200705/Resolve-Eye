import type { Metadata } from 'next';
import Link from 'next/link';
import { Building2, ExternalLink, Pencil, Plus, Star } from 'lucide-react';
import { FeedbackSummary } from '@/components/complaints/feedback-panel';
import { CategoryIcon } from '@/components/complaints/badges';
import { ScoreBreakdown } from '@/components/places/score';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/misc';
import { requireRole } from '@/lib/auth';
import { getCategoryMap, getManagedPlaces, getPlaceCategoryBreakdown, getPlaceFeedback, getScores } from '@/lib/data';
import { PLACE_LABEL } from '@/lib/constants';
import { timeAgo } from '@/lib/utils';

export const metadata: Metadata = { title: 'Places & performance' };

export default async function PerformancePage() {
  const { profile } = await requireRole(['management']);
  const places = await getManagedPlaces(profile.id);
  const ids = places.map((p) => p.id);
  const [scores, breakdown, feedback, categories] = await Promise.all([
    getScores(ids),
    getPlaceCategoryBreakdown(ids),
    getPlaceFeedback(ids, 6),
    getCategoryMap(),
  ]);

  // Last 6 months of complaint volume
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (5 - i));
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString('en-IN', { month: 'short' }), count: 0 };
  });
  const catCounts = new Map<string, number>();
  for (const r of breakdown) {
    const d = new Date(r.created_at);
    const m = months.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (m) m.count++;
    catCounts.set(r.category, (catCounts.get(r.category) ?? 0) + 1);
  }
  const maxMonth = Math.max(1, ...months.map((m) => m.count));
  const topCats = [...catCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maxCat = Math.max(1, ...topCats.map(([, n]) => n));

  return (
    <>
      <PageHeader
        title="Places & performance"
        description="Your Resolution Score is calculated from real response times and reporter feedback."
        actions={
          <Button asChild>
            <Link href="/manage/places/new">
              <Plus /> Register a place
            </Link>
          </Button>
        }
      />

      {!places.length ? (
        <Card>
          <EmptyState icon={<Building2 />} title="No places yet" description="Register your place to start receiving complaints." />
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {places.map((p) => (
              <Card key={p.id}>
                <CardHeader
                  title={p.name}
                  description={`${PLACE_LABEL[p.category]} · ${p.city}${p.approval_status !== 'approved' ? ` · approval ${p.approval_status}` : ''}`}
                  action={
                    <div className="flex gap-1">
                      <Button asChild variant="ghost" size="icon-sm" aria-label="View public page">
                        <Link href={`/places/${p.id}`}><ExternalLink /></Link>
                      </Button>
                      <Button asChild variant="ghost" size="icon-sm" aria-label="Edit place">
                        <Link href={`/manage/places/${p.id}`}><Pencil /></Link>
                      </Button>
                    </div>
                  }
                />
                <CardBody>
                  <ScoreBreakdown score={scores[p.id]!} />
                </CardBody>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Complaints per month" description="Last 6 months, all your places" />
              <CardBody>
                <div className="flex h-44 items-end gap-3">
                  {months.map((m) => (
                    <div key={m.key} className="flex flex-1 flex-col items-center gap-2">
                      <span className="text-xs font-bold tabular-nums">{m.count}</span>
                      <div className="w-full rounded-t-lg bg-gradient-to-t from-brand-600 to-brand-400" style={{ height: `${(m.count / maxMonth) * 120 + 4}px` }} />
                      <span className="text-xs text-muted-foreground">{m.label}</span>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Most reported categories" description="Focus here to prevent repeat problems" />
              <CardBody className="space-y-3">
                {topCats.length ? (
                  topCats.map(([slug, n]) => (
                    <div key={slug} className="flex items-center gap-3">
                      <CategoryIcon icon={categories[slug]?.icon} className="size-4 shrink-0 text-brand-600" />
                      <span className="w-40 shrink-0 truncate text-sm font-medium">{categories[slug]?.label ?? slug}</span>
                      <div className="h-2.5 flex-1 rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-brand-500" style={{ width: `${(n / maxCat) * 100}%` }} />
                      </div>
                      <span className="w-6 text-right text-sm font-bold tabular-nums">{n}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No complaints yet.</p>
                )}
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader title="Recent feedback" icon={<Star />} />
            {feedback.length ? (
              <div className="grid gap-px bg-border sm:grid-cols-2">
                {feedback.map((f) => (
                  <div key={f.id} className="space-y-2 bg-white p-5">
                    <Link href={`/manage/complaints/${f.complaint.id}`} className="block text-sm font-bold hover:text-brand-700">
                      {f.complaint.complaint_number} · {f.complaint.title}
                    </Link>
                    <p className="text-xs text-muted-foreground">{timeAgo(f.created_at)}</p>
                    <FeedbackSummary feedback={f} />
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={<Star />} title="No feedback yet" description="Reporters rate the resolution after you mark complaints as resolved." />
            )}
          </Card>
        </div>
      )}
    </>
  );
}
