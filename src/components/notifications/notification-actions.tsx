'use client';

import { useTransition } from 'react';
import { CheckCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deleteReadNotifications, markAllNotificationsRead } from '@/actions/account';
import { Button } from '@/components/ui/button';

export function NotificationActions({ hasUnread, hasRead }: { hasUnread: boolean; hasRead: boolean }) {
  const [pending, start] = useTransition();
  return (
    <>
      <Button
        variant="outline"
        disabled={!hasRead || pending}
        onClick={() => start(async () => {
          const r = await deleteReadNotifications();
          if (r.ok) toast.success(r.message);
          else toast.error(r.error);
        })}
      >
        <Trash2 /> Clear read
      </Button>
      <Button
        disabled={!hasUnread}
        loading={pending}
        onClick={() => start(async () => {
          const r = await markAllNotificationsRead();
          if (r.ok) toast.success(r.message);
          else toast.error(r.error);
        })}
      >
        <CheckCheck /> Mark all as read
      </Button>
    </>
  );
}
