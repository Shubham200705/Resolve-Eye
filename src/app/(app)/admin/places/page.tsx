import type { Metadata } from 'next';
import Link from 'next/link';
import { Building2, Pencil, Plus } from 'lucide-react';
import { ManagerSelect, PlaceReviewButtons } from '@/components/admin/admin-actions';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, PageHeader } from '@/components/ui/misc';
import { FilterTabs } from '@/components/ui/pagination';
import { requireRole } from '@/lib/auth';
import { searchTerm } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import { PLACE_LABEL } from '@/lib/constants';
import { cn, firstParam } from '@/lib/utils';
import type { Place } from '@/types';

export const metadata: Metadata = { title: 'Places' };

export default async function AdminPlacesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole(['admin']);
  const sp = await searchParams;
  const status = ['pending', 'approved', 'rejected'].includes(firstParam(sp.status) ?? '') ? firstParam(sp.status)! : 'all';
  const q = firstParam(sp.q);
  const supabase = await createClient();

  let query = supabase.from('places').select('*').order('created_at', { ascending: false }).limit(200);
  if (status !== 'all') query = query.eq('approval_status', status);
  const term = searchTerm(q);
  if (term) query = query.or(`name.ilike.%${term}%,city.ilike.%${term}%`);
  const [{ data }, { data: managers }, { data: all }] = await Promise.all([
    query,
    supabase.from('profiles').select('id, full_name, email').eq('role', 'management').eq('is_suspended', false).order('full_name'),
    supabase.from('places').select('approval_status'),
  ]);
  const places = (data ?? []) as Place[];
  const counts = (all ?? []).reduce<Record<string, number>>((a, r) => ((a[r.approval_status] = (a[r.approval_status] ?? 0) + 1), a), {});

  return (
    <>
      <PageHeader
        title="Places"
        description="Approve listings, assign management accounts and keep information accurate."
        actions={
          <Button asChild>
            <Link href="/admin/places/new"><Plus /> Add place</Link>
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          active={status}
          tabs={[
            { label: 'All', value: 'all', href: '/admin/places', count: all?.length ?? 0 },
            { label: 'Pending', value: 'pending', href: '/admin/places?status=pending', count: counts.pending ?? 0 },
            { label: 'Approved', value: 'approved', href: '/admin/places?status=approved', count: counts.approved ?? 0 },
            { label: 'Rejected', value: 'rejected', href: '/admin/places?status=rejected', count: counts.rejected ?? 0 },
          ]}
        />
        <form action="/admin/places" className="lg:w-72">
          {status !== 'all' && <input type="hidden" name="status" value={status} />}
          <Input name="q" defaultValue={q} placeholder="Search name or city…" className="h-10" aria-label="Search places" />
        </form>
      </div>
      <Card className="overflow-hidden">
        {places.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="border-b border-border bg-muted/60 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Place</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Manager</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {places.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3">
                      <Link href={`/places/${p.id}`} className="font-semibold hover:text-brand-700">{p.name}</Link>
                      <p className="text-xs text-muted-foreground">{PLACE_LABEL[p.category]} · {p.city}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold capitalize', p.approval_status === 'approved' ? 'bg-emerald-50 text-emerald-700' : p.approval_status === 'pending' ? 'bg-amber-50 text-amber-800' : 'bg-red-50 text-red-700')}>
                        {p.approval_status}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <ManagerSelect placeId={p.id} managerId={p.management_id} managers={managers ?? []} />
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <PlaceReviewButtons placeId={p.id} status={p.approval_status} />
                        <Button asChild variant="ghost" size="icon-sm" aria-label="Edit">
                          <Link href={`/admin/places/${p.id}`}><Pencil /></Link>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<Building2 />} title="No places" />
        )}
      </Card>
    </>
  );
}
