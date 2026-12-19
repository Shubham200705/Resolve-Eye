'use client';

import { useState, useTransition } from 'react';
import { Ban, Check, CheckCircle2, Eye, EyeOff, RotateCcw, ShieldCheck, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  assignManager,
  deletePlace,
  resolveReport,
  reviewManagement,
  reviewPlace,
  setCategoryActive,
  setCommentHidden,
  setSuspension,
  setUserRole,
} from '@/actions/admin';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Field, Select, Textarea } from '@/components/ui/input';
import type { ApprovalStatus, UserRole } from '@/types';
import { ActionButton } from './action-button';

export function ManagementReviewButtons({ userId }: { userId: string }) {
  return (
    <div className="flex gap-2">
      <ActionButton size="sm" variant="success" action={() => reviewManagement(userId, true)}>
        <Check /> Approve
      </ActionButton>
      <ActionButton size="sm" variant="danger-outline" action={() => reviewManagement(userId, false)} confirm="Decline this management request?">
        <X /> Decline
      </ActionButton>
    </div>
  );
}

export function RoleSelect({ userId, role, disabled }: { userId: string; role: UserRole; disabled?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Select
      aria-label="Role"
      className="h-9 w-36 text-xs"
      defaultValue={role}
      disabled={disabled || pending}
      onChange={(e) => {
        const next = e.target.value as UserRole;
        if (!window.confirm(`Change role to ${next}?`)) {
          e.target.value = role;
          return;
        }
        start(async () => {
          const r = await setUserRole(userId, next);
          if (r.ok) toast.success(r.message);
          else {
            toast.error(r.error);
            e.target.value = role;
          }
        });
      }}
    >
      <option value="user">User</option>
      <option value="management">Management</option>
      <option value="admin">Admin</option>
    </Select>
  );
}

export function SuspendButton({ userId, suspended, name }: { userId: string; suspended: boolean; name: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [pending, start] = useTransition();
  if (suspended) {
    return (
      <ActionButton size="sm" variant="outline" action={() => setSuspension(userId, false, '')}>
        <RotateCcw /> Reinstate
      </ActionButton>
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="danger-outline">
          <Ban /> Suspend
        </Button>
      </DialogTrigger>
      <DialogContent title={`Suspend ${name}?`} description="They will not be able to submit complaints, comment or support until reinstated.">
        <Field label="Reason (shown to the user)" htmlFor="suspend-reason">
          <Textarea id="suspend-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} />
        </Field>
        <div className="mt-4 flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            variant="danger"
            disabled={reason.trim().length < 5}
            loading={pending}
            onClick={() =>
              start(async () => {
                const r = await setSuspension(userId, true, reason);
                if (r.ok) {
                  toast.success(r.message);
                  setOpen(false);
                } else toast.error(r.error);
              })
            }
          >
            Suspend account
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PlaceReviewButtons({ placeId, status }: { placeId: string; status: ApprovalStatus }) {
  return (
    <div className="flex flex-wrap gap-2">
      {status !== 'approved' && (
        <ActionButton size="sm" variant="success" action={() => reviewPlace(placeId, 'approved')}>
          <CheckCircle2 /> Approve
        </ActionButton>
      )}
      {status !== 'rejected' && (
        <ActionButton size="sm" variant="danger-outline" action={() => reviewPlace(placeId, 'rejected')} confirm="Reject this place? It will be hidden from the public.">
          <X /> Reject
        </ActionButton>
      )}
      <ActionButton size="sm" variant="ghost" action={() => deletePlace(placeId)} confirm="Delete this place permanently? Only possible if it has no complaints." aria-label="Delete place">
        <Trash2 />
      </ActionButton>
    </div>
  );
}

export function ManagerSelect({ placeId, managerId, managers }: { placeId: string; managerId: string | null; managers: { id: string; full_name: string; email: string }[] }) {
  const [pending, start] = useTransition();
  return (
    <Select
      aria-label="Assigned manager"
      className="h-9 min-w-44 text-xs"
      defaultValue={managerId ?? ''}
      disabled={pending}
      onChange={(e) => {
        const value = e.target.value || null;
        start(async () => {
          const r = await assignManager(placeId, value);
          if (r.ok) toast.success(r.message);
          else {
            toast.error(r.error);
            e.target.value = managerId ?? '';
          }
        });
      }}
    >
      <option value="">— No manager —</option>
      {managers.map((m) => (
        <option key={m.id} value={m.id}>
          {m.full_name} ({m.email})
        </option>
      ))}
    </Select>
  );
}

export function ReportResolveButtons({ reportId, commentId, complaintId, hidden }: { reportId: string; commentId?: string | null; complaintId?: string | null; hidden?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {commentId && (
        <ActionButton size="sm" variant={hidden ? 'outline' : 'danger'} action={() => setCommentHidden(commentId, !hidden, complaintId ?? undefined)}>
          {hidden ? <Eye /> : <EyeOff />} {hidden ? 'Unhide comment' : 'Hide comment'}
        </ActionButton>
      )}
      <ActionButton size="sm" variant="success" action={() => resolveReport(reportId, 'actioned')}>
        <ShieldCheck /> Mark actioned
      </ActionButton>
      <ActionButton size="sm" variant="ghost" action={() => resolveReport(reportId, 'dismissed')}>
        Dismiss
      </ActionButton>
    </div>
  );
}

export function CategoryToggle({ slug, active }: { slug: string; active: boolean }) {
  return (
    <ActionButton size="sm" variant={active ? 'outline' : 'secondary'} action={() => setCategoryActive(slug, !active)}>
      {active ? 'Disable' : 'Enable'}
    </ActionButton>
  );
}
