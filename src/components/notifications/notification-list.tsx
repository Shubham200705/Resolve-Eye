'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { markNotificationRead } from '@/actions/account';
import { EmptyState } from '@/components/ui/misc';
import { cn, timeAgo } from '@/lib/utils';
import type { Notification } from '@/types';

export function NotificationList({ items, compact }: { items: Notification[]; compact?: boolean }) {
  const router = useRouter();
  const [, start] = useTransition();

  if (!items.length) {
    return <EmptyState icon={<BellOff />} title="You’re all caught up" description={compact ? undefined : 'Updates about your complaints will appear here.'} className={compact ? 'py-8' : undefined} />;
  }

  const open = (n: Notification) => {
    start(async () => {
      if (!n.is_read) await markNotificationRead(n.id);
      if (n.link) router.push(n.link);
      else router.refresh();
    });
  };

  return (
    <ul className="divide-y divide-border">
      {items.map((n) => (
        <li key={n.id}>
          <button
            type="button"
            onClick={() => open(n)}
            className={cn('flex w-full items-start gap-3 px-5 py-3.5 text-left transition hover:bg-slate-50 sm:px-6', !n.is_read && 'bg-brand-50/40')}
          >
            <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full', n.is_read ? 'bg-muted text-muted-foreground' : 'bg-brand-100 text-brand-700')}>
              <Bell className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-start justify-between gap-3">
                <span className={cn('text-sm', n.is_read ? 'font-medium text-foreground' : 'font-bold text-foreground')}>{n.title}</span>
                {!n.is_read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-600" aria-label="Unread" />}
              </span>
              <span className={cn('mt-0.5 block text-sm text-muted-foreground', compact && 'line-clamp-2')}>{n.message}</span>
              <span className="mt-1 block text-xs text-slate-400">{timeAgo(n.created_at)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
