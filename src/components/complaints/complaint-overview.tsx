import Link from 'next/link';
import { CalendarClock, History, Image as ImageIcon, MapPin, Sparkles } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { PLACE_LABEL } from '@/lib/constants';
import type { ComplaintDetail } from '@/lib/data';
import { formatDateTime, timeAgo } from '@/lib/utils';
import type { IssueCategory } from '@/types';
import { CategoryBadge, SeverityBadge, StatusBadge } from './badges';
import { buildTimeline, StatusStepper, Timeline } from './progress';

export function ComplaintHeader({ detail, categories }: { detail: ComplaintDetail; categories: Record<string, IssueCategory> }) {
  const { complaint: c, place } = detail;
  return (
    <Card>
      <CardBody className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-muted px-2 py-1 font-mono text-xs font-bold text-foreground">{c.complaint_number}</span>
          <StatusBadge status={c.status} />
          <SeverityBadge severity={c.severity} />
          <CategoryBadge slug={c.category} category={categories[c.category]} />
          {!c.is_public && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">Private</span>}
        </div>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-[1.65rem]">{c.title}</h1>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
            <Link href={`/places/${place.id}`} className="inline-flex items-center gap-1.5 font-semibold hover:text-brand-700">
              <MapPin className="size-4" /> {place.name} · {PLACE_LABEL[place.category]}
            </Link>
            <span className="inline-flex items-center gap-1.5" title={formatDateTime(c.created_at)}>
              <CalendarClock className="size-4" /> Reported {timeAgo(c.created_at)}
            </span>
          </div>
        </div>
        <StatusStepper status={c.status} />
      </CardBody>
    </Card>
  );
}

export function ComplaintBody({ detail, evidenceSlot }: { detail: ComplaintDetail; evidenceSlot?: React.ReactNode }) {
  const { complaint: c } = detail;
  return (
    <Card>
      <CardHeader title="Problem details" />
      <CardBody className="space-y-5">
        <p className="whitespace-pre-line leading-relaxed text-foreground">{c.description}</p>
        <dl className="grid gap-3 rounded-xl bg-muted p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">When it happened</dt>
            <dd className="font-semibold">{c.occurred_at ? formatDateTime(c.occurred_at) : 'Not specified'}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Where exactly</dt>
            <dd className="font-semibold">{c.location_details || 'Not specified'}</dd>
          </div>
          {c.support_count > 0 && (
            <div>
              <dt className="text-muted-foreground">Others affected</dt>
              <dd className="font-semibold">{c.support_count} supporter{c.support_count > 1 ? 's' : ''}</dd>
            </div>
          )}
          {c.reopen_count > 0 && (
            <div>
              <dt className="text-muted-foreground">Reopened</dt>
              <dd className="font-semibold">{c.reopen_count} time{c.reopen_count > 1 ? 's' : ''}</dd>
            </div>
          )}
        </dl>
        {evidenceSlot && (
          <div>
            <p className="mb-3 flex items-center gap-2 text-sm font-bold">
              <ImageIcon className="size-4 text-brand-600" /> Evidence
            </p>
            {evidenceSlot}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

export function ComplaintTimelineCard({ detail }: { detail: ComplaintDetail }) {
  const items = buildTimeline(detail.updates, detail.responses, detail.place.name);
  return (
    <Card>
      <CardHeader title="Timeline" description="Every status change and response, newest first" icon={<History />} />
      <CardBody>
        <Timeline items={items} />
      </CardBody>
    </Card>
  );
}

export function AiSuggestionCard({ detail, categories }: { detail: ComplaintDetail; categories: Record<string, IssueCategory> }) {
  const ai = detail.ai;
  if (!ai) return null;
  return (
    <Card className="border-brand-200 bg-gradient-to-br from-brand-50/80 to-white">
      <CardHeader
        title="AI suggestion"
        description="Generated when the complaint was written. A suggestion only — not a verified finding."
        icon={<Sparkles />}
        className="border-brand-100"
      />
      <CardBody className="space-y-3 text-sm">
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {ai.suggested_category && (
            <span>
              <span className="text-muted-foreground">Category: </span>
              <strong>{categories[ai.suggested_category]?.label ?? ai.suggested_category}</strong>
            </span>
          )}
          {ai.suggested_severity && (
            <span className="inline-flex items-center gap-1.5">
              <span className="text-muted-foreground">Severity:</span> <SeverityBadge severity={ai.suggested_severity} />
            </span>
          )}
        </div>
        {ai.summary && <p className="text-foreground">{ai.summary}</p>}
        {ai.next_steps.length > 0 && (
          <ul className="list-disc space-y-0.5 pl-5 text-muted-foreground">
            {ai.next_steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
