'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { friendlyError } from '@/lib/errors';
import { categorySchema, fieldErrors } from '@/lib/validation';
import type { ActionResult, ApprovalStatus, ReportStatus, UserRole } from '@/types';

const uuid = z.string().uuid();

async function adminRpc(name: string, args: Record<string, unknown>, paths: string[], message: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(name, args);
  if (error) return { ok: false, error: friendlyError(error) };
  paths.forEach((p) => revalidatePath(p));
  return { ok: true, message };
}

export async function reviewManagement(userId: string, approve: boolean) {
  if (!uuid.safeParse(userId).success) return { ok: false, error: 'Invalid user.' } as ActionResult;
  return adminRpc('admin_review_management', { p_user: userId, p_approve: approve }, ['/admin/approvals', '/admin/users', '/admin'],
    approve ? 'Management account approved.' : 'Request declined.');
}

export async function setUserRole(userId: string, role: UserRole) {
  if (!uuid.safeParse(userId).success || !['user', 'management', 'admin'].includes(role)) {
    return { ok: false, error: 'Invalid request.' } as ActionResult;
  }
  return adminRpc('admin_set_role', { p_user: userId, p_role: role }, ['/admin/users'], 'Role updated.');
}

export async function setSuspension(userId: string, suspend: boolean, reason: string) {
  if (!uuid.safeParse(userId).success) return { ok: false, error: 'Invalid user.' } as ActionResult;
  return adminRpc('admin_set_suspension', { p_user: userId, p_suspend: suspend, p_reason: reason || null }, ['/admin/users'],
    suspend ? 'Account suspended.' : 'Account reinstated.');
}

export async function moderateComplaint(complaintId: string, action: 'reject' | 'restore', note: string) {
  if (!uuid.safeParse(complaintId).success) return { ok: false, error: 'Invalid complaint.' } as ActionResult;
  return adminRpc('admin_moderate_complaint', { p_complaint: complaintId, p_action: action, p_note: note || null },
    ['/admin/moderation', `/complaints/${complaintId}`], action === 'reject' ? 'Complaint removed.' : 'Complaint restored.');
}

export async function setCommentHidden(commentId: string, hidden: boolean, complaintId?: string) {
  if (!uuid.safeParse(commentId).success) return { ok: false, error: 'Invalid comment.' } as ActionResult;
  return adminRpc('admin_set_comment_hidden', { p_comment: commentId, p_hidden: hidden },
    ['/admin/moderation', ...(complaintId ? [`/complaints/${complaintId}`] : [])], hidden ? 'Comment hidden.' : 'Comment visible again.');
}

export async function resolveReport(reportId: string, status: Exclude<ReportStatus, 'open'>) {
  if (!uuid.safeParse(reportId).success) return { ok: false, error: 'Invalid report.' } as ActionResult;
  return adminRpc('admin_resolve_report', { p_report: reportId, p_status: status }, ['/admin/moderation', '/admin'], 'Report closed.');
}

export async function reviewPlace(placeId: string, status: ApprovalStatus): Promise<ActionResult> {
  if (!uuid.safeParse(placeId).success) return { ok: false, error: 'Invalid place.' };
  const supabase = await createClient();
  const { data, error } = await supabase.from('places').update({ approval_status: status }).eq('id', placeId).select('id');
  if (error) return { ok: false, error: friendlyError(error) };
  if (!data?.length) return { ok: false, error: 'You do not have permission to do that.' };
  revalidatePath('/admin/places');
  revalidatePath('/places');
  return { ok: true, message: `Place ${status}.` };
}

export async function assignManager(placeId: string, managerId: string | null): Promise<ActionResult> {
  if (!uuid.safeParse(placeId).success || (managerId && !uuid.safeParse(managerId).success)) {
    return { ok: false, error: 'Invalid request.' };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from('places').update({ management_id: managerId }).eq('id', placeId).select('id');
  if (error) return { ok: false, error: friendlyError(error) };
  if (!data?.length) return { ok: false, error: 'You do not have permission to do that.' };
  revalidatePath('/admin/places');
  return { ok: true, message: managerId ? 'Manager assigned. Waiting complaints were sent to them.' : 'Manager removed.' };
}

export async function deletePlace(placeId: string): Promise<ActionResult> {
  if (!uuid.safeParse(placeId).success) return { ok: false, error: 'Invalid place.' };
  const supabase = await createClient();
  const { error } = await supabase.from('places').delete().eq('id', placeId);
  if (error) {
    if (error.code === '23503') return { ok: false, error: 'This place has complaints and cannot be deleted. Reject it instead to hide it.' };
    return { ok: false, error: friendlyError(error) };
  }
  revalidatePath('/admin/places');
  return { ok: true, message: 'Place deleted.' };
}

export async function saveCategory(input: unknown, isNew: boolean): Promise<ActionResult> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Please fix the highlighted fields.', fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const supabase = await createClient();
  const row = { label: d.label, description: d.description, icon: d.icon, sort_order: d.sortOrder };
  const { error } = isNew
    ? await supabase.from('issue_categories').insert({ slug: d.slug, ...row })
    : await supabase.from('issue_categories').update(row).eq('slug', d.slug);
  if (error) {
    if (error.code === '23505') return { ok: false, error: 'A category with this ID already exists.' };
    return { ok: false, error: friendlyError(error) };
  }
  revalidatePath('/admin/categories');
  return { ok: true, message: isNew ? 'Category added.' : 'Category updated.' };
}

export async function setCategoryActive(slug: string, active: boolean): Promise<ActionResult> {
  if (slug === 'other' && !active) return { ok: false, error: 'The “Other” category is required.' };
  const supabase = await createClient();
  const { error } = await supabase.from('issue_categories').update({ is_active: active }).eq('slug', slug);
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath('/admin/categories');
  return { ok: true, message: active ? 'Category enabled.' : 'Category disabled.' };
}
