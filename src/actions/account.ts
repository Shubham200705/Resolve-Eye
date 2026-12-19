'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { friendlyError } from '@/lib/errors';
import { fieldErrors, phoneSchema } from '@/lib/validation';
import type { ActionResult } from '@/types';

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  phone: phoneSchema,
});

export async function updateProfile(input: unknown): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Please fix the highlighted fields.', fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };

  const { error } = await supabase
    .from('profiles')
    .update({ full_name: parsed.data.fullName, phone: parsed.data.phone ?? null })
    .eq('id', user.id);
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Profile saved.' };
}

export async function requestManagementAccess(organization: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('request_management_access', { p_organization: organization });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath('/profile');
  revalidatePath('/dashboard');
  return { ok: true, message: 'Request sent. An administrator will review it.' };
}

export async function markNotificationRead(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath('/notifications');
  return { ok: true };
}

export async function markAllNotificationsRead(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false);
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath('/', 'layout');
  return { ok: true, message: 'All caught up.' };
}

export async function deleteReadNotifications(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };
  const { error } = await supabase.from('notifications').delete().eq('user_id', user.id).eq('is_read', true);
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath('/notifications');
  return { ok: true, message: 'Read notifications cleared.' };
}
