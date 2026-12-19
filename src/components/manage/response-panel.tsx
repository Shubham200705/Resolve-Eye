'use client';

import { useState, useTransition } from 'react';
import { CircleCheck, Send, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { respondToComplaint, updateComplaintStatus } from '@/actions/management';
import { Button } from '@/components/ui/button';
import { Field, Textarea } from '@/components/ui/input';
import type { ComplaintStatus } from '@/types';

const TEMPLATES = [
  'Thank you for reporting this. We are looking into it and will update you shortly.',
  'Sorry for the inconvenience. A technician has been called and will visit today.',
  'We have spoken to the staff concerned and are taking corrective action.',
];

export function ResponsePanel({ complaintId, status }: { complaintId: string; status: ComplaintStatus }) {
  const [message, setMessage] = useState('');
  const [resolution, setResolution] = useState('');
  const [pending, start] = useTransition();
  const canStart = ['reported', 'sent', 'responded', 'reopened'].includes(status);
  const canResolve = ['reported', 'sent', 'responded', 'in_progress', 'reopened'].includes(status);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Field label="Reply to the reporter" htmlFor="reply" hint="The reporter is notified immediately. Your first reply improves your responsiveness score.">
          <Textarea id="reply" value={message} onChange={(e) => setMessage(e.target.value)} rows={4} maxLength={3000} placeholder="Write a clear, polite update…" />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {TEMPLATES.map((t) => (
            <button key={t} type="button" onClick={() => setMessage(t)} className="rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-muted-foreground hover:border-brand-300 hover:text-brand-700">
              {t.slice(0, 34)}…
            </button>
          ))}
        </div>
        <Button
          loading={pending}
          disabled={message.trim().length < 2}
          onClick={() =>
            start(async () => {
              const r = await respondToComplaint(complaintId, message);
              if (r.ok) {
                toast.success(r.message);
                setMessage('');
              } else toast.error(r.error);
            })
          }
        >
          {!pending && <Send />} Send response
        </Button>
      </div>

      <div className="space-y-3 border-t border-border pt-5">
        <p className="text-sm font-bold">Update progress</p>
        {canStart && status !== 'in_progress' && (
          <Button
            variant="outline"
            className="w-full justify-start"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await updateComplaintStatus(complaintId, 'in_progress', '');
                if (r.ok) toast.success(r.message);
                else toast.error(r.error);
              })
            }
          >
            <Wrench className="text-amber-600" /> Mark as “Being fixed”
          </Button>
        )}
        {canResolve && (
          <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
            <Field label="What was done to fix it?" htmlFor="resolution" hint="Required. Shown to the reporter, who confirms or reopens.">
              <Textarea id="resolution" value={resolution} onChange={(e) => setResolution(e.target.value)} rows={3} maxLength={2000} placeholder="e.g. Replaced the faulty pump motor; water supply restored at 2 pm." />
            </Field>
            <Button
              variant="success"
              className="w-full"
              disabled={pending || resolution.trim().length < 10}
              onClick={() =>
                start(async () => {
                  const r = await updateComplaintStatus(complaintId, 'resolved', resolution);
                  if (r.ok) {
                    toast.success(r.message);
                    setResolution('');
                  } else toast.error(r.error);
                })
              }
            >
              <CircleCheck /> Mark as resolved
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
