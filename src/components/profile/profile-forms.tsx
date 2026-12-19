'use client';

import { useState, useTransition } from 'react';
import { Building2, KeyRound, Save } from 'lucide-react';
import { toast } from 'sonner';
import { requestManagementAccess, updateProfile } from '@/actions/account';
import { updatePassword } from '@/actions/auth';
import { PasswordInput } from '@/components/auth/password-input';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';

export function ProfileForm({ fullName, phone, email }: { fullName: string; phone: string | null; email: string }) {
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const r = await updateProfile({ fullName: fd.get('fullName'), phone: fd.get('phone') });
          if (r.ok) toast.success(r.message);
          else {
            toast.error(r.error);
            setErrors(r.fieldErrors ?? {});
          }
        });
      }}
    >
      <Field label="Full name" htmlFor="fullName" error={errors.fullName}>
        <Input id="fullName" name="fullName" defaultValue={fullName} maxLength={100} />
      </Field>
      <Field label="Phone" htmlFor="phone" optional error={errors.phone} hint="Shared only with the management of places you report.">
        <Input id="phone" name="phone" type="tel" defaultValue={phone ?? ''} />
      </Field>
      <Field label="Email" htmlFor="email" className="sm:col-span-2">
        <Input id="email" value={email} disabled readOnly />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" loading={pending}>
          {!pending && <Save />} Save profile
        </Button>
      </div>
    </form>
  );
}

export function ChangePasswordForm() {
  const [pending, start] = useTransition();
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        start(async () => {
          const r = await updatePassword(String(fd.get('password')), String(fd.get('confirm')));
          if (r.ok) {
            toast.success('Password changed.');
            form.reset();
          } else toast.error(r.error);
        });
      }}
    >
      <Field label="New password" htmlFor="password" hint="At least 8 characters, with a letter and a number.">
        <PasswordInput id="password" name="password" autoComplete="new-password" />
      </Field>
      <Field label="Confirm new password" htmlFor="confirm">
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" variant="outline" loading={pending}>
          {!pending && <KeyRound />} Change password
        </Button>
      </div>
    </form>
  );
}

export function RequestManagementForm() {
  const [org, setOrg] = useState('');
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Input value={org} onChange={(e) => setOrg(e.target.value)} placeholder="Name of the place you manage" maxLength={120} aria-label="Place name" />
      <Button
        variant="dark"
        loading={pending}
        disabled={org.trim().length < 2}
        onClick={() =>
          start(async () => {
            const r = await requestManagementAccess(org);
            if (r.ok) toast.success(r.message);
            else toast.error(r.error);
          })
        }
        className="shrink-0"
      >
        {!pending && <Building2 />} Request access
      </Button>
    </div>
  );
}
