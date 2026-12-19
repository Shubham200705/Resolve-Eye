'use client';

import { useState, useTransition } from 'react';
import { Film, ImageOff, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { removeEvidence } from '@/actions/complaints';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { formatBytes } from '@/lib/utils';
import type { Evidence } from '@/types';

export function EvidenceGallery({ items, canRemove }: { items: Evidence[]; canRemove?: boolean }) {
  const [open, setOpen] = useState<Evidence | null>(null);
  const [pending, start] = useTransition();

  return (
    <>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {items.map((e) => (
          <div key={e.id} className="group relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
            <button type="button" className="size-full" onClick={() => setOpen(e)} aria-label={`Open ${e.file_name}`}>
              {!e.signed_url ? (
                <span className="flex size-full items-center justify-center text-muted-foreground">
                  <ImageOff className="size-6" />
                </span>
              ) : e.file_type === 'image' ? (
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
                <img src={e.signed_url} alt={e.file_name} className="size-full object-cover transition group-hover:scale-105" loading="lazy" />
              ) : (
                <span className="flex size-full flex-col items-center justify-center gap-1 bg-navy-900 text-white">
                  <Film className="size-7" />
                  <span className="text-xs">Video</span>
                </span>
              )}
            </button>
            {canRemove && (
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await removeEvidence(e.id, e.complaint_id);
                    if (r.ok) toast.success('Evidence removed.');
                    else toast.error(r.error);
                  })
                }
                className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-navy-950/70 text-white opacity-0 transition hover:bg-red-600 group-hover:opacity-100 focus:opacity-100"
                aria-label={`Remove ${e.file_name}`}
              >
                <Trash2 className="size-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
      <Dialog open={Boolean(open)} onOpenChange={(o) => !o && setOpen(null)}>
        {open && (
          <DialogContent title={open.file_name} description={`${open.file_type === 'image' ? 'Image' : 'Video'} · ${formatBytes(open.size_bytes)}`} className="max-w-3xl">
            {open.signed_url &&
              (open.file_type === 'image' ? (
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
                <img src={open.signed_url} alt={open.file_name} className="max-h-[70dvh] w-full rounded-xl object-contain" />
              ) : (
                <video src={open.signed_url} controls className="max-h-[70dvh] w-full rounded-xl bg-black" />
              ))}
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
