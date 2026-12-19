import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Pagination({
  page,
  pageCount,
  basePath,
  params,
}: {
  page: number;
  pageCount: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  if (pageCount <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v && k !== 'page' && sp.set(k, v));
    if (p > 1) sp.set('page', String(p));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const linkCls = 'inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-white px-3 text-sm font-semibold transition hover:bg-muted';
  return (
    <nav className="mt-8 flex items-center justify-between gap-3" aria-label="Pagination">
      {page > 1 ? (
        <Link className={linkCls} href={href(page - 1)}>
          <ChevronLeft className="size-4" /> Previous
        </Link>
      ) : (
        <span className={cn(linkCls, 'pointer-events-none opacity-40')}>
          <ChevronLeft className="size-4" /> Previous
        </span>
      )}
      <span className="text-sm text-muted-foreground">
        Page <strong className="text-foreground">{page}</strong> of {pageCount}
      </span>
      {page < pageCount ? (
        <Link className={linkCls} href={href(page + 1)}>
          Next <ChevronRight className="size-4" />
        </Link>
      ) : (
        <span className={cn(linkCls, 'pointer-events-none opacity-40')}>
          Next <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}

export function FilterTabs({
  tabs,
  active,
}: {
  tabs: { label: string; href: string; value: string; count?: number }[];
  active: string;
}) {
  return (
    <div className="scrollbar-thin -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
      {tabs.map((t) => (
        <Link
          key={t.value}
          href={t.href}
          className={cn(
            'inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition',
            active === t.value ? 'border-navy-900 bg-navy-900 text-white' : 'border-border bg-white text-muted-foreground hover:border-slate-300 hover:text-foreground',
          )}
        >
          {t.label}
          {t.count != null && (
            <span className={cn('rounded-full px-1.5 text-xs', active === t.value ? 'bg-white/15' : 'bg-muted')}>{t.count}</span>
          )}
        </Link>
      ))}
    </div>
  );
}
