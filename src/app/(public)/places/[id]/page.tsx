import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BadgeCheck, ChevronRight, Clock, Mail, MapPin, MessageSquareWarning, Phone, ThumbsUp, Plus } from 'lucide-react';
import { PlaceImage, PLACE_ICONS } from '@/components/places/place-card';
import { PlaceMap } from '@/components/places/place-map';
import { ScoreBreakdown } from '@/components/places/score';
import { StatusBadge, SeverityBadge } from '@/components/complaints/badges';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Alert, EmptyState } from '@/components/ui/misc';
import { getCategoryMap, getPlace, getPublicComplaintsForPlace, getScores } from '@/lib/data';
import { PLACE_LABEL } from '@/lib/constants';
import { timeAgo } from '@/lib/utils';

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const place = await getPlace((await params).id);
  return { title: place?.name ?? 'Place not found', description: place?.description ?? undefined };
}

export default async function PlaceDetailsPage({ params }: { params: Params }) {
  const { id } = await params;
  const place = await getPlace(id);
  if (!place) notFound();

  const [scores, complaints, categories] = await Promise.all([getScores([place.id]), getPublicComplaintsForPlace(place.id), getCategoryMap()]);
  const score = scores[place.id]!;
  const Icon = PLACE_ICONS[place.category];
  const approved = place.approval_status === 'approved';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link href="/places" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All places
      </Link>

      {!approved && (
        <Alert tone="warning" className="mt-4" title={`This place is ${place.approval_status}`}>
          It is only visible to you and administrators until it is approved.
        </Alert>
      )}

      <div className="mt-5 overflow-hidden rounded-3xl border border-border bg-white shadow-card">
        <div className="relative h-56 sm:h-72">
          <PlaceImage place={place} />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-8">
            <div className="text-white">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
                <Icon className="size-3.5" /> {PLACE_LABEL[place.category]}
              </span>
              <h1 className="mt-3 flex items-center gap-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
                {place.name}
                {place.management_id && <BadgeCheck className="size-6 text-brand-300" aria-label="Management is on ResolveEye" />}
              </h1>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-200">
                <MapPin className="size-4" /> {place.address}, {place.city}
              </p>
            </div>
            {approved && (
              <Button asChild size="lg" className="shrink-0">
                <Link href={`/report?place=${place.id}`}>
                  <Plus className="size-4.5" /> Report a problem
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="About" />
            <CardBody className="space-y-5">
              <p className="whitespace-pre-line leading-relaxed text-muted-foreground">{place.description || 'No description provided yet.'}</p>
              {!place.management_id && approved && (
                <Alert tone="info" title="Management not yet on ResolveEye">
                  You can still report problems. They will be delivered as soon as the management account is linked.
                </Alert>
              )}
              {place.show_contact && (place.contact_phone || place.contact_email) && (
                <div className="flex flex-wrap gap-3">
                  {place.contact_phone && (
                    <a href={`tel:${place.contact_phone}`} className="inline-flex items-center gap-2 rounded-xl border border-border px-3.5 py-2 text-sm font-semibold hover:bg-muted">
                      <Phone className="size-4 text-brand-600" /> {place.contact_phone}
                    </a>
                  )}
                  {place.contact_email && (
                    <a href={`mailto:${place.contact_email}`} className="inline-flex items-center gap-2 rounded-xl border border-border px-3.5 py-2 text-sm font-semibold hover:bg-muted">
                      <Mail className="size-4 text-brand-600" /> {place.contact_email}
                    </a>
                  )}
                </div>
              )}
              <PlaceMap lat={place.latitude} lng={place.longitude} name={place.name} address={`${place.address}, ${place.city}`} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Public complaints"
              description="Recent problems reported here. Reporter identities and evidence are never shown publicly."
              icon={<MessageSquareWarning />}
            />
            {complaints.length ? (
              <ul className="divide-y divide-border">
                {complaints.map((c) => (
                  <li key={c.id}>
                    <Link href={`/complaints/${c.id}`} className="group flex items-center gap-3 px-5 py-4 transition hover:bg-slate-50 sm:px-6">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={c.status} />
                          <SeverityBadge severity={c.severity} />
                        </div>
                        <p className="mt-1.5 truncate font-semibold text-foreground group-hover:text-brand-700">{c.title}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                          <span>{categories[c.category]?.label ?? c.category}</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3" /> {timeAgo(c.created_at)}
                          </span>
                          {c.support_count > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <ThumbsUp className="size-3" /> {c.support_count} affected
                            </span>
                          )}
                        </p>
                      </div>
                      <ChevronRight className="size-4 text-slate-300 group-hover:text-brand-500" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={<MessageSquareWarning />} title="No public complaints" description="Nobody has publicly reported a problem here yet." />
            )}
          </Card>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardHeader title="Resolution Score" description="How well this place resolves reported problems" />
            <CardBody>
              <ScoreBreakdown score={score} />
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}
