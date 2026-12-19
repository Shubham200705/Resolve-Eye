import type { Metadata } from 'next';
import { Inbox, SlidersHorizontal } from 'lucide-react';
import { ComplaintRow } from '@/components/complaints/complaint-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { EmptyState, PageHeader } from '@/components/ui/misc';
import { FilterTabs, Pagination } from '@/components/ui/pagination';
import { requireRole } from '@/lib/auth';
import { getCategories, getManagedPlaces, getManagerComplaints, getStatusCounts } from '@/lib/data';
import { NEEDS_ACTION_STATUSES, SEVERITIES } from '@/lib/constants';
import { firstParam } from '@/lib/utils';
import type { ComplaintStatus, Severity } from '@/types';

export const metadata: Metadata = { title: 'Complaints inbox' };

const STATES: Record<string, { label: string; statuses?: ComplaintStatus[] }> = {
  action: { label: 'Needs action', statuses: NEEDS_ACTION_STATUSES },
  progress: { label: 'In progress', statuses: ['responded', 'in_progress'] },
  resolved: { label: 'Awaiting confirmation', statuses: ['resolved'] },
  closed: { label: 'Closed', statuses: ['closed', 'withdrawn', 'rejected'] },
  all: { label: 'All' },
};

export default async function ManageComplaintsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { profile } = await requireRole(['management']);
  const sp = await searchParams;
  const state = STATES[firstParam(sp.state) ?? ''] ? firstParam(sp.state)! : 'action';
  const f = {
    q: firstParam(sp.q),
    category: firstParam(sp.category) || undefined,
    severity: (SEVERITIES.some((s) => s.value === firstParam(sp.severity)) ? firstParam(sp.severity) : undefined) as Severity | undefined,
    placeId: firstParam(sp.place) || undefined,
    from: firstParam(sp.from) || undefined,
    to: firstParam(sp.to) || undefined,
  };
  const page = Number(firstParam(sp.page)) || 1;

  const places = (await getManagedPlaces(profile.id)).filter((p) => p.approval_status === 'approved');
  const ids = places.map((p) => p.id);
  const [{ complaints, total, pageCount }, counts, categories] = await Promise.all([
    getManagerComplaints(ids, { ...f, status: STATES[state]!.statuses, page }),
    getStatusCounts({ placeIds: ids }),
    getCategories(true),
  ]);
  const catMap = Object.fromEntries(categories.map((c) => [c.slug, c]));
  const count = (s?: ComplaintStatus[]) => (s ? s.reduce((a, k) => a + (counts[k] ?? 0), 0) : Object.values(counts).reduce((a, b) => a + (b ?? 0), 0));
  const params = { ...f, place: f.placeId, state };
  const qs = (st: string) => {
    const p = new URLSearchParams();
    Object.entries({ ...params, state: st, placeId: undefined }).forEach(([k, v]) => v && p.set(k, v));
    return `/manage/complaints?${p}`;
  };

  return (
    <>
      <PageHeader title="Complaints inbox" description="Respond, update progress and resolve complaints for your places." />
      <FilterTabs active={state} tabs={Object.entries(STATES).map(([k, s]) => ({ label: s.label, value: k, count: count(s.statuses), href: qs(k) }))} />

      <form action="/manage/complaints" className="mt-4 grid gap-3 rounded-2xl border border-border bg-white p-3 shadow-card sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_0.9fr_0.9fr_0.9fr_auto]">
        <input type="hidden" name="state" value={state} />
        <Input name="q" defaultValue={f.q} placeholder="Search title or ID…" className="h-10" aria-label="Search" />
        <Select name="place" defaultValue={f.placeId ?? ''} className="h-10" aria-label="Place">
          <option value="">All places</option>
          {places.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </Select>
        <Select name="category" defaultValue={f.category ?? ''} className="h-10" aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>{c.label}</option>
          ))}
        </Select>
        <Select name="severity" defaultValue={f.severity ?? ''} className="h-10" aria-label="Severity">
          <option value="">Any severity</option>
          {SEVERITIES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </Select>
        <Input type="date" name="from" defaultValue={f.from} className="h-10" aria-label="From date" />
        <Input type="date" name="to" defaultValue={f.to} className="h-10" aria-label="To date" />
        <Button type="submit" variant="dark" className="h-10">
          <SlidersHorizontal /> Apply
        </Button>
      </form>

      <Card className="mt-4 overflow-hidden">
        {complaints.length ? (
          <div className="divide-y divide-border">
            {complaints.map((c) => (
              <ComplaintRow key={c.id} complaint={c} categories={catMap} href={`/manage/complaints/${c.id}`} showPlace={places.length > 1} />
            ))}
          </div>
        ) : (
          <EmptyState icon={<Inbox />} title="No complaints here" description="Try another tab or clear the filters." />
        )}
      </Card>
      <p className="mt-3 text-xs text-muted-foreground">{total} complaint{total === 1 ? '' : 's'}</p>
      <Pagination page={page} pageCount={pageCount} basePath="/manage/complaints" params={{ ...params, placeId: undefined }} />
    </>
  );
}
