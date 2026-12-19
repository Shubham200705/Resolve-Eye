'use client';

import { useState, useTransition } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { saveCategory } from '@/actions/admin';
import { CATEGORY_ICON_OPTIONS, CategoryIcon } from '@/components/complaints/badges';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { IssueCategory } from '@/types';

export function CategoryDialog({ category }: { category?: IssueCategory }) {
  const [open, setOpen] = useState(false);
  const [icon, setIcon] = useState(category?.icon ?? 'circle-dot');
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, start] = useTransition();
  const isNew = !category;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {isNew ? (
          <Button><Plus /> Add category</Button>
        ) : (
          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${category.label}`}><Pencil /></Button>
        )}
      </DialogTrigger>
      <DialogContent title={isNew ? 'Add category' : `Edit ${category.label}`}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            start(async () => {
              const r = await saveCategory(
                { slug: category?.slug ?? fd.get('slug'), label: fd.get('label'), description: fd.get('description') || undefined, icon, sortOrder: fd.get('sortOrder') },
                isNew,
              );
              if (r.ok) {
                toast.success(r.message);
                setOpen(false);
              } else {
                toast.error(r.error);
                setErrors(r.fieldErrors ?? {});
              }
            });
          }}
        >
          {isNew && (
            <Field label="ID" htmlFor="slug" error={errors.slug} hint="Lowercase with underscores. Cannot be changed later.">
              <Input id="slug" name="slug" placeholder="pest_control" required />
            </Field>
          )}
          <Field label="Label" htmlFor="label" error={errors.label}>
            <Input id="label" name="label" defaultValue={category?.label} placeholder="Pest Control" required />
          </Field>
          <Field label="Description" htmlFor="description" optional>
            <Input id="description" name="description" defaultValue={category?.description ?? ''} maxLength={200} />
          </Field>
          <div>
            <p className="mb-2 text-sm font-semibold">Icon</p>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_ICON_OPTIONS.map((i) => (
                <button key={i} type="button" onClick={() => setIcon(i)} aria-label={i} aria-pressed={icon === i} className={cn('flex size-10 items-center justify-center rounded-xl border', icon === i ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-border text-muted-foreground hover:bg-muted')}>
                  <CategoryIcon icon={i} className="size-4.5" />
                </button>
              ))}
            </div>
          </div>
          <Field label="Sort order" htmlFor="sortOrder">
            <Select id="sortOrder" name="sortOrder" defaultValue={String(category?.sort_order ?? 100)}>
              {[10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 999].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end">
            <Button type="submit" loading={pending}>Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
