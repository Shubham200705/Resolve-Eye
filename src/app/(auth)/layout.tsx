import { CircleCheck, Quote } from 'lucide-react';
import { Logo } from '@/components/brand/logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[25rem] animate-fade-up">{children}</div>
        </div>
        <p className="text-center text-xs text-muted-foreground">
          In an emergency, call <strong>112</strong>. ResolveEye is not an emergency service.
        </p>
      </div>
      <div className="relative hidden overflow-hidden bg-navy-900 lg:block">
        <div className="absolute inset-0 bg-dots opacity-25" />
        <div className="absolute -right-32 -top-32 size-[28rem] rounded-full bg-brand-600/40 blur-3xl" />
        <div className="absolute -bottom-40 -left-20 size-[26rem] rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="relative flex h-full flex-col justify-center px-14 xl:px-20">
          <h2 className="max-w-md text-4xl font-extrabold leading-tight tracking-tight text-white">
            Report it once. <span className="text-brand-300">Track it until it’s fixed.</span>
          </h2>
          <ul className="mt-8 space-y-4 text-slate-300">
            {[
              'Complaints go straight to the people who run the place',
              'A clear timeline and a notification at every step',
              'Your photos and videos stay private',
              'You confirm the fix — not the management',
            ].map((t) => (
              <li key={t} className="flex items-start gap-3">
                <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-400" /> {t}
              </li>
            ))}
          </ul>
          <figure className="mt-12 max-w-md rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
            <Quote className="size-6 text-brand-300" />
            <blockquote className="mt-3 text-slate-200">
              Normal review sites tell you how popular a place is. ResolveEye shows how well a place actually fixes problems.
            </blockquote>
            <figcaption className="mt-3 text-sm font-semibold text-slate-400">The ResolveEye Resolution Score</figcaption>
          </figure>
        </div>
      </div>
    </div>
  );
}
