import type { Metadata } from 'next';
import { Building2, MapPin, Search } from 'lucide-react';
import { PlaceCard } from '@/components/places/place-card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/misc';
import { FilterTabs, Pagination } from '@/components/ui/pagination';
import { getCities, getPlaces } from '@/lib/data';
import { PLACE_CATEGORIES } from '@/lib/constants';
import { firstParam } from '@/lib/utils';
import type { PlaceCategory } from '@/types';

export const metadata: Metadata = { title: 'Explore places' };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function ExplorePlacesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = firstParam(sp.q);
  const city = firstParam(sp.city);
  const rawCategory = firstParam(sp.category);
  const category = PLACE_CATEGORIES.some((c) => c.value === rawCategory) ? (rawCategory as PlaceCategory) : undefined;
  const page = Number(firstParam(sp.page)) || 1;

  const [{ places, scores, total, pageCount }, cities] = await Promise.all([getPlaces({ q, category, city, page }), getCities()]);

  const tabHref = (value?: string) => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (city) p.set('city', city);
    if (value) p.set('category', value);
    const s = p.toString();
    return s ? `/places?${s}` : '/places';
  };

  return (
    <div>
      <section className="border-b border-border bg-gradient-to-b from-brand-50/70 to-white">
        <div className="mx-auto max-w-7xl px-4 pb-8 pt-12 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">Explore places</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Find a restaurant, hostel or PG, see how well it resolves problems, and report an issue.
          </p>
          <form className="mt-7 grid gap-3 rounded-2xl border border-border bg-white p-3 shadow-card sm:grid-cols-[1fr_220px_auto]" action="/places">
            {category && <input type="hidden" name="category" value={category} />}
            <label className="relative">
              <span className="sr-only">Search by name or address</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input name="q" defaultValue={q} placeholder="Search by name or address…" className="pl-10" />
            </label>
            <label className="relative">
              <span className="sr-only">City</span>
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
              <Select name="city" defaultValue={city ?? ''} className="pl-10">
                <option value="">All cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </label>
            <Button type="submit" className="h-11 px-6">
              Search
            </Button>
          </form>
          <div className="mt-5">
            <FilterTabs
              active={category ?? 'all'}
              tabs={[{ label: 'All places', value: 'all', href: tabHref() }, ...PLACE_CATEGORIES.map((c) => ({ label: c.plural, value: c.value, href: tabHref(c.value) }))]}
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <p className="mb-5 text-sm text-muted-foreground">
          {total} {total === 1 ? 'place' : 'places'} found
        </p>
        {places.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {places.map((p) => (
              <PlaceCard key={p.id} place={p} score={scores[p.id]} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Building2 />}
            title="No places found"
            description={q || city || category ? 'Try a different search or clear the filters.' : 'Places appear here once an administrator approves them.'}
          />
        )}
        <Pagination page={page} pageCount={pageCount} basePath="/places" params={{ q, city, category }} />
      </section>
    </div>
  );
}
