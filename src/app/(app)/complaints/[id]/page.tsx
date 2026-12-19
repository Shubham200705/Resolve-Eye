import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CircleCheck, Hourglass, MessageCircle, ShieldAlert, Star, Users } from 'lucide-react';
import { AddEvidence } from '@/components/complaints/add-evidence';
import { Comments } from '@/components/complaints/comments';
import { AiSuggestionCard, ComplaintBody, ComplaintHeader, ComplaintTimelineCard } from '@/components/complaints/complaint-overview';
import { EvidenceGallery } from '@/components/complaints/evidence-gallery';
import { FeedbackPanel, FeedbackSummary } from '@/components/complaints/feedback-panel';
import { ModerationPanel } from '@/components/complaints/moderation-panel';
import { EditComplaintButton, WithdrawButton } from '@/components/complaints/owner-actions';
import { ReportContentButton } from '@/components/complaints/report-dialog';
import { SupportButton } from '@/components/complaints/support-button';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Alert } from '@/components/ui/misc';
import { requireSession } from '@/lib/auth';
import { getCategories, getComplaintDetail } from '@/lib/data';
import { EVIDENCE_LIMITS, MAX_REOPENS, REOPEN_WINDOW_DAYS } from '@/lib/constants';
import { firstParam, formatDateTime } from '@/lib/utils';

type Params = Promise<{ id: string }>;
type SP = Promise<Record<string, string | string[] | undefined>>;

export const metadata: Metadata = { title: 'Complaint' };

function canStillReopen(reopenCount: number, resolvedAt: string | null) {
  const days = resolvedAt ? (Date.now() - new Date(resolvedAt).getTime()) / 864e5 : 0;
  return reopenCount < MAX_REOPENS && days <= REOPEN_WINDOW_DAYS;
}

export default async function ComplaintPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const session = await requireSession(`/complaints/${id}`);
  const detail = await getComplaintDetail(id, session.userId);
  if (!detail) notFound();

  const allCategories = await getCategories(true);
  const categories = Object.fromEntries(allCategories.map((c) => [c.slug, c]));
  const { complaint: c, place } = detail;
  const viewer = session.profile;
  const isOwner = c.user_id === viewer.id;
  const isAdmin = viewer.role === 'admin';
  const isManager = place.management_id === viewer.id;
  const editable = isOwner && ['reported', 'sent'].includes(c.status) && !viewer.is_suspended;
  const active = !['closed', 'withdrawn', 'rejected'].includes(c.status);

  const canReopen = canStillReopen(c.reopen_count, c.resolved_at);
  const reopenBlockedReason =
    c.reopen_count >= MAX_REOPENS
      ? `This complaint has already been reopened ${MAX_REOPENS} times.`
      : `Complaints can only be reopened within ${REOPEN_WINDOW_DAYS} days of resolution.`;

  const lastResponse = detail.responses.at(-1);
  const submitted = firstParam(sp.submitted) === '1';
  const uploadFailed = Number(firstParam(sp.upload_failed) ?? 0);

  return (
    <div className="space-y-6">
      <Link href={isOwner ? '/complaints' : '/community'} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {isOwner ? 'My complaints' : 'Community'}
      </Link>

      {submitted && isOwner && (
        <Alert tone="success" icon={<CircleCheck />} title={`Complaint submitted — your ID is ${c.complaint_number}`}>
          {c.status === 'sent'
            ? `${place.name}’s management has been notified. You’ll get a notification when they respond.`
            : `${place.name} hasn’t linked a management account yet. Your complaint is saved and will be delivered as soon as they join.`}
          {uploadFailed > 0 && ` ${uploadFailed} evidence file(s) failed to upload — you can add them again below.`}
        </Alert>
      )}
      {c.status === 'rejected' && (
        <Alert tone="danger" icon={<ShieldAlert />} title="Removed by a moderator">
          {c.moderation_note}
        </Alert>
      )}
      {isManager && (
        <Alert tone="info" action={<Button asChild size="sm"><Link href={`/manage/complaints/${c.id}`}>Open in management</Link></Button>}>
          This complaint is for a place you manage.
        </Alert>
      )}

      <ComplaintHeader detail={detail} categories={categories} />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {isOwner && c.status === 'resolved' && (
            <Card className="border-emerald-200 ring-4 ring-emerald-50">
              <CardHeader
                title="Management marked this as resolved"
                description="Please confirm whether it’s really fixed. Only you can close this complaint."
                icon={<Star />}
              />
              <CardBody>
                {lastResponse || detail.updates.at(-1)?.message ? (
                  <p className="mb-5 rounded-xl bg-emerald-50 p-3.5 text-sm text-emerald-900">
                    <strong>What management did: </strong>
                    {detail.updates.filter((u) => u.new_status === 'resolved').at(-1)?.message}
                  </p>
                ) : null}
                <FeedbackPanel complaintId={c.id} canReopen={canReopen} reopenBlockedReason={reopenBlockedReason} />
              </CardBody>
            </Card>
          )}

          <ComplaintBody
            detail={detail}
            evidenceSlot={
              detail.evidence.length > 0 || (isOwner && active) ? (
                <div className="space-y-4">
                  {detail.evidence.length > 0 ? (
                    <EvidenceGallery items={detail.evidence} canRemove={editable} />
                  ) : (
                    !isOwner && <p className="text-sm text-muted-foreground">No evidence attached.</p>
                  )}
                  {isOwner && active && !viewer.is_suspended && (
                    <AddEvidence userId={viewer.id} complaintId={c.id} remaining={EVIDENCE_LIMITS.maxFiles - detail.evidence.length} />
                  )}
                </div>
              ) : !isOwner && !isAdmin ? (
                <p className="text-sm text-muted-foreground">Evidence is private to the reporter and management.</p>
              ) : undefined
            }
          />

          <ComplaintTimelineCard detail={detail} />

          <Card>
            <CardHeader
              title={isOwner ? 'Additional information & comments' : 'Comments'}
              description={isOwner ? 'Add details for management. Others who are affected can comment too.' : 'Share if you’re affected too. Reporter identity stays private.'}
              icon={<MessageCircle />}
            />
            <CardBody>
              <Comments
                complaintId={c.id}
                comments={detail.comments}
                viewerId={viewer.id}
                reporterId={c.user_id}
                isAdmin={isAdmin}
                canComment={active && !viewer.is_suspended && (c.is_public || isOwner)}
                placeholder={isOwner ? 'Add more details for management…' : 'Are you affected too? Add useful details…'}
              />
            </CardBody>
          </Card>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          {isOwner && (editable || c.status === 'resolved') && (
            <Card>
              <CardHeader title="Your actions" />
              <CardBody className="flex flex-wrap gap-2">
                {editable && (
                  <>
                    <EditComplaintButton complaint={c} categories={allCategories.filter((x) => x.is_active || x.slug === c.category)} />
                    <WithdrawButton complaintId={c.id} />
                  </>
                )}
                {c.status === 'resolved' && (
                  <Button asChild size="sm" variant="success">
                    <a href="#feedback">Confirm & rate</a>
                  </Button>
                )}
                {editable && <p className="w-full text-xs text-muted-foreground">You can edit or withdraw until management responds.</p>}
              </CardBody>
            </Card>
          )}

          {(c.status === 'sent' || c.status === 'reported') && isOwner && (
            <Alert tone="info" icon={<Hourglass />} title="Waiting for management">
              {c.status === 'reported' ? 'This place has no management account linked yet.' : 'Management has been notified and will respond here.'}
            </Alert>
          )}

          {!isOwner && c.is_public && (
            <Card>
              <CardHeader title="Affected too?" icon={<Users />} description="Supporting shows management how many people face this problem. It does not change the Resolution Score." />
              <CardBody className="flex items-center justify-between gap-2">
                <SupportButton
                  complaintId={c.id}
                  count={c.support_count}
                  supported={detail.hasSupported}
                  signedIn
                  canSupport={!viewer.is_suspended && c.status !== 'closed' && active}
                />
                {!isAdmin && <ReportContentButton complaintId={c.id} />}
              </CardBody>
            </Card>
          )}

          <AiSuggestionCard detail={detail} categories={categories} />

          {detail.feedback && (
            <Card>
              <CardHeader title="Reporter feedback" description={`Given ${formatDateTime(detail.feedback.created_at)}`} icon={<Star />} />
              <CardBody>
                <FeedbackSummary feedback={detail.feedback} />
              </CardBody>
            </Card>
          )}

          {isAdmin && (
            <Card className="border-red-200">
              <CardHeader title="Moderation" description="Admin only. All actions are audit-logged." icon={<ShieldAlert />} />
              <CardBody className="space-y-3 text-sm">
                {detail.reporter && (
                  <p className="text-muted-foreground">
                    Reporter: <strong className="text-foreground">{detail.reporter.full_name}</strong> · {detail.reporter.email}
                  </p>
                )}
                <ModerationPanel complaintId={c.id} rejected={c.status === 'rejected'} />
              </CardBody>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
