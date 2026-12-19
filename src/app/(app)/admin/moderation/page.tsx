import type { Metadata } from 'next';
import Link from 'next/link';
import { Flag, ShieldCheck } from 'lucide-react';
import { ReportResolveButtons } from '@/components/admin/admin-actions';
import { ComplaintRow } from '@/components/complaints/complaint-card';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/misc';
import { FilterTabs } from '@/components/ui/pagination';
import { requireRole } from '@/lib/auth';
import { getCategoryMap } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import { firstParam, timeAgo } from '@/lib/utils';
import type { ComplaintWithPlace } from '@/types';

export const metadata: Metadata = { title: 'Moderation' };

interface ReportRow {
  id: string;
  reason: string;
  status: string;
  created_at: string;
  complaint_id: string | null;
  comment_id: string | null;
  reporter: { full_name: string } | null;
  complaint: { id: string; complaint_number: string; title: string; status: string } | null;
  comment: { id: string; body: string; author_name: string; is_hidden: boolean; complaint_id: string } | null;
}

export default async function ModerationPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole(['admin']);
  const tab = firstParam((await searchParams).tab) === 'complaints' ? 'complaints' : 'reports';
  const supabase = await createClient();
  const categories = await getCategoryMap();

  const [{ data: reports }, { data: recent }] = await Promise.all([
    supabase
      .from('content_reports')
      .select('id, reason, status, created_at, complaint_id, comment_id, reporter:profiles!content_reports_reporter_id_fkey(full_name), complaint:complaints(id, complaint_number, title, status), comment:complaint_comments(id, body, author_name, is_hidden, complaint_id)')
      .eq('status', 'open')
      .order('created_at'),
    tab === 'complaints'
      ? supabase.from('complaints').select('*, place:places(id, name, category, city)').order('created_at', { ascending: false }).limit(40)
      : Promise.resolve({ data: [] }),
  ]);
  const open = (reports ?? []) as unknown as ReportRow[];

  return (
    <>
      <PageHeader title="Moderation" description="Review reported content and remove fake or inappropriate complaints. Every action is audit-logged." />
      <div className="mb-4">
        <FilterTabs
          active={tab}
          tabs={[
            { label: 'Open reports', value: 'reports', href: '/admin/moderation', count: open.length },
            { label: 'Recent complaints', value: 'complaints', href: '/admin/moderation?tab=complaints' },
          ]}
        />
      </div>

      {tab === 'reports' ? (
        <Card className="overflow-hidden">
          {open.length ? (
            <ul className="divide-y divide-border">
              {open.map((r) => {
                const complaintId = r.complaint?.id ?? r.comment?.complaint_id;
                return (
                  <li key={r.id} className="space-y-3 px-5 py-4 sm:px-6">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 font-bold text-red-700">
                        <Flag className="size-3" /> {r.comment_id ? 'Comment' : 'Complaint'}
                      </span>
                      reported by <strong className="text-foreground">{r.reporter?.full_name ?? 'a user'}</strong> · {timeAgo(r.created_at)}
                    </div>
                    <p className="text-sm">
                      <span className="text-muted-foreground">Reason: </span>
                      {r.reason}
                    </p>
                    <div className="rounded-xl border border-border bg-muted/50 p-3 text-sm">
                      {r.comment ? (
                        <>
                          <p className="text-xs font-semibold text-muted-foreground">{r.comment.author_name} wrote{r.comment.is_hidden && ' (hidden)'}:</p>
                          <p className="mt-1">{r.comment.body}</p>
                        </>
                      ) : r.complaint ? (
                        <p>
                          <span className="font-mono text-xs">{r.complaint.complaint_number}</span> · <strong>{r.complaint.title}</strong>
                        </p>
                      ) : (
                        <p className="text-muted-foreground">Content was deleted.</p>
                      )}
                      {complaintId && (
                        <Link href={`/complaints/${complaintId}`} className="mt-2 inline-block text-xs font-semibold text-brand-600 hover:underline">
                          Open complaint to review →
                        </Link>
                      )}
                    </div>
                    <ReportResolveButtons reportId={r.id} commentId={r.comment?.id} complaintId={complaintId} hidden={r.comment?.is_hidden} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={<ShieldCheck />} title="No open reports" description="Reports from users about fake or inappropriate content appear here." />
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardHeader title="Latest complaints" description="Open any complaint to remove or restore it." />
          <div className="divide-y divide-border">
            {((recent ?? []) as ComplaintWithPlace[]).map((c) => (
              <ComplaintRow key={c.id} complaint={c} categories={categories} />
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
