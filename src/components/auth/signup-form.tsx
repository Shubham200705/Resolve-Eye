'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Building2, MailCheck, UserRound } from 'lucide-react';
import { signUp } from '@/actions/auth';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import { PasswordInput } from './password-input';
import { useRouter } from 'next/navigation';

export function SignupForm({ defaultManagement }: { defaultManagement: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mgmt, setMgmt] = useState(defaultManagement);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[] | undefined>>({});
  const [sentTo, setSentTo] = useState<string | null>(null);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const input = {
      fullName: fd.get('fullName'),
      email: fd.get('email'),
      phone: fd.get('phone'),
      password: fd.get('password'),
      confirmPassword: fd.get('confirmPassword'),
      wantsManagement: mgmt,
      organizationName: fd.get('organizationName') ?? undefined,
    };
    setError(null);
    start(async () => {
      const res = await signUp(input);
      if (!res.ok) {
        setError(res.error);
        setFields(res.fieldErrors ?? {});
        return;
      }
      if (res.data?.needsConfirmation) setSentTo(String(input.email));
      else router.push('/dashboard');
    });
  };

  if (sentTo) {
    return (
      <div className="text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
          <MailCheck className="size-8" />
        </div>
        <h2 className="mt-5 text-2xl font-extrabold text-navy-900">Check your inbox</h2>
        <p className="mt-2 text-muted-foreground">
          We sent a confirmation link to <strong className="text-foreground">{sentTo}</strong>. Open it to activate your account.
        </p>
        {mgmt && (
          <Alert tone="info" className="mt-6 text-left">
            After confirming, an administrator will review your management request. You’ll be notified once it’s approved.
          </Alert>
        )}
        <Button asChild variant="outline" className="mt-6">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1.5" role="radiogroup" aria-label="Account type">
        {[
          { value: false, label: 'Resident / customer', icon: UserRound },
          { value: true, label: 'I manage a place', icon: Building2 },
        ].map((o) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={mgmt === o.value}
            onClick={() => setMgmt(o.value)}
            className={cn(
              'flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition',
              mgmt === o.value ? 'bg-white text-navy-900 shadow-card' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <o.icon className="size-4" /> {o.label}
          </button>
        ))}
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      <Field label="Full name" htmlFor="fullName" error={fields.fullName}>
        <Input id="fullName" name="fullName" autoComplete="name" placeholder="Aarav Sharma" required />
      </Field>
      {mgmt && (
        <Field label="Place / business you manage" htmlFor="organizationName" error={fields.organizationName} hint="An administrator verifies management accounts before they can see complaints.">
          <Input id="organizationName" name="organizationName" placeholder="e.g. Green Valley PG, HSR Layout" />
        </Field>
      )}
      <Field label="Email address" htmlFor="email" error={fields.email}>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
      </Field>
      <Field label="Phone number" htmlFor="phone" optional error={fields.phone}>
        <Input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="+91 98765 43210" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Password" htmlFor="password" error={fields.password}>
          <PasswordInput id="password" name="password" autoComplete="new-password" required />
        </Field>
        <Field label="Confirm password" htmlFor="confirmPassword" error={fields.confirmPassword}>
          <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" required />
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">At least 8 characters, with a letter and a number.</p>
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {mgmt ? 'Request management account' : 'Create account'}
      </Button>
    </form>
  );
}
