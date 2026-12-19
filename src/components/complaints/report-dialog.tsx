'use client';

import { useState, useTransition } from 'react';
import { Flag } from 'lucide-react';
import { toast } from 'sonner';
import { reportContent } from '@/actions/complaints';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Field, Textarea } from '@/components/ui/input';

export function ReportContentButton({ complaintId, commentId, compact }: { complaintId?: string; commentId?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {compact ? (
          <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-red-600">
            <Flag className="size-3" /> Report
          </button>
        ) : (
          <Button variant="ghost" size="sm">
            <Flag /> Report
          </Button>
        )}
      </DialogTrigger>
      <DialogContent title={commentId ? 'Report comment' : 'Report complaint'} description="Tell moderators why this is fake, abusive or inappropriate.">
        <Field label="Reason" htmlFor="report-reason">
          <Textarea id="report-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} placeholder="e.g. Spam / advertisement, abusive language, false information…" />
        </Field>
        <div className="mt-4 flex justify-end">
          <Button
            variant="danger"
            disabled={reason.trim().length < 5}
            loading={pending}
            onClick={() =>
              start(async () => {
                const r = await reportContent({ complaintId, commentId, reason });
                if (r.ok) {
                  toast.success(r.message);
                  setOpen(false);
                  setReason('');
                } else toast.error(r.error);
              })
            }
          >
            Send report
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
