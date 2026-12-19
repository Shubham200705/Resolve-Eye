'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  CircleAlert,
  Eye,
  EyeOff,
  LoaderCircle,
  MapPin,
  Search,
  Siren,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import { createComplaint } from '@/actions/complaints';
import { CategoryIcon, SeverityBadge } from '@/components/complaints/badges';
import { PLACE_ICONS } from '@/components/places/place-card';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { Checkbox, Field, Input, Textarea } from '@/components/ui/input';
import { Alert } from '@/components/ui/misc';
import { PLACE_CATEGORIES, PLACE_LABEL, SEVERITIES } from '@/lib/constants';
import { toAiImage, type PickedFile } from '@/lib/media';
import { cn } from '@/lib/utils';
import type { AiSuggestion, IssueCategory, Place, PlaceCategory, Severity } from '@/types';
import { EvidencePicker } from './evidence-picker';
import { uploadEvidence } from './upload-evidence';

type PlaceOption = Pick<Place, 'id' | 'name' | 'category' | 'city' | 'address'>;

interface Props {
  userId: string;
  places: PlaceOption[];
  categories: IssueCategory[];
  initialPlaceId?: string;
  aiEnabled: boolean;
  suspended: boolean;
}

const STEPS = ['Choose place', 'Describe problem', 'Review & submit'];

function localNow() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function ReportWizard({ userId, places, categories, initialPlaceId, aiEnabled, suspended }: Props) {
  const router = useRouter();
  const initialPlace = places.find((p) => p.id === initialPlaceId);
  const [step, setStep] = useState(initialPlace ? 1 : 0);

  // Place
  const [placeType, setPlaceType] = useState<PlaceCategory | 'all'>(initialPlace?.category ?? 'all');
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeId, setPlaceId] = useState(initialPlace?.id ?? '');

  // Details
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [severity, setSeverity] = useState<Severity>('medium');
  const [occurredAt, setOccurredAt] = useState(localNow());
  const [locationDetails, setLocationDetails] = useState('');
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [isPublic, setIsPublic] = useState(true);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  // AI
  const [ai, setAi] = useState<AiSuggestion | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Submit
  const [submitting, startSubmit] = useTransition();
  const [progress, setProgress] = useState<string | null>(null);

  const place = places.find((p) => p.id === placeId);
  const catMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.slug, c])), [categories]);

  // Draft handed over from the AI assistant page.
  useEffect(() => {
    const draft = sessionStorage.getItem('resolveeye:draft');
    if (draft) {
      sessionStorage.removeItem('resolveeye:draft');
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from sessionStorage
      setDescription(draft.slice(0, 5000));
      toast.info('Draft from the AI assistant added to the description.');
    }
  }, []);

  const filteredPlaces = useMemo(() => {
    const q = placeQuery.trim().toLowerCase();
    return places
      .filter((p) => placeType === 'all' || p.category === placeType)
      .filter((p) => !q || `${p.name} ${p.city} ${p.address}`.toLowerCase().includes(q))
      .slice(0, 50);
  }, [places, placeType, placeQuery]);

  const validateDetails = () => {
    const e: Record<string, string> = {};
    if (title.trim().length < 5) e.title = 'Give the problem a short title (at least 5 characters).';
    if (description.trim().length < 20) e.description = 'Describe what happened in at least 20 characters.';
    if (!category) e.category = 'Choose the category that fits best.';
    if (occurredAt && new Date(occurredAt).getTime() > Date.now() + 5 * 60_000) e.occurredAt = 'The date cannot be in the future.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const runAi = async () => {
    if (description.trim().length < 15) {
      setAiError('Write a sentence or two about the problem first, then ask the AI.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const images = await Promise.all(files.filter((f) => f.kind === 'image').slice(0, 3).map((f) => toAiImage(f.file)));
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, placeId: placeId || undefined, locationDetails, images }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'AI analysis failed.');
      setAi(json.suggestion);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : 'AI analysis failed. You can continue without it.');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAi = (fields: ('category' | 'severity' | 'title' | 'draft')[]) => {
    if (!ai) return;
    if (fields.includes('category') && catMap[ai.category]) setCategory(ai.category);
    if (fields.includes('severity')) setSeverity(ai.severity);
    if (fields.includes('title')) setTitle(ai.title.slice(0, 150));
    if (fields.includes('draft')) setDescription(ai.draft.slice(0, 5000));
    toast.success('Suggestion applied — review and edit as needed.');
  };

  const submit = () => {
    startSubmit(async () => {
      setProgress('Saving your complaint…');
      const res = await createComplaint({
        placeId,
        title,
        description,
        category,
        severity,
        locationDetails: locationDetails || undefined,
        occurredAt: occurredAt ? new Date(occurredAt).toISOString() : undefined,
        isPublic,
        ai: ai ? { category: ai.category, severity: ai.severity, summary: ai.summary, nextSteps: ai.nextSteps, model: ai.model } : null,
      });
      if (!res.ok) {
        setProgress(null);
        toast.error(res.error);
        if (res.fieldErrors) {
          setErrors(Object.fromEntries(Object.entries(res.fieldErrors).map(([k, v]) => [k, v?.[0]])));
          setStep(1);
        }
        return;
      }
      const { id } = res.data!;
      let query = 'submitted=1';
      if (files.length) {
        setProgress(`Uploading evidence (0/${files.length})…`);
        const up = await uploadEvidence(userId, id, files, (n) => setProgress(`Uploading evidence (${n}/${files.length})…`));
        if (up.failed) query += `&upload_failed=${up.failed}`;
      }
      files.forEach((f) => URL.revokeObjectURL(f.preview));
      router.push(`/complaints/${id}?${query}`);
    });
  };

  if (suspended) {
    return <Alert tone="danger" title="Your account is suspended">You cannot submit new complaints at the moment.</Alert>;
  }

  return (
    <div className="mx-auto max-w-3xl">
      {/* Stepper */}
      <ol className="mb-8 flex items-center gap-2" aria-label="Steps">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold transition',
                i < step ? 'bg-emerald-500 text-white' : i === step ? 'bg-brand-600 text-white ring-4 ring-brand-100' : 'bg-slate-100 text-slate-400',
              )}
            >
              {i < step ? <Check className="size-4" strokeWidth={3} /> : i + 1}
            </span>
            <span className={cn('hidden text-sm font-semibold sm:block', i === step ? 'text-foreground' : 'text-muted-foreground')}>{label}</span>
            {i < STEPS.length - 1 && <span className={cn('h-0.5 flex-1 rounded-full', i < step ? 'bg-emerald-400' : 'bg-slate-200')} />}
          </li>
        ))}
      </ol>

      {/* Step 1 — place */}
      {step === 0 && (
        <Card className="animate-fade-up">
          <CardBody className="space-y-5">
            <div>
              <h2 className="text-lg font-bold">Where did the problem happen?</h2>
              <p className="text-sm text-muted-foreground">Choose the restaurant, hostel or PG.</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[{ value: 'all' as const, label: 'All' }, ...PLACE_CATEGORIES.map((c) => ({ value: c.value, label: c.plural }))].map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setPlaceType(o.value)}
                  className={cn(
                    'rounded-xl border px-3 py-2.5 text-sm font-semibold transition',
                    placeType === o.value ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-border bg-white text-muted-foreground hover:border-slate-300',
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={placeQuery} onChange={(e) => setPlaceQuery(e.target.value)} placeholder="Search by name, area or city…" className="pl-10" aria-label="Search places" />
            </div>
            <div className="scrollbar-thin max-h-[24rem] space-y-2 overflow-y-auto pr-1" role="radiogroup" aria-label="Places">
              {filteredPlaces.map((p) => {
                const Icon = PLACE_ICONS[p.category];
                const selected = p.id === placeId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setPlaceId(p.id)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition',
                      selected ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600' : 'border-border bg-white hover:border-slate-300 hover:bg-slate-50',
                    )}
                  >
                    <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', selected ? 'bg-brand-600 text-white' : 'bg-muted text-muted-foreground')}>
                      <Icon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-foreground">{p.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {PLACE_LABEL[p.category]} · {p.address}, {p.city}
                      </span>
                    </span>
                    {selected && <Check className="size-5 text-brand-600" />}
                  </button>
                );
              })}
              {!filteredPlaces.length && (
                <p className="rounded-xl bg-muted p-6 text-center text-sm text-muted-foreground">
                  No places match. If your place isn’t listed yet, ask its management to register on ResolveEye.
                </p>
              )}
            </div>
            <div className="flex justify-end">
              <Button size="lg" disabled={!placeId} onClick={() => setStep(1)}>
                Continue <ArrowRight />
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Step 2 — details */}
      {step === 1 && (
        <div className="space-y-5 animate-fade-up">
          {place && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-white px-4 py-3 shadow-card">
              <p className="flex min-w-0 items-center gap-2 text-sm">
                <MapPin className="size-4 shrink-0 text-brand-600" />
                <span className="truncate">
                  <strong>{place.name}</strong> · {place.city}
                </span>
              </p>
              <Button variant="ghost" size="sm" onClick={() => setStep(0)}>
                Change
              </Button>
            </div>
          )}

          <Card>
            <CardBody className="space-y-5">
              <Field label="What happened?" htmlFor="description" error={errors.description} hint={`${description.length}/5000 · Include when it started, who is affected and anything you already tried.`}>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={5000}
                  rows={6}
                  placeholder="e.g. There has been no water supply on the 2nd floor since 6 am today. We could not bathe before work and the washing machine is not working either."
                  aria-invalid={Boolean(errors.description)}
                />
              </Field>

              <div>
                <p className="mb-2 text-sm font-semibold">Photos or videos <span className="font-normal text-muted-foreground">(optional, private)</span></p>
                <EvidencePicker files={files} onChange={setFiles} disabled={submitting} />
                <p className="mt-2 text-xs text-muted-foreground">Evidence is only visible to you, the place’s management and moderators. Photos are compressed and location data is removed.</p>
              </div>

              {/* AI assistant panel */}
              <div className="rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 to-white p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
                      <Sparkles className="size-5" />
                    </span>
                    <div>
                      <p className="font-bold text-navy-900">AI assistance</p>
                      <p className="text-sm text-muted-foreground">Suggests a category, severity and a clear complaint draft. You decide what to use.</p>
                    </div>
                  </div>
                  <Button variant="dark" onClick={runAi} loading={aiLoading} disabled={!aiEnabled || aiLoading} className="shrink-0">
                    {!aiLoading && <Wand2 />} {ai ? 'Analyse again' : 'Analyse with AI'}
                  </Button>
                </div>
                {!aiEnabled && <p className="mt-3 text-sm text-muted-foreground">AI is currently unavailable — fill in the details below yourself.</p>}
                {aiError && (
                  <p className="mt-3 flex items-start gap-2 text-sm font-medium text-red-700">
                    <CircleAlert className="mt-0.5 size-4 shrink-0" /> {aiError}
                  </p>
                )}
                {ai && (
                  <div className="mt-4 space-y-3 rounded-xl border border-border bg-white p-4 text-sm animate-fade-up">
                    {ai.isEmergency && (
                      <Alert tone="danger" icon={<Siren />} title="This may be an emergency">
                        If anyone is in danger, call <strong>112</strong> now. Don’t wait for a response here.
                      </Alert>
                    )}
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-brand-700">
                      <Bot className="size-3.5" /> Suggestions — please review
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-muted-foreground">Category:</span>
                      <strong>{catMap[ai.category]?.label ?? ai.category}</strong>
                      <span className="ml-2 text-muted-foreground">Severity:</span>
                      <SeverityBadge severity={ai.severity} />
                    </div>
                    <p>
                      <span className="text-muted-foreground">Title: </span>
                      <strong>{ai.title}</strong>
                    </p>
                    <p className="text-muted-foreground">{ai.summary}</p>
                    {ai.nextSteps.length > 0 && (
                      <div>
                        <p className="font-semibold">Recommended next steps</p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
                          {ai.nextSteps.map((s) => (
                            <li key={s}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <details className="rounded-lg bg-muted p-3">
                      <summary className="cursor-pointer font-semibold">Structured complaint draft</summary>
                      <p className="mt-2 whitespace-pre-line text-muted-foreground">{ai.draft}</p>
                    </details>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button size="sm" onClick={() => applyAi(['category', 'severity', 'title'])}>
                        Use category, severity & title
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => applyAi(['draft'])}>
                        Replace description with draft
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <Field label="Short title" htmlFor="title" error={errors.title}>
                <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} placeholder="e.g. No water supply on 2nd floor since morning" aria-invalid={Boolean(errors.title)} />
              </Field>

              <div>
                <p className="mb-2 text-sm font-semibold">Category</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {categories.map((c) => (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() => setCategory(c.slug)}
                      title={c.description ?? undefined}
                      className={cn(
                        'flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition',
                        category === c.slug ? 'border-brand-600 bg-brand-50 text-brand-800 ring-1 ring-brand-600' : 'border-border bg-white text-foreground hover:border-slate-300',
                      )}
                      aria-pressed={category === c.slug}
                    >
                      <CategoryIcon icon={c.icon} className={cn('size-4 shrink-0', category === c.slug ? 'text-brand-600' : 'text-muted-foreground')} />
                      {c.label}
                    </button>
                  ))}
                </div>
                {errors.category && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.category}</p>}
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold">How serious is it?</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SEVERITIES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() => setSeverity(s.value)}
                      aria-pressed={severity === s.value}
                      className={cn(
                        'rounded-xl border p-3 text-left transition',
                        severity === s.value ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600' : 'border-border bg-white hover:border-slate-300',
                      )}
                    >
                      <SeverityBadge severity={s.value} />
                      <span className="mt-1.5 block text-xs text-muted-foreground">{s.hint}</span>
                    </button>
                  ))}
                </div>
                {(severity === 'critical' || category === 'safety') && (
                  <Alert tone="danger" icon={<Siren />} className="mt-3">
                    For fire, gas leaks, electric shocks, violence or medical emergencies, call <strong>112</strong> immediately.
                  </Alert>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="When did it happen?" htmlFor="occurredAt" error={errors.occurredAt}>
                  <Input id="occurredAt" type="datetime-local" value={occurredAt} max={localNow()} onChange={(e) => setOccurredAt(e.target.value)} />
                </Field>
                <Field label="Where exactly?" htmlFor="location" optional hint="Room number, floor, table…">
                  <Input id="location" value={locationDetails} onChange={(e) => setLocationDetails(e.target.value)} maxLength={200} placeholder="e.g. Room 204, 2nd floor" />
                </Field>
              </div>
            </CardBody>
          </Card>

          <div className="flex justify-between">
            <Button variant="outline" size="lg" onClick={() => setStep(0)}>
              <ArrowLeft /> Back
            </Button>
            <Button size="lg" onClick={() => validateDetails() && setStep(2)}>
              Review <ArrowRight />
            </Button>
          </div>
        </div>
      )}

      {/* Step 3 — review */}
      {step === 2 && place && (
        <div className="space-y-5 animate-fade-up">
          <Card>
            <CardBody className="space-y-5">
              <div>
                <h2 className="text-lg font-bold">Check your complaint</h2>
                <p className="text-sm text-muted-foreground">This is exactly what management will receive.</p>
              </div>
              <dl className="divide-y divide-border rounded-xl border border-border">
                {[
                  ['Place', `${place.name} · ${PLACE_LABEL[place.category]}, ${place.city}`],
                  ['Title', title],
                  ['Category', catMap[category]?.label ?? category],
                  ['Severity', <SeverityBadge key="s" severity={severity} />],
                  ['When', occurredAt ? new Date(occurredAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Not specified'],
                  ['Where', locationDetails || 'Not specified'],
                  ['Evidence', files.length ? `${files.length} file${files.length > 1 ? 's' : ''}` : 'None'],
                  ['AI suggestions', ai ? 'Included for management as suggestions' : 'Not used'],
                ].map(([k, v]) => (
                  <div key={String(k)} className="grid gap-1 px-4 py-3 sm:grid-cols-[140px_1fr]">
                    <dt className="text-sm text-muted-foreground">{k}</dt>
                    <dd className="text-sm font-semibold text-foreground">{v}</dd>
                  </div>
                ))}
                <div className="px-4 py-3">
                  <dt className="text-sm text-muted-foreground">Description</dt>
                  <dd className="mt-1 whitespace-pre-line text-sm text-foreground">{description}</dd>
                </div>
              </dl>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-4 hover:bg-slate-50">
                <Checkbox checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="mt-0.5" />
                <span>
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    {isPublic ? <Eye className="size-4 text-brand-600" /> : <EyeOff className="size-4" />} Show in community (recommended)
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Others can see the title, description and status, and support it if they face the same problem. Your name and evidence are never shown.
                  </span>
                </span>
              </label>
            </CardBody>
          </Card>

          {progress && (
            <div className="flex items-center gap-3 rounded-xl bg-brand-50 p-4 text-sm font-semibold text-brand-800" role="status">
              <LoaderCircle className="size-5 animate-spin" /> {progress}
            </div>
          )}

          <div className="flex justify-between">
            <Button variant="outline" size="lg" onClick={() => setStep(1)} disabled={submitting}>
              <ArrowLeft /> Edit
            </Button>
            <Button size="lg" variant="success" onClick={submit} loading={submitting}>
              {!submitting && <Check />} Submit complaint
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
