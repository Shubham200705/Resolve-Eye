import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Hourglass, Lock, MessageCircle, MessageSquareReply, Star, UserRound } from 'lucide-react';
import { Comments } from '@/components/complaints/comments';
import { AiSuggestionCard, ComplaintBody, ComplaintHeader, ComplaintTimelineCard } from '@/components/complaints/complaint-overview';
import { EvidenceGallery } from '@/components/complaints/evidence-gallery';
import { FeedbackSummary } from '@/components/complaints/feedback-panel';
import { ResponsePanel } from '@/components/manage/response-panel';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Alert } from '@/components/ui/misc';
import { requireRole } from '@/lib/auth';
import { getCategoryMap, getComplaintDetail } from '@/lib/data';
import { STATUS_META } from '@/lib/constants';

export const metadata: Metadata = { title: 'Manage complaint' };

export default async function ManageComplaintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { profile } = await requireRole(['management']);
  const detail = await getComplaintDetail(id, profile.id);
  if (!detail || detail.place.management_id !== profile.id) notFound();

  const categories = await getCategoryMap();
  const { complaint: c } = detail;
  const active = !['closed', 'withdrawn', 'rejected'].includes(c.status);

  return (
    <div className="space-y-6">
      <Link href="/manage/complaints" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Inbox
      </Link>

      {c.status === 'reopened' && (
        <Alert tone="danger" title="The reporter reopened this complaint">
          {detail.updates.filter((u) => u.new_status === 'reopened').at(-1)?.message}
        </Alert>
      )}
      {c.status === 'resolved' && (
        <Alert tone="success" icon={<Hourglass />} title="Waiting for the reporter to confirm">
          The reporter can confirm and rate the resolution, or reopen it within 14 days.
        </Alert>
      )}

      <ComplaintHeader detail={detail} categories={categories} />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <ComplaintBody
            detail={detail}
            evidenceSlot={detail.evidence.length ? <EvidenceGallery items={detail.evidence} /> : <p className="text-sm text-muted-foreground">No evidence attached.</p>}
          />
          <ComplaintTimelineCard detail={detail} />
          <Card>
            <CardHeader title="Comments & additional information" icon={<MessageCircle />} description="Use the response panel for official replies." />
            <CardBody>
              <Comments complaintId={c.id} comments={detail.comments} viewerId={profile.id} reporterId={c.user_id} isAdmin={false} canComment={false} placeholder="" />
            </CardBody>
          </Card>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          {active && c.status !== 'resolved' ? (
            <Card className="border-brand-200 ring-4 ring-brand-50">
              <CardHeader title="Respond & update" description={`Current status: ${STATUS_META[c.status].label}`} icon={<MessageSquareReply />} />
              <CardBody>
                <ResponsePanel complaintId={c.id} status={c.status} />
              </CardBody>
            </Card>
          ) : (
            !detail.feedback && (
              <Alert tone="info" icon={<Lock />}>
                {c.status === 'resolved' ? 'You can still send a reply below the timeline if needed.' : `This complaint is ${STATUS_META[c.status].label.toLowerCase()}.`}
              </Alert>
            )
          )}
          {c.status === 'resolved' && (
            <Card>
              <CardHeader title="Send a follow-up" />
              <CardBody>
                <ResponsePanel complaintId={c.id} status={c.status} />
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Reporter" icon={<UserRound />} />
            <CardBody className="space-y-1 text-sm">
              <p className="font-semibold">{detail.reporter?.full_name ?? 'Unknown'}</p>
              {detail.reporter?.phone && <p className="text-muted-foreground">{detail.reporter.phone}</p>}
              <p className="text-xs text-muted-foreground">Contact details are shared only to help resolve this complaint.</p>
              {c.support_count > 0 && <p className="pt-2 font-semibold text-brand-700">+ {c.support_count} other resident(s) affected</p>}
            </CardBody>
          </Card>

          <AiSuggestionCard detail={detail} categories={categories} />

          {detail.feedback && (
            <Card>
              <CardHeader title="Reporter feedback" icon={<Star />} />
              <CardBody>
                <FeedbackSummary feedback={detail.feedback} />
              </CardBody>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
