import Link from 'next/link';
import {
  ArrowRight,
  BedDouble,
  Bell,
  Bot,
  Building2,
  Camera,
  Check,
  CircleCheck,
  ClipboardList,
  Gauge,
  HandHeart,
  LockKeyhole,
  MessageSquareReply,
  Search,
  ShieldCheck,
  Sparkles,
  Utensils,
  Wrench,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getPlatformStats } from '@/lib/data';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { formatDuration } from '@/lib/utils';


const STEPS = [
  { icon: ClipboardList, title: 'Report the problem', text: 'Choose the place, describe what happened and add photos or videos. Our AI helps you write it clearly.' },
  { icon: MessageSquareReply, title: 'Management responds', text: 'The complaint reaches the people who run the place instantly. They reply and update you inside ResolveEye.' },
  { icon: Wrench, title: 'Track every step', text: 'Follow a clear timeline — Reported, Sent, Responded, Being fixed, Resolved — with a notification at each change.' },
  { icon: CircleCheck, title: 'Confirm & rate', text: 'Only you can confirm it is actually fixed. Not solved? Reopen it. Your rating builds the place’s Resolution Score.' },
];

const FEATURES = [
  { icon: Bot, title: 'AI-assisted reporting', text: 'Gemini suggests the category, severity and a structured draft. You stay in control and edit everything.' },
  { icon: Camera, title: 'Private evidence', text: 'Photos and videos are stored privately and only visible to you, the place’s management and moderators.' },
  { icon: Bell, title: 'Live notifications', text: 'Get notified instantly when management replies, starts work or marks your complaint resolved.' },
  { icon: HandHeart, title: 'Community support', text: 'Facing the same issue? Support an existing complaint so management sees how many people are affected.' },
  { icon: Building2, title: 'Management dashboard', text: 'Places get an organised inbox with filters, status updates and response history — not scattered messages.' },
  { icon: ShieldCheck, title: 'Fair & moderated', text: 'One rating per complaint, moderated content and audit logs keep the platform trustworthy for everyone.' },
];

export default async function LandingPage() {
  const stats = isSupabaseConfigured ? await getPlatformStats() : null;
  const showStats = stats && stats.complaints > 0;

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-dots [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]" />
        <div className="absolute -top-40 left-1/2 h-[30rem] w-[60rem] -translate-x-1/2 rounded-full bg-brand-200/40 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.1fr_1fr] lg:px-8 lg:pb-28">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white px-3.5 py-1.5 text-xs font-bold text-brand-700 shadow-sm">
              <Sparkles className="size-3.5" /> For restaurants, hostels & PG accommodations
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight text-navy-900 sm:text-5xl lg:text-[3.6rem]">
              Problems deserve <span className="bg-gradient-to-r from-brand-600 to-emerald-500 bg-clip-text text-transparent">resolution</span>, not just reviews.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Report a problem with evidence, reach the people who can fix it, and track it step by step until it is actually resolved.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="h-13 px-7 text-base">
                <Link href="/report">
                  Report a problem <ArrowRight className="size-4.5" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-13 px-7 text-base">
                <Link href="/places">
                  <Search className="size-4.5" /> Explore places
                </Link>
              </Button>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-muted-foreground">
              {['Free for residents & customers', 'Evidence stays private', 'Track until resolved'].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-4 text-emerald-500" strokeWidth={3} /> {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Product illustration */}
          <div className="relative mx-auto w-full max-w-md animate-fade-up [animation-delay:120ms] lg:max-w-none" aria-hidden>
            <div className="absolute -inset-4 rotate-2 rounded-[2rem] bg-gradient-to-br from-brand-500/20 to-emerald-400/20 blur-xl" />
            <div className="relative rounded-3xl border border-border bg-white p-5 shadow-elevated sm:p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-muted-foreground">RE-2612-01024</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                  <span className="size-1.5 rounded-full bg-amber-500" /> Being fixed
                </span>
              </div>
              <p className="mt-3 text-lg font-bold text-navy-900">No water supply on 2nd floor since morning</p>
              <p className="mt-1 text-sm text-muted-foreground">Water Supply · High severity · Room 204</p>
              <div className="mt-5 grid grid-cols-5 gap-1">
                {['Reported', 'Sent', 'Responded', 'Fixing', 'Resolved'].map((s, i) => (
                  <div key={s} className="text-center">
                    <div className={`h-1.5 rounded-full ${i < 4 ? 'bg-brand-500' : 'bg-slate-200'}`} />
                    <span className={`mt-1.5 block text-[0.65rem] font-semibold ${i < 4 ? 'text-foreground' : 'text-muted-foreground'}`}>{s}</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 space-y-3">
                <div className="rounded-2xl rounded-tl-sm border border-violet-100 bg-violet-50/70 p-3.5 text-sm">
                  <p className="text-xs font-bold text-violet-700">Management · 25 min after reporting</p>
                  <p className="mt-1 text-foreground">Sorry for the trouble. The pump motor has failed — a technician is on the way.</p>
                </div>
                <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-3.5 text-sm">
                  <Bot className="size-5 shrink-0 text-emerald-600" />
                  <p className="text-emerald-900">
                    <strong>AI suggestion:</strong> Category “Water Supply”, severity High. You can edit before submitting.
                  </p>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-6 -left-4 hidden items-center gap-3 rounded-2xl border border-border bg-white px-4 py-3 shadow-elevated sm:flex">
              <Gauge className="size-8 text-emerald-500" />
              <div>
                <p className="text-xs font-semibold text-muted-foreground">Resolution Score</p>
                <p className="text-lg font-extrabold text-navy-900">
                  86<span className="text-sm text-muted-foreground">/100 · Excellent</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats or audience strip */}
      <section className="border-y border-border bg-slate-50/70">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 md:grid-cols-4 lg:px-8">
          {showStats ? (
            <>
              <Stat value={stats.places.toLocaleString('en-IN')} label="Places listed" />
              <Stat value={stats.complaints.toLocaleString('en-IN')} label="Problems reported" />
              <Stat value={stats.resolved.toLocaleString('en-IN')} label="Marked resolved" />
              <Stat value={formatDuration(stats.avg_resolution_hours)} label="Average time to fix" />
            </>
          ) : (
            [
              { icon: Utensils, label: 'Restaurants', text: 'Food quality & hygiene' },
              { icon: Building2, label: 'Hostels', text: 'Water, power & safety' },
              { icon: BedDouble, label: 'PG accommodations', text: 'Maintenance & facilities' },
              { icon: LockKeyhole, label: 'Private by default', text: 'Evidence never public' },
            ].map(({ icon: Icon, label, text }) => (
              <div key={label} className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-white text-brand-600 shadow-card">
                  <Icon className="size-5" />
                </span>
                <div>
                  <p className="font-bold text-navy-900">{label}</p>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle eyebrow="How it works" title="From complaint to confirmed fix" text="A clear, accountable process that everyone can follow — no lost messages, no forgotten phone calls." />
          <ol className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative rounded-2xl border border-border bg-white p-6 shadow-card">
                <span className="absolute right-5 top-5 text-4xl font-extrabold text-slate-100">0{i + 1}</span>
                <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/25">
                  <s.icon className="size-5.5" />
                </span>
                <h3 className="mt-5 text-lg font-bold text-navy-900">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Features */}
      <section className="bg-navy-900 py-20 text-white sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle dark eyebrow="Features" title="Everything needed to get problems fixed" text="Built for the people who face problems and the people responsible for fixing them." />
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition hover:bg-white/[0.07]">
                <f.icon className="size-6 text-brand-300" />
                <h3 className="mt-4 font-bold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Resolution score */}
      <section id="resolution-score" className="scroll-mt-20 py-20 sm:py-28">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <SectionTitle
              align="left"
              eyebrow="Resolution Score"
              title="We measure how places handle problems — not how popular they are"
              text="Every place earns a score from 0 to 100 calculated only from real complaint timings and verified feedback from the people who reported them."
            />
            <ul className="mt-8 space-y-3 text-sm text-muted-foreground">
              {[
                'Shown only after at least 5 rated complaints — no score from one or two reviews',
                'One rating per complaint, only by the person who reported it',
                'Ignored or slow complaints lower the score automatically',
                'Withdrawn and moderator-removed complaints never count',
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5">
                  <CircleCheck className="mt-0.5 size-4.5 shrink-0 text-emerald-500" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl border border-border bg-white p-6 shadow-elevated sm:p-8">
            {[
              { label: 'Resolution effectiveness', w: 40, text: 'Was the problem actually solved? Reopened complaints reduce it.' },
              { label: 'Resolution speed', w: 30, text: 'Time to fix compared with a target for each severity level.' },
              { label: 'Management responsiveness', w: 20, text: 'How quickly management first replied or acted.' },
              { label: 'Overall satisfaction', w: 10, text: 'How satisfied reporters were with the outcome.' },
            ].map((f) => (
              <div key={f.label} className="border-b border-border py-4 first:pt-0 last:border-0 last:pb-0">
                <div className="flex items-baseline justify-between">
                  <p className="font-bold text-navy-900">{f.label}</p>
                  <p className="text-2xl font-extrabold text-brand-600">{f.w}%</p>
                </div>
                <div className="mt-2 h-2 rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-emerald-400" style={{ width: `${f.w * 2.5}%` }} />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-20 sm:px-6 sm:pb-28 lg:px-8">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-navy-900 px-6 py-14 text-center text-white sm:px-12 sm:py-20">
          <div className="absolute inset-0 bg-dots opacity-30" />
          <div className="relative">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Facing a problem right now?</h2>
            <p className="mx-auto mt-4 max-w-xl text-brand-100">Report it in under two minutes. Manage a restaurant, hostel or PG? Register to receive and resolve complaints in one place.</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="h-12 bg-white text-brand-700 hover:bg-brand-50">
                <Link href="/signup">Create a free account</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 border-white/30 bg-white/10 text-white hover:bg-white/20">
                <Link href="/signup?role=management">I manage a place</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="text-center md:text-left">
      <p className="text-3xl font-extrabold tracking-tight text-navy-900">{value}</p>
      <p className="mt-1 text-sm font-medium text-muted-foreground">{label}</p>
    </div>
  );
}

function SectionTitle({ eyebrow, title, text, dark, align = 'center' }: { eyebrow: string; title: string; text: string; dark?: boolean; align?: 'center' | 'left' }) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-xl'}>
      <p className={`text-sm font-bold uppercase tracking-[0.14em] ${dark ? 'text-brand-300' : 'text-brand-600'}`}>{eyebrow}</p>
      <h2 className={`mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl ${dark ? 'text-white' : 'text-navy-900'}`}>{title}</h2>
      <p className={`mt-4 text-lg leading-relaxed ${dark ? 'text-slate-400' : 'text-muted-foreground'}`}>{text}</p>
    </div>
  );
}
