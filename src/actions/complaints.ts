'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { friendlyError } from '@/lib/errors';
import { complaintEditSchema, complaintSchema, feedbackSchema, fieldErrors } from '@/lib/validation';
import { EVIDENCE_LIMITS } from '@/lib/constants';
import type { ActionResult } from '@/types';

async function currentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

const uuid = z.string().uuid();

export async function createComplaint(input: unknown): Promise<ActionResult<{ id: string; number: string }>> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };

  const parsed = complaintSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Please fix the highlighted fields.', fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;

  const { data, error } = await supabase
    .from('complaints')
    .insert({
      user_id: user.id,
      place_id: d.placeId,
      title: d.title,
      description: d.description,
      category: d.category,
      severity: d.severity,
      location_details: d.locationDetails,
      occurred_at: d.occurredAt,
      is_public: d.isPublic,
    })
    .select('id, complaint_number')
    .single();

  if (error || !data) return { ok: false, error: friendlyError(error, 'Your complaint could not be saved. Please try again.') };

  if (d.ai) {
    // Stored for management as a clearly-labelled suggestion. Failure here must not block the complaint.
    await supabase.from('complaint_ai_analysis').insert({
      complaint_id: data.id,
      suggested_category: d.ai.category,
      suggested_severity: d.ai.severity,
      summary: d.ai.summary,
      next_steps: d.ai.nextSteps,
      model: d.ai.model,
    });
  }

  revalidatePath('/dashboard');
  revalidatePath('/complaints');
  return { ok: true, data: { id: data.id, number: data.complaint_number } };
}

const evidenceSchema = z.object({
  complaintId: uuid,
  files: z
    .array(
      z.object({
        path: z.string().max(300),
        name: z.string().trim().min(1).max(200),
        mimeType: z.enum([...EVIDENCE_LIMITS.imageTypes, ...EVIDENCE_LIMITS.videoTypes]),
        size: z.number().int().positive().max(EVIDENCE_LIMITS.maxVideoBytes),
      }),
    )
    .min(1)
    .max(EVIDENCE_LIMITS.maxFiles),
});

/** Records files the browser already uploaded to the private evidence bucket. */
export async function attachEvidence(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };
  const parsed = evidenceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Invalid evidence files.' };
  const { complaintId, files } = parsed.data;

  const prefix = `${user.id}/${complaintId}/`;
  if (files.some((f) => !f.path.startsWith(prefix) || f.path.includes('..'))) {
    return { ok: false, error: 'Invalid evidence path.' };
  }

  const { error } = await supabase.from('complaint_evidence').insert(
    files.map((f) => ({
      complaint_id: complaintId,
      storage_path: f.path,
      file_name: f.name,
      file_type: f.mimeType.startsWith('video/') ? 'video' : 'image',
      mime_type: f.mimeType,
      size_bytes: f.size,
      uploaded_by: user.id,
    })),
  );
  if (error) {
    await supabase.storage.from('evidence').remove(files.map((f) => f.path));
    return { ok: false, error: friendlyError(error, 'Evidence could not be attached.') };
  }
  revalidatePath(`/complaints/${complaintId}`);
  return { ok: true };
}

export async function removeEvidence(evidenceId: string, complaintId: string): Promise<ActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };
  const { data, error } = await supabase
    .from('complaint_evidence')
    .delete()
    .eq('id', evidenceId)
    .eq('uploaded_by', user.id)
    .select('storage_path')
    .maybeSingle();
  if (error || !data) return { ok: false, error: friendlyError(error, 'Evidence can only be removed before management responds.') };
  await supabase.storage.from('evidence').remove([data.storage_path]);
  revalidatePath(`/complaints/${complaintId}`);
  return { ok: true };
}

export async function updateComplaint(id: string, input: unknown): Promise<ActionResult> {
  const { supabase, user } = await currentUser();
  if (!user || !uuid.safeParse(id).success) return { ok: false, error: 'Please sign in again.' };
  const parsed = complaintEditSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Please fix the highlighted fields.', fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;

  const { data, error } = await supabase
    .from('complaints')
    .update({
      title: d.title,
      description: d.description,
      category: d.category,
      severity: d.severity,
      location_details: d.locationDetails,
      is_public: d.isPublic,
    })
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id');
  if (error) return { ok: false, error: friendlyError(error) };
  if (!data?.length) return { ok: false, error: 'This complaint can no longer be edited because management has already acted on it.' };
  revalidatePath(`/complaints/${id}`);
  return { ok: true, message: 'Complaint updated.' };
}

async function rpc(name: string, args: Record<string, unknown>, paths: string[], success?: string): Promise<ActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };
  const { error } = await supabase.rpc(name, args);
  if (error) return { ok: false, error: friendlyError(error) };
  paths.forEach((p) => revalidatePath(p));
  return { ok: true, message: success };
}

export async function withdrawComplaint(id: string) {
  if (!uuid.safeParse(id).success) return { ok: false, error: 'Invalid complaint.' } as ActionResult;
  return rpc('withdraw_complaint', { p_complaint: id }, [`/complaints/${id}`, '/complaints', '/dashboard'], 'Complaint withdrawn.');
}

export async function reopenComplaint(id: string, reason: string) {
  if (!uuid.safeParse(id).success) return { ok: false, error: 'Invalid complaint.' } as ActionResult;
  return rpc('reopen_complaint', { p_complaint: id, p_reason: reason }, [`/complaints/${id}`, '/dashboard'], 'Complaint reopened. Management has been notified.');
}

export async function submitFeedback(input: unknown): Promise<ActionResult> {
  const parsed = feedbackSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Please answer every question.' };
  const d = parsed.data;
  return rpc(
    'submit_feedback',
    {
      p_complaint: d.complaintId,
      p_problem_solved: d.problemSolved,
      p_effectiveness: d.effectiveness,
      p_speed: d.speed,
      p_responsiveness: d.responsiveness,
      p_satisfaction: d.satisfaction,
      p_comments: d.comments ?? null,
    },
    [`/complaints/${d.complaintId}`, '/dashboard', '/places'],
    'Thank you! Your feedback helps calculate this place’s Resolution Score.',
  );
}

export async function toggleSupport(id: string): Promise<ActionResult<{ supported: boolean }>> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: 'Please sign in to support complaints.' };
  if (!uuid.safeParse(id).success) return { ok: false, error: 'Invalid complaint.' };
  const { data, error } = await supabase.rpc('toggle_support', { p_complaint: id });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath(`/complaints/${id}`);
  revalidatePath('/community');
  return { ok: true, data: { supported: Boolean(data) } };
}

const commentSchema = z.object({ complaintId: uuid, body: z.string().trim().min(2, 'Comment is too short').max(1000) });

export async function addComment(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: 'Please sign in to comment.' };
  const parsed = commentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const { error } = await supabase
    .from('complaint_comments')
    .insert({ complaint_id: parsed.data.complaintId, user_id: user.id, body: parsed.data.body });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath(`/complaints/${parsed.data.complaintId}`);
  revalidatePath(`/manage/complaints/${parsed.data.complaintId}`);
  return { ok: true };
}

export async function deleteComment(commentId: string, complaintId: string): Promise<ActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };
  const { error } = await supabase.from('complaint_comments').delete().eq('id', commentId).eq('user_id', user.id);
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath(`/complaints/${complaintId}`);
  return { ok: true };
}

const reportSchema = z
  .object({
    complaintId: uuid.optional(),
    commentId: uuid.optional(),
    reason: z.string().trim().min(5, 'Please describe the problem (at least 5 characters)').max(500),
  })
  .refine((d) => Boolean(d.complaintId) !== Boolean(d.commentId));

export async function reportContent(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: 'Please sign in to report content.' };
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid report.' };
  const { error } = await supabase.from('content_reports').insert({
    reporter_id: user.id,
    complaint_id: parsed.data.complaintId ?? null,
    comment_id: parsed.data.commentId ?? null,
    reason: parsed.data.reason,
  });
  if (error) {
    if (error.code === '23505') return { ok: false, error: 'You have already reported this.' };
    return { ok: false, error: friendlyError(error) };
  }
  return { ok: true, message: 'Thanks — a moderator will review it.' };
}
