'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { friendlyError } from '@/lib/errors';
import { fieldErrors, placeSchema } from '@/lib/validation';
import type { ActionResult } from '@/types';

const uuid = z.string().uuid();

function revalidateComplaint(id: string) {
  revalidatePath(`/manage/complaints/${id}`);
  revalidatePath('/manage/complaints');
  revalidatePath('/manage');
  revalidatePath(`/complaints/${id}`);
}

export async function respondToComplaint(complaintId: string, message: string): Promise<ActionResult> {
  if (!uuid.safeParse(complaintId).success) return { ok: false, error: 'Invalid complaint.' };
  const text = message.trim();
  if (text.length < 2) return { ok: false, error: 'Write a response first.' };
  if (text.length > 3000) return { ok: false, error: 'Response must be under 3000 characters.' };

  const supabase = await createClient();
  const { error } = await supabase.rpc('respond_to_complaint', { p_complaint: complaintId, p_message: text });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidateComplaint(complaintId);
  return { ok: true, message: 'Response sent. The reporter has been notified.' };
}

export async function updateComplaintStatus(
  complaintId: string,
  status: 'in_progress' | 'resolved',
  message: string,
): Promise<ActionResult> {
  if (!uuid.safeParse(complaintId).success) return { ok: false, error: 'Invalid complaint.' };
  if (!['in_progress', 'resolved'].includes(status)) return { ok: false, error: 'Invalid status.' };

  const supabase = await createClient();
  const { error } = await supabase.rpc('update_complaint_status', {
    p_complaint: complaintId,
    p_status: status,
    p_message: message.trim().slice(0, 2000) || null,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidateComplaint(complaintId);
  return {
    ok: true,
    message: status === 'resolved' ? 'Marked as resolved. The reporter will be asked to confirm.' : 'Status updated to “Being fixed”.',
  };
}

/** Create (management: goes to admin approval) or update a place. */
export async function savePlace(placeId: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = placeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Please fix the highlighted fields.', fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const supabase = await createClient();
  const row = {
    name: d.name,
    category: d.category,
    description: d.description,
    address: d.address,
    city: d.city,
    latitude: d.latitude,
    longitude: d.longitude,
    image_url: d.imageUrl ?? null,
    contact_phone: d.contactPhone ?? null,
    contact_email: d.contactEmail ?? null,
    show_contact: d.showContact,
  };

  const result = placeId
    ? await supabase.from('places').update(row).eq('id', placeId).select('id').maybeSingle()
    : await supabase.from('places').insert(row).select('id').single();

  if (result.error || !result.data) return { ok: false, error: friendlyError(result.error, 'The place could not be saved.') };
  revalidatePath('/manage/performance');
  revalidatePath('/places');
  revalidatePath(`/places/${result.data.id}`);
  revalidatePath('/admin/places');
  return { ok: true, data: { id: result.data.id }, message: placeId ? 'Place updated.' : 'Place saved.' };
}
