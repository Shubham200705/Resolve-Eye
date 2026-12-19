'use client';

import { useState, useTransition } from 'react';
import { ShieldX, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { moderateComplaint } from '@/actions/admin';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';

export function ModerationPanel({ complaintId, rejected }: { complaintId: string; rejected: boolean }) {
  const [note, setNote] = useState('');
  const [pending, start] = useTransition();
  const act = (action: 'reject' | 'restore') =>
    start(async () => {
      const r = await moderateComplaint(complaintId, action, note);
      if (r.ok) {
        toast.success(r.message);
        setNote('');
      } else toast.error(r.error);
    });

  return rejected ? (
    <Button variant="outline" onClick={() => act('restore')} loading={pending} className="w-full">
      {!pending && <Undo2 />} Restore complaint
    </Button>
  ) : (
    <div className="space-y-2">
      <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Reason shown to the reporter (e.g. duplicate, fake, abusive)…" aria-label="Moderation reason" />
      <Button variant="danger" onClick={() => act('reject')} loading={pending} disabled={note.trim().length < 5} className="w-full">
        {!pending && <ShieldX />} Remove as fake / inappropriate
      </Button>
    </div>
  );
}
