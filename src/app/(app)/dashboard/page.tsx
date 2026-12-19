import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Bot, CircleCheck, Clock, Compass, FileText, Hourglass, Inbox, Plus, Star, Wrench } from 'lucide-react';
import { ComplaintRow } from '@/components/complaints/complaint-card';
import { NotificationList } from '@/components/notifications/notification-list';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Alert, EmptyState, PageHeader, StatCard } from '@/components/ui/misc';
import { requireSession } from '@/lib/auth';
import { getCategoryMap, getMyComplaints, getNotifications, getStatusCounts } from '@/lib/data';
import { ACTIVE_STATUSES, DONE_STATUSES, PENDING_STATUSES } from '@/lib/constants';
import type { ComplaintStatus } from '@/types';

export const metadata: Metadata = { title: 'Dashboard' };

const sum = (counts: Partial<Record<ComplaintStatus, number>>, statuses: ComplaintStatus[]) =>
  statuses.reduce((a, s) => a + (counts[s] ?? 0), 0);

export default async function DashboardPage() {
  const { profile } = await requireSession('/dashboard');
  if (profile.role === 'management') redirect('/manage');
  if (profile.role === 'admin') redirect('/admin');

  const [counts, recent, awaiting, notifications, categories] = await Promise.all([
    getStatusCounts({ userId: profile.id }),
    getMyComplaints(profile.id, { pageSize: 5 }),
    getMyComplaints(profile.id, { status: ['resolved'], pageSize: 3 }),
    getNotifications(profile.id, { limit: 5 }),
    getCategoryMap(),
  ]);
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  const firstName = profile.full_name.split(' ')[0];

  return (
    <>
      <PageHeader
        title={`Hello, ${firstName} 👋`}
        description="Here’s what’s happening with the problems you reported."
        actions={
          <Button asChild size="lg">
            <Link href="/report">
              <Plus className="size-4.5" /> Report a problem
            </Link>
          </Button>
        }
      />

      {profile.management_status === 'pending' && (
        <Alert tone="info" icon={<Hourglass />} title="Management request under review" className="mb-6">
          An administrator is reviewing your request to manage {profile.organization_name ?? 'a place'}. You’ll get a notification once it’s approved.
        </Alert>
      )}

      {awaiting.complaints.length > 0 && (
        <Alert
          tone="success"
          icon={<Star />}
          title={`${awaiting.total} complaint${awaiting.total > 1 ? 's' : ''} marked resolved — please confirm`}
          className="mb-6"
          action={
            <Button asChild size="sm" variant="success">
              <Link href={`/complaints/${awaiting.complaints[0]!.id}#feedback`}>Review now</Link>
            </Button>
          }
        >
          Management says the problem is fixed. Confirm and rate it, or reopen it if it isn’t really solved.
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total reported" value={total} icon={<FileText />} />
        <StatCard label="Awaiting response" value={sum(counts, PENDING_STATUSES)} icon={<Clock />} tone="slate" />
        <StatCard label="Being resolved" value={sum(counts, ACTIVE_STATUSES)} icon={<Wrench />} tone="amber" />
        <StatCard label="Resolved" value={sum(counts, DONE_STATUSES)} icon={<CircleCheck />} tone="emerald" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Recent complaints"
            icon={<Inbox />}
            action={
              total > 0 && (
                <Button asChild variant="ghost" size="sm">
                  <Link href="/complaints">
                    View all <ArrowRight />
                  </Link>
                </Button>
              )
            }
          />
          {recent.complaints.length ? (
            <div className="divide-y divide-border">
              {recent.complaints.map((c) => (
                <ComplaintRow key={c.id} complaint={c} categories={categories} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Inbox />}
              title="No complaints yet"
              description="When something goes wrong at your restaurant, hostel or PG, report it here and track it until it’s fixed."
              action={
                <Button asChild>
                  <Link href="/report">Report your first problem</Link>
                </Button>
              }
            />
          )}
        </Card>

        <div className="space-y-6">
          <Card className="overflow-hidden">
            <CardHeader
              title="Notifications"
              action={
                <Button asChild variant="ghost" size="sm">
                  <Link href="/notifications">All</Link>
                </Button>
              }
            />
            <NotificationList items={notifications} compact />
          </Card>
          <div className="grid gap-3">
            <Link href="/assistant" className="group flex items-center gap-3 rounded-2xl border border-border bg-gradient-to-br from-brand-600 to-navy-800 p-4 text-white shadow-card">
              <Bot className="size-9 rounded-xl bg-white/15 p-2" />
              <div className="flex-1">
                <p className="font-bold">AI assistant</p>
                <p className="text-sm text-brand-100">Get help writing a clear complaint</p>
              </div>
              <ArrowRight className="size-4 transition group-hover:translate-x-1" />
            </Link>
            <Link href="/places" className="group flex items-center gap-3 rounded-2xl border border-border bg-white p-4 shadow-card">
              <Compass className="size-9 rounded-xl bg-brand-50 p-2 text-brand-600" />
              <div className="flex-1">
                <p className="font-bold text-foreground">Explore places</p>
                <p className="text-sm text-muted-foreground">Compare Resolution Scores</p>
              </div>
              <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
