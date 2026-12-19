import type { Metadata } from 'next';
import { CategoryToggle } from '@/components/admin/admin-actions';
import { CategoryDialog } from '@/components/admin/category-form';
import { CategoryIcon } from '@/components/complaints/badges';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/misc';
import { requireRole } from '@/lib/auth';
import { getCategories } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Categories' };

export default async function CategoriesPage() {
  await requireRole(['admin']);
  const categories = await getCategories(true);
  const supabase = await createClient();
  const { data: usage } = await supabase.from('complaints').select('category').limit(10000);
  const counts = new Map<string, number>();
  (usage ?? []).forEach((r) => counts.set(r.category as string, (counts.get(r.category as string) ?? 0) + 1));

  return (
    <>
      <PageHeader title="Problem categories" description="Categories users choose when reporting. Disabled categories are hidden from new reports but kept on old complaints." actions={<CategoryDialog />} />
      <Card className="overflow-hidden">
        <ul className="divide-y divide-border">
          {categories.map((c) => (
            <li key={c.slug} className={cn('flex items-center gap-4 px-5 py-3.5 sm:px-6', !c.is_active && 'opacity-60')}>
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <CategoryIcon icon={c.icon} className="size-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {c.label} <span className="font-mono text-xs font-normal text-muted-foreground">{c.slug}</span>
                </p>
                <p className="truncate text-sm text-muted-foreground">{c.description}</p>
              </div>
              <span className="hidden text-sm text-muted-foreground sm:block">{counts.get(c.slug) ?? 0} complaints</span>
              <CategoryDialog category={c} />
              <CategoryToggle slug={c.slug} active={c.is_active} />
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
