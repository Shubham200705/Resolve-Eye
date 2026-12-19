import type { Metadata } from 'next';
import Link from 'next/link';
import { Clock, MapPin, Megaphone, Search } from 'lucide-react';
import { CategoryIcon, SeverityBadge, StatusBadge } from '@/components/complaints/badges';
import { SupportButton } from '@/components/complaints/support-button';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/pagination';
import { getCategories, getPublicComplaints } from '@/lib/data';
import { getSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { DONE_STATUSES, OPEN_STATUSES, PLACE_CATEGORIES, PLACE_LABEL } from '@/lib/constants';
import { firstParam, timeAgo } from '@/lib/utils';
import type { PlaceCategory } from '@/types';

export const metadata: Metadata = { title: 'Community reports' };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function CommunityPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = firstParam(sp.q);
  const category = firstParam(sp.category) || undefined;
  const rawType = firstParam(sp.type);
  const type = PLACE_CATEGORIES.some((c) => c.value === rawType) ? (rawType as PlaceCategory) : undefined;
  const state = firstParam(sp.state) === 'resolved' ? 'resolved' : firstParam(sp.state) === 'open' ? 'open' : undefined;
  const page = Number(firstParam(sp.page)) || 1;

  const [session, categories] = await Promise.all([getSession(), getCategories()]);
  const catMap = Object.fromEntries(categories.map((c) => [c.slug, c]));
  const { complaints, total, pageCount } = await getPublicComplaints({
    q,
    category,
    placeCategory: type,
    status: state === 'open' ? OPEN_STATUSES : state === 'resolved' ? DONE_STATUSES : undefined,
    page,
  });

  let supportedIds = new Set<string>();
  if (session && complaints.length) {
    const supabase = await createClient();
    const { data } = await supabase
      .from('complaint_support')
      .select('complaint_id')
      .eq('user_id', session.userId)
      .in('complaint_id', complaints.map((c) => c.id));
    supportedIds = new Set((data ?? []).map((r) => r.complaint_id as string));
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-600">Community</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-navy-900">Public complaints</h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            Facing the same problem? Press <strong className="text-foreground">Me too</strong> so management knows how many people are affected.
          </p>
        </div>
        <Button asChild>
          <Link href="/report">Report a new problem</Link>
        </Button>
      </div>

      <form action="/community" className="mt-7 grid gap-3 rounded-2xl border border-border bg-white p-3 shadow-card md:grid-cols-[1fr_180px_160px_150px_auto]">
        <label className="relative">
          <span className="sr-only">Search</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder="Search complaints…" className="pl-10" />
        </label>
        <Select name="category" defaultValue={category ?? ''} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.label}
            </option>
          ))}
        </Select>
        <Select name="type" defaultValue={type ?? ''} aria-label="Place type">
          <option value="">All places</option>
          {PLACE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.plural}
            </option>
          ))}
        </Select>
        <Select name="state" defaultValue={state ?? ''} aria-label="Status">
          <option value="">Any status</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
        </Select>
        <Button type="submit" variant="dark" className="h-11">
          Filter
        </Button>
      </form>

      <p className="mb-4 mt-6 text-sm text-muted-foreground">{total} complaints</p>

      {complaints.length ? (
        <ul className="space-y-3">
          {complaints.map((c) => {
            const cat = catMap[c.category];
            return (
              <li key={c.id} className="rounded-2xl border border-border bg-white p-5 shadow-card transition hover:shadow-elevated">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 sm:flex">
                    <CategoryIcon icon={cat?.icon} className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={c.status} />
                      <SeverityBadge severity={c.severity} />
                      <span className="text-xs font-medium text-muted-foreground">{cat?.label}</span>
                    </div>
                    <Link href={`/complaints/${c.id}`} className="mt-2 block text-lg font-bold text-foreground hover:text-brand-700">
                      {c.title}
                    </Link>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{c.description}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      {c.place && (
                        <Link href={`/places/${c.place.id}`} className="inline-flex items-center gap-1 font-semibold hover:text-brand-700">
                          <MapPin className="size-3.5" /> {c.place.name} · {PLACE_LABEL[c.place.category]}
                        </Link>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" /> {timeAgo(c.created_at)}
                      </span>
                    </div>
                  </div>
                  <SupportButton
                    complaintId={c.id}
                    count={c.support_count}
                    supported={supportedIds.has(c.id)}
                    signedIn={Boolean(session)}
                    canSupport={session?.userId !== c.user_id && c.status !== 'closed'}
                    size="sm"
                  />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState icon={<Megaphone />} title="No complaints match" description="Try changing the filters, or be the first to report a problem." />
      )}
      <Pagination page={page} pageCount={pageCount} basePath="/community" params={{ q, category, type, state }} />
    </div>
  );
}
