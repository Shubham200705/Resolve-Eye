import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { navFor } from '@/components/layout/nav-config';
import { Alert } from '@/components/ui/misc';
import { ShieldAlert } from 'lucide-react';
import { getSession, homeFor } from '@/lib/auth';
import { getUnreadCount } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect('/login');
  const { profile } = session;

  const unread = await getUnreadCount(profile.id);

  // Sidebar counters for admins (pending work).
  let badges: Record<string, number> | undefined;
  if (profile.role === 'admin') {
    const supabase = await createClient();
    const [approvals, places, reports] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('management_status', 'pending'),
      supabase.from('places').select('id', { count: 'exact', head: true }).eq('approval_status', 'pending'),
      supabase.from('content_reports').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    ]);
    badges = {
      '/admin/approvals': approvals.count ?? 0,
      '/admin/places': places.count ?? 0,
      '/admin/moderation': reports.count ?? 0,
    };
  }

  return (
    <AppShell
      nav={navFor(profile.role)}
      user={{ id: profile.id, name: profile.full_name, email: session.email, role: profile.role }}
      home={homeFor(profile.role)}
      unread={unread}
      badges={badges}
    >
      {profile.is_suspended && (
        <Alert tone="danger" icon={<ShieldAlert />} title="Your account is suspended" className="mb-6">
          {profile.suspended_reason ?? 'Contact support for details.'} You can view your complaints but cannot submit, comment or support.
        </Alert>
      )}
      {children}
    </AppShell>
  );
}
