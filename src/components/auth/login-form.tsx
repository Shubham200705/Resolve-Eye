'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { signIn } from '@/actions/auth';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/misc';
import { PasswordInput } from './password-input';

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[] | undefined>>({});

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    start(async () => {
      const res = await signIn({ email: fd.get('email'), password: fd.get('password') }, next);
      if (res && !res.ok) {
        setError(res.error);
        setFields(res.fieldErrors ?? {});
      }
    });
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label="Email address" htmlFor="email" error={fields.email}>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required aria-invalid={Boolean(fields.email)} />
      </Field>
      <Field label="Password" htmlFor="password" error={fields.password}>
        <PasswordInput id="password" name="password" autoComplete="current-password" placeholder="••••••••" required />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm font-semibold text-brand-600 hover:underline">
          Forgot password?
        </Link>
      </div>
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        Sign in
      </Button>
    </form>
  );
}
