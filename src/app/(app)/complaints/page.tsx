import type { Metadata } from 'next';
import Link from 'next/link';
import { Inbox, Plus, Search } from 'lucide-react';
import { ComplaintRow } from '@/components/complaints/complaint-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, PageHeader } from '@/components/ui/misc';
import { FilterTabs, Pagination } from '@/components/ui/pagination';
import { requireSession } from '@/lib/auth';
import { getCategoryMap, getMyComplaints, getStatusCounts } from '@/lib/data';
import { ACTIVE_STATUSES, DONE_STATUSES, PENDING_STATUSES } from '@/lib/constants';
import { firstParam } from '@/lib/utils';
import type { ComplaintStatus } from '@/types';

export const metadata: Metadata = { title: 'My complaints' };

const GROUPS: Record<string, { label: string; statuses?: ComplaintStatus[] }> = {
  all: { label: 'All' },
  pending: { label: 'Awaiting response', statuses: PENDING_STATUSES },
  active: { label: 'In progress', statuses: ACTIVE_STATUSES },
  resolved: { label: 'Resolved', statuses: DONE_STATUSES },
  other: { label: 'Withdrawn / removed', statuses: ['withdrawn', 'rejected'] },
};

export default async function MyComplaintsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { profile } = await requireSession('/complaints');
  const sp = await searchParams;
  const tab = GROUPS[firstParam(sp.tab) ?? ''] ? firstParam(sp.tab)! : 'all';
  const q = firstParam(sp.q);
  const page = Number(firstParam(sp.page)) || 1;

  const [{ complaints, total, pageCount }, counts, categories] = await Promise.all([
    getMyComplaints(profile.id, { status: GROUPS[tab]!.statuses, q, page }),
    getStatusCounts({ userId: profile.id }),
    getCategoryMap(),
  ]);
  const countFor = (statuses?: ComplaintStatus[]) =>
    statuses ? statuses.reduce((a, s) => a + (counts[s] ?? 0), 0) : Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <>
      <PageHeader
        title="My complaints"
        description="Track every problem you reported, from submission to resolution."
        actions={
          <Button asChild>
            <Link href="/report">
              <Plus /> New complaint
            </Link>
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          active={tab}
          tabs={Object.entries(GROUPS).map(([key, g]) => ({
            label: g.label,
            value: key,
            count: countFor(g.statuses),
            href: `/complaints?tab=${key}${q ? `&q=${encodeURIComponent(q)}` : ''}`,
          }))}
        />
        <form className="relative lg:w-72" action="/complaints">
          <input type="hidden" name="tab" value={tab} />
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder="Search title or ID…" className="h-10 pl-10" aria-label="Search complaints" />
        </form>
      </div>
      <Card className="overflow-hidden">
        {complaints.length ? (
          <div className="divide-y divide-border">
            {complaints.map((c) => (
              <ComplaintRow key={c.id} complaint={c} categories={categories} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Inbox />}
            title={q ? 'No matching complaints' : 'Nothing here yet'}
            description={q ? 'Try a different search term.' : 'Complaints you submit will appear here with their live status.'}
            action={!q && <Button asChild><Link href="/report">Report a problem</Link></Button>}
          />
        )}
      </Card>
      <p className="mt-3 text-xs text-muted-foreground">{total} complaint{total === 1 ? '' : 's'}</p>
      <Pagination page={page} pageCount={pageCount} basePath="/complaints" params={{ tab, q }} />
    </>
  );
}
