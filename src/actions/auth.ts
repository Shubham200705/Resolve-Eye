'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { fieldErrors, loginSchema, passwordSchema, signupSchema } from '@/lib/validation';
import { homeFor } from '@/lib/auth';
import { safeRedirectPath } from '@/lib/utils';
import type { ActionResult, UserRole } from '@/types';

async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  const h = await headers();
  return h.get('origin') ?? `https://${h.get('host')}`;
}

export async function signUp(input: unknown): Promise<ActionResult<{ needsConfirmation: boolean }>> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Please fix the highlighted fields.', fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: d.email,
    password: d.password,
    options: {
      emailRedirectTo: `${await siteUrl()}/auth/confirm?next=/dashboard`,
      data: {
        full_name: d.fullName,
        phone: d.phone ?? null,
        wants_management: d.wantsManagement,
        organization_name: d.wantsManagement ? d.organizationName : null,
      },
    },
  });

  if (error) {
    if (/already registered|already exists/i.test(error.message)) {
      return { ok: false, error: 'An account with this email already exists. Try signing in.' };
    }
    if (/rate limit/i.test(error.message)) {
      return { ok: false, error: 'Too many sign-up attempts. Please wait a few minutes and try again.' };
    }
    return { ok: false, error: error.message };
  }

  // Supabase returns a user with no identities when the email is already taken.
  if (data.user && data.user.identities?.length === 0) {
    return { ok: false, error: 'An account with this email already exists. Try signing in.' };
  }

  const needsConfirmation = !data.session;
  if (!needsConfirmation) revalidatePath('/', 'layout');
  return { ok: true, data: { needsConfirmation } };
}

export async function signIn(input: unknown, next?: string): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Please fix the highlighted fields.', fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (/email not confirmed/i.test(error.message)) {
      return { ok: false, error: 'Please confirm your email first — check your inbox for the confirmation link.' };
    }
    return { ok: false, error: 'Incorrect email or password.' };
  }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', data.user.id).single();
  revalidatePath('/', 'layout');
  redirect(safeRedirectPath(next, homeFor((profile?.role as UserRole) ?? 'user')));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/');
}

export async function requestPasswordReset(email: string): Promise<ActionResult> {
  const parsed = loginSchema.shape.email.safeParse(email);
  if (!parsed.success) return { ok: false, error: 'Enter a valid email address.' };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${await siteUrl()}/auth/confirm?next=/reset-password`,
  });
  if (error && /rate limit/i.test(error.message)) {
    return { ok: false, error: 'Too many requests. Please wait a few minutes and try again.' };
  }
  // Same response whether or not the account exists (prevents account discovery).
  return { ok: true, message: 'If an account exists for this email, a reset link is on its way.' };
}

export async function updatePassword(password: string, confirm: string): Promise<ActionResult> {
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  if (password !== confirm) return { ok: false, error: 'Passwords do not match.' };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: 'Your reset link has expired. Please request a new one.' };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (/different from the old/i.test(error.message)) return { ok: false, error: 'Choose a password you have not used before.' };
    return { ok: false, error: error.message };
  }
  return { ok: true, message: 'Password updated.' };
}
