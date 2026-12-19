import type { Metadata } from 'next';
import Link from 'next/link';
import { Activity, ArrowRight, Building2, ClipboardCheck, FileText, Flag, Gauge, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState, PageHeader, StatCard } from '@/components/ui/misc';
import { requireRole } from '@/lib/auth';
import { getPlatformStats } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import { formatDuration, timeAgo } from '@/lib/utils';

export const metadata: Metadata = { title: 'Admin overview' };

export default async function AdminOverviewPage() {
  await requireRole(['admin']);
  const supabase = await createClient();
  const [stats, users, pendingMgmt, pendingPlaces, openReports, audit] = await Promise.all([
    getPlatformStats(),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('management_status', 'pending'),
    supabase.from('places').select('id', { count: 'exact', head: true }).eq('approval_status', 'pending'),
    supabase.from('content_reports').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    supabase.from('audit_logs').select('id, action, entity_type, entity_id, details, created_at, actor:profiles(full_name)').order('created_at', { ascending: false }).limit(12),
  ]);

  const tasks = [
    { label: 'Management requests', count: pendingMgmt.count ?? 0, href: '/admin/approvals', icon: ClipboardCheck },
    { label: 'Places awaiting approval', count: pendingPlaces.count ?? 0, href: '/admin/places?status=pending', icon: Building2 },
    { label: 'Open content reports', count: openReports.count ?? 0, href: '/admin/moderation', icon: Flag },
  ];
  const resolutionRate = stats && stats.complaints ? Math.round((stats.resolved / stats.complaints) * 100) : 0;

  return (
    <>
      <PageHeader title="Platform overview" description="Monitor activity and handle pending reviews." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Registered users" value={users.count ?? 0} icon={<Users />} />
        <StatCard label="Approved places" value={stats?.places ?? 0} icon={<Building2 />} tone="violet" />
        <StatCard label="Complaints" value={stats?.complaints ?? 0} icon={<FileText />} tone="amber" hint={`${resolutionRate}% resolved`} />
        <StatCard label="Avg. time to fix" value={formatDuration(stats?.avg_resolution_hours)} icon={<Gauge />} tone="emerald" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr]">
        <Card className="self-start overflow-hidden">
          <CardHeader title="Needs attention" />
          <ul className="divide-y divide-border">
            {tasks.map((t) => (
              <li key={t.href}>
                <Link href={t.href} className="flex items-center gap-3 px-5 py-4 transition hover:bg-slate-50">
                  <t.icon className="size-5 text-brand-600" />
                  <span className="flex-1 text-sm font-semibold">{t.label}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${t.count ? 'bg-red-50 text-red-700' : 'bg-muted text-muted-foreground'}`}>{t.count}</span>
                  <ArrowRight className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Recent activity" description="Audit log of important actions" icon={<Activity />} />
          {audit.data?.length ? (
            <ul className="divide-y divide-border">
              {audit.data.map((a) => {
                const actor = (a.actor as unknown as { full_name: string } | null)?.full_name ?? 'System';
                const href = a.entity_type === 'complaint' ? `/complaints/${a.entity_id}` : a.entity_type === 'place' ? `/places/${a.entity_id}` : undefined;
                return (
                  <li key={a.id} className="flex items-center gap-3 px-5 py-3 text-sm sm:px-6">
                    <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs">{a.action}</span>
                    <span className="flex-1 truncate text-muted-foreground">
                      by <strong className="text-foreground">{actor}</strong>
                    </span>
                    {href && (
                      <Button asChild variant="link" size="sm" className="text-xs">
                        <Link href={href}>View</Link>
                      </Button>
                    )}
                    <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(a.created_at)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={<Activity />} title="No activity yet" />
          )}
        </Card>
      </div>
    </>
  );
}
