import type { Metadata } from 'next';
import { ClipboardCheck } from 'lucide-react';
import { ManagementReviewButtons } from '@/components/admin/admin-actions';
import { Card } from '@/components/ui/card';
import { Avatar, EmptyState, PageHeader } from '@/components/ui/misc';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { timeAgo } from '@/lib/utils';
import type { Profile } from '@/types';

export const metadata: Metadata = { title: 'Management approvals' };

export default async function ApprovalsPage() {
  await requireRole(['admin']);
  const supabase = await createClient();
  const { data } = await supabase.from('profiles').select('*').eq('management_status', 'pending').order('updated_at');
  const pending = (data ?? []) as Profile[];

  return (
    <>
      <PageHeader title="Management approvals" description="Verify that each person really manages the place before approving. Approved managers can see complaints for places assigned to them." />
      <Card className="overflow-hidden">
        {pending.length ? (
          <ul className="divide-y divide-border">
            {pending.map((p) => (
              <li key={p.id} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                <Avatar name={p.full_name} />
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{p.full_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {p.email}
                    {p.phone && ` · ${p.phone}`}
                  </p>
                  <p className="mt-1 text-sm">
                    Manages: <strong>{p.organization_name ?? 'Not specified'}</strong>
                    <span className="text-muted-foreground"> · joined {timeAgo(p.created_at)}</span>
                  </p>
                </div>
                <ManagementReviewButtons userId={p.id} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<ClipboardCheck />} title="No pending requests" description="New management sign-ups will appear here." />
        )}
      </Card>
    </>
  );
}
