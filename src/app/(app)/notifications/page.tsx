import type { Metadata } from 'next';
import { NotificationActions } from '@/components/notifications/notification-actions';
import { NotificationList } from '@/components/notifications/notification-list';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/misc';
import { FilterTabs } from '@/components/ui/pagination';
import { requireSession } from '@/lib/auth';
import { getNotifications } from '@/lib/data';
import { firstParam } from '@/lib/utils';

export const metadata: Metadata = { title: 'Notifications' };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { profile } = await requireSession('/notifications');
  const unreadOnly = firstParam((await searchParams).filter) === 'unread';
  const all = await getNotifications(profile.id, { limit: 100 });
  const items = unreadOnly ? all.filter((n) => !n.is_read) : all;
  const unread = all.filter((n) => !n.is_read).length;

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Updates about complaints, responses and your account."
        actions={<NotificationActions hasUnread={unread > 0} hasRead={all.length > unread} />}
      />
      <div className="mb-4">
        <FilterTabs
          active={unreadOnly ? 'unread' : 'all'}
          tabs={[
            { label: 'All', value: 'all', href: '/notifications', count: all.length },
            { label: 'Unread', value: 'unread', href: '/notifications?filter=unread', count: unread },
          ]}
        />
      </div>
      <Card className="overflow-hidden">
        <NotificationList items={items} />
      </Card>
    </>
  );
}
