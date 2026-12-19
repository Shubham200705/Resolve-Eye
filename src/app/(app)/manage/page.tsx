import type { Metadata } from 'next';
import Link from 'next/link';
import { AlarmClock, ArrowRight, Building2, CircleCheck, Inbox, Plus, Timer, Wrench } from 'lucide-react';
import { ComplaintRow } from '@/components/complaints/complaint-card';
import { ScorePill } from '@/components/places/score';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState, PageHeader, StatCard } from '@/components/ui/misc';
import { requireRole } from '@/lib/auth';
import { getCategoryMap, getManagedPlaces, getManagerComplaints, getScores, getStatusCounts } from '@/lib/data';
import { NEEDS_ACTION_STATUSES } from '@/lib/constants';
import { formatDuration } from '@/lib/utils';

export const metadata: Metadata = { title: 'Management overview' };

export default async function ManageOverviewPage() {
  const { profile } = await requireRole(['management']);
  const places = await getManagedPlaces(profile.id);
  const approved = places.filter((p) => p.approval_status === 'approved');
  const ids = approved.map((p) => p.id);

  if (!places.length) {
    return (
      <>
        <PageHeader title={`Welcome, ${profile.full_name.split(' ')[0]}`} description="Your management account is active." />
        <Card>
          <EmptyState
            icon={<Building2 />}
            title="No places linked to your account yet"
            description="Register the restaurant, hostel or PG you manage. Once an administrator approves it, complaints about it will appear here. An admin can also assign an existing listing to you."
            action={
              <Button asChild>
                <Link href="/manage/places/new">
                  <Plus /> Register your place
                </Link>
              </Button>
            }
          />
        </Card>
      </>
    );
  }

  const [counts, needsAction, scores, categories] = await Promise.all([
    getStatusCounts({ placeIds: ids }),
    getManagerComplaints(ids, { status: NEEDS_ACTION_STATUSES, pageSize: 6 }),
    getScores(ids),
    getCategoryMap(),
  ]);
  const n = (s: (keyof typeof counts)[]) => s.reduce((a, k) => a + (counts[k] ?? 0), 0);
  const responseTimes = Object.values(scores).map((s) => s.avgFirstResponseHours).filter((x): x is number => x != null);
  const avgResponse = responseTimes.length ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : null;

  return (
    <>
      <PageHeader
        title="Management overview"
        description={`Complaints for ${approved.length} place${approved.length === 1 ? '' : 's'} you manage.`}
        actions={
          <Button asChild>
            <Link href="/manage/complaints">
              <Inbox /> Open inbox
            </Link>
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Needs your action" value={n(NEEDS_ACTION_STATUSES)} icon={<AlarmClock />} tone="rose" hint="New and reopened" />
        <StatCard label="Being fixed" value={n(['responded', 'in_progress'])} icon={<Wrench />} tone="amber" />
        <StatCard label="Resolved / closed" value={n(['resolved', 'closed'])} icon={<CircleCheck />} tone="emerald" />
        <StatCard label="Avg. first response" value={formatDuration(avgResponse)} icon={<Timer />} tone="violet" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Waiting for your response"
            description="Oldest first is fairest — reply quickly to improve your Resolution Score."
            icon={<AlarmClock />}
            action={
              <Button asChild variant="ghost" size="sm">
                <Link href="/manage/complaints?state=action">
                  All <ArrowRight />
                </Link>
              </Button>
            }
          />
          {needsAction.complaints.length ? (
            <div className="divide-y divide-border">
              {needsAction.complaints.map((c) => (
                <ComplaintRow key={c.id} complaint={c} categories={categories} href={`/manage/complaints/${c.id}`} />
              ))}
            </div>
          ) : (
            <EmptyState icon={<CircleCheck />} title="Nothing waiting" description="Every complaint has a response. Great work!" />
          )}
        </Card>

        <Card className="self-start overflow-hidden">
          <CardHeader
            title="Your places"
            action={
              <Button asChild variant="ghost" size="sm">
                <Link href="/manage/performance">Details</Link>
              </Button>
            }
          />
          <ul className="divide-y divide-border">
            {places.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.approval_status === 'approved' ? p.city : `Approval ${p.approval_status}`}</p>
                </div>
                {p.approval_status === 'approved' ? <ScorePill score={scores[p.id]} /> : <span className="text-xs font-semibold text-amber-700">{p.approval_status}</span>}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
