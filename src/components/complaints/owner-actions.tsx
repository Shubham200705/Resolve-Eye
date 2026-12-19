'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { updateComplaint, withdrawComplaint } from '@/actions/complaints';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/input';
import { SEVERITIES } from '@/lib/constants';
import type { Complaint, IssueCategory } from '@/types';

export function EditComplaintButton({ complaint, categories }: { complaint: Complaint; categories: IssueCategory[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Pencil /> Edit
        </Button>
      </DialogTrigger>
      <DialogContent title="Edit complaint" description="You can edit until management responds." className="max-w-xl">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            start(async () => {
              const r = await updateComplaint(complaint.id, {
                title: fd.get('title'),
                description: fd.get('description'),
                category: fd.get('category'),
                severity: fd.get('severity'),
                locationDetails: fd.get('locationDetails') || undefined,
                isPublic: fd.get('isPublic') === 'on',
              });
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
          <Field label="Title" htmlFor="e-title" error={errors.title}>
            <Input id="e-title" name="title" defaultValue={complaint.title} maxLength={150} />
          </Field>
          <Field label="Description" htmlFor="e-desc" error={errors.description}>
            <Textarea id="e-desc" name="description" defaultValue={complaint.description} rows={6} maxLength={5000} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="e-cat">
              <Select id="e-cat" name="category" defaultValue={complaint.category}>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Severity" htmlFor="e-sev">
              <Select id="e-sev" name="severity" defaultValue={complaint.severity}>
                {SEVERITIES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Where exactly?" htmlFor="e-loc" optional>
            <Input id="e-loc" name="locationDetails" defaultValue={complaint.location_details ?? ''} maxLength={200} />
          </Field>
          <label className="flex items-center gap-2 text-sm font-medium">
            <Checkbox name="isPublic" defaultChecked={complaint.is_public} /> Show in community
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit" loading={pending}>
              Save changes
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function WithdrawButton({ complaintId }: { complaintId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="danger-outline" size="sm">
          <Undo2 /> Withdraw
        </Button>
      </DialogTrigger>
      <DialogContent title="Withdraw this complaint?" description="Management will be told it was withdrawn. This cannot be undone.">
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="outline">Keep it</Button>
          </DialogClose>
          <Button
            variant="danger"
            loading={pending}
            onClick={() =>
              start(async () => {
                const r = await withdrawComplaint(complaintId);
                if (r.ok) {
                  toast.success(r.message);
                  setOpen(false);
                  router.refresh();
                } else toast.error(r.error);
              })
            }
          >
            Withdraw complaint
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
