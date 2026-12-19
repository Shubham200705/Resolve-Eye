import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ResetPasswordForm } from '@/components/auth/password-forms';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Choose a new password' };

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/forgot-password');
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight text-navy-900">Choose a new password</h1>
      <p className="mb-8 mt-2 text-muted-foreground">for {user.email}</p>
      <ResetPasswordForm />
    </>
  );
}
