import 'server-only';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { computeResolutionScore, groupFactsByPlace, type ResolutionScore } from '@/lib/scoring';
import { PAGE_SIZE } from '@/lib/constants';
import type {
  AiAnalysis,
  Comment,
  Complaint,
  ComplaintResponse,
  ComplaintStatus,
  ComplaintUpdate,
  ComplaintWithPlace,
  Evidence,
  Feedback,
  IssueCategory,
  Notification,
  Place,
  PlaceCategory,
  Profile,
  ScoreFact,
  Severity,
} from '@/types';

/** Strip characters that have meaning inside PostgREST filter strings. */
export function searchTerm(q: string | undefined) {
  const clean = (q ?? '').replace(/[%,()*\\:."']/g, ' ').trim().slice(0, 80);
  return clean.length ? clean : null;
}

const PLACE_SUMMARY = 'id, name, category, city';
const COMPLAINT_WITH_PLACE = `*, place:places(${PLACE_SUMMARY})`;

// ---------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------
export const getCategories = cache(async (includeInactive = false): Promise<IssueCategory[]> => {
  const supabase = await createClient();
  let query = supabase.from('issue_categories').select('*').order('sort_order').order('label');
  if (!includeInactive) query = query.eq('is_active', true);
  const { data } = await query;
  return (data ?? []) as IssueCategory[];
});

export async function getCategoryMap() {
  const all = await getCategories(true);
  return Object.fromEntries(all.map((c) => [c.slug, c])) as Record<string, IssueCategory>;
}

// ---------------------------------------------------------------------
// Places & scores
// ---------------------------------------------------------------------
export async function getScores(placeIds: string[]): Promise<Record<string, ResolutionScore>> {
  if (!placeIds.length) return {};
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_place_score_facts', { p_place_ids: placeIds.slice(0, 100) });
  const grouped = groupFactsByPlace((data ?? []) as ScoreFact[]);
  const now = new Date();
  return Object.fromEntries(placeIds.map((id) => [id, computeResolutionScore(grouped.get(id) ?? [], now)]));
}

export async function getPlaces(opts: { q?: string; category?: PlaceCategory; city?: string; page?: number }) {
  const supabase = await createClient();
  const page = Math.max(1, opts.page ?? 1);
  let query = supabase
    .from('places')
    .select('*', { count: 'exact' })
    .eq('approval_status', 'approved')
    .order('name')
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const q = searchTerm(opts.q);
  if (q) query = query.or(`name.ilike.%${q}%,address.ilike.%${q}%,city.ilike.%${q}%`);
  if (opts.category) query = query.eq('category', opts.category);
  const city = searchTerm(opts.city);
  if (city) query = query.ilike('city', `%${city}%`);

  const { data, count } = await query;
  const places = (data ?? []) as Place[];
  const scores = await getScores(places.map((p) => p.id));
  return { places, scores, total: count ?? 0, page, pageCount: Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)) };
}

export async function getCities() {
  const supabase = await createClient();
  const { data } = await supabase.from('places').select('city').eq('approval_status', 'approved').limit(1000);
  return [...new Set((data ?? []).map((r) => r.city as string))].sort();
}

export const getPlace = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('places').select('*').eq('id', id).maybeSingle();
  return (data as Place | null) ?? null;
});

export async function getPublicComplaintsForPlace(placeId: string, limit = 10) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('complaints')
    .select('id, complaint_number, title, category, severity, status, support_count, created_at, resolved_at')
    .eq('place_id', placeId)
    .eq('is_public', true)
    .not('status', 'in', '(withdrawn,rejected)')
    .order('created_at', { ascending: false })
    .limit(limit);
  return (data ?? []) as Pick<
    Complaint,
    'id' | 'complaint_number' | 'title' | 'category' | 'severity' | 'status' | 'support_count' | 'created_at' | 'resolved_at'
  >[];
}

export async function getApprovedPlacesForSelect() {
  const supabase = await createClient();
  const { data } = await supabase
    .from('places')
    .select('id, name, category, city, address')
    .eq('approval_status', 'approved')
    .order('name')
    .limit(1000);
  return (data ?? []) as Pick<Place, 'id' | 'name' | 'category' | 'city' | 'address'>[];
}

// ---------------------------------------------------------------------
// Complaints
// ---------------------------------------------------------------------
export interface ComplaintDetail {
  complaint: Complaint;
  place: Place;
  updates: ComplaintUpdate[];
  responses: ComplaintResponse[];
  evidence: Evidence[];
  comments: Comment[];
  ai: AiAnalysis | null;
  feedback: Feedback | null;
  reporter: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone'> | null;
  hasSupported: boolean;
}

export async function getComplaintDetail(id: string, viewerId: string | null): Promise<ComplaintDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();

  const { data: complaint } = await supabase.from('complaints').select('*, place:places(*)').eq('id', id).maybeSingle();
  if (!complaint) return null;
  const { place, ...c } = complaint as Complaint & { place: Place };

  const [updates, responses, evidence, comments, ai, feedback, reporter, support] = await Promise.all([
    supabase.from('complaint_updates').select('*').eq('complaint_id', id).order('created_at'),
    supabase.from('complaint_responses').select('*').eq('complaint_id', id).order('created_at'),
    supabase.from('complaint_evidence').select('*').eq('complaint_id', id).order('created_at'),
    supabase.from('complaint_comments').select('*').eq('complaint_id', id).order('created_at'),
    supabase.from('complaint_ai_analysis').select('*').eq('complaint_id', id).maybeSingle(),
    supabase.from('feedback').select('*').eq('complaint_id', id).maybeSingle(),
    supabase.from('profiles').select('id, full_name, email, phone').eq('id', c.user_id).maybeSingle(),
    viewerId
      ? supabase.from('complaint_support').select('id').eq('complaint_id', id).eq('user_id', viewerId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  // Evidence is private: signed URLs are issued only if storage RLS allows this viewer.
  const evidenceRows = (evidence.data ?? []) as Evidence[];
  if (evidenceRows.length) {
    const { data: signed } = await supabase.storage
      .from('evidence')
      .createSignedUrls(evidenceRows.map((e) => e.storage_path), 60 * 60);
    const byPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
    evidenceRows.forEach((e) => (e.signed_url = byPath.get(e.storage_path) ?? null));
  }

  return {
    complaint: c as Complaint,
    place,
    updates: (updates.data ?? []) as ComplaintUpdate[],
    responses: (responses.data ?? []) as ComplaintResponse[],
    evidence: evidenceRows,
    comments: (comments.data ?? []) as Comment[],
    ai: (ai.data as AiAnalysis | null) ?? null,
    feedback: (feedback.data as Feedback | null) ?? null,
    reporter: (reporter.data as ComplaintDetail['reporter']) ?? null,
    hasSupported: Boolean(support.data),
  };
}

export interface ComplaintFilters {
  status?: ComplaintStatus[];
  category?: string;
  severity?: Severity;
  placeId?: string;
  q?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

function applyComplaintFilters<T>(query: T, f: ComplaintFilters): T {
  // The Supabase builder type is deeply generic; filters keep its shape.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q = query as any;
  if (f.status?.length) q = q.in('status', f.status);
  if (f.category) q = q.eq('category', f.category);
  if (f.severity) q = q.eq('severity', f.severity);
  if (f.placeId) q = q.eq('place_id', f.placeId);
  const term = searchTerm(f.q);
  if (term) q = q.or(`title.ilike.%${term}%,complaint_number.ilike.%${term}%`);
  if (f.from && !Number.isNaN(Date.parse(f.from))) q = q.gte('created_at', new Date(f.from).toISOString());
  if (f.to && !Number.isNaN(Date.parse(f.to))) {
    const end = new Date(f.to);
    end.setHours(23, 59, 59, 999);
    q = q.lte('created_at', end.toISOString());
  }
  return q as T;
}

export async function getMyComplaints(userId: string, filters: ComplaintFilters = {}) {
  const supabase = await createClient();
  const page = Math.max(1, filters.page ?? 1);
  const size = filters.pageSize ?? PAGE_SIZE;
  let query = supabase
    .from('complaints')
    .select(COMPLAINT_WITH_PLACE, { count: 'exact' })
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range((page - 1) * size, page * size - 1);
  query = applyComplaintFilters(query, filters);
  const { data, count } = await query;
  return {
    complaints: (data ?? []) as ComplaintWithPlace[],
    total: count ?? 0,
    page,
    pageCount: Math.max(1, Math.ceil((count ?? 0) / size)),
  };
}

export async function getStatusCounts(filter: { userId?: string; placeIds?: string[] }) {
  const supabase = await createClient();
  let query = supabase.from('complaints').select('status');
  if (filter.userId) query = query.eq('user_id', filter.userId);
  if (filter.placeIds) {
    if (!filter.placeIds.length) return {} as Partial<Record<ComplaintStatus, number>>;
    query = query.in('place_id', filter.placeIds);
  }
  const { data } = await query.limit(5000);
  const counts: Partial<Record<ComplaintStatus, number>> = {};
  for (const r of data ?? []) {
    const s = r.status as ComplaintStatus;
    counts[s] = (counts[s] ?? 0) + 1;
  }
  return counts;
}

export async function getPublicComplaints(filters: ComplaintFilters & { placeCategory?: PlaceCategory }) {
  const supabase = await createClient();
  const page = Math.max(1, filters.page ?? 1);
  const size = filters.pageSize ?? PAGE_SIZE;
  const placeJoin = filters.placeCategory ? `place:places!inner(${PLACE_SUMMARY})` : `place:places(${PLACE_SUMMARY})`;
  let query = supabase
    .from('complaints')
    .select(`*, ${placeJoin}`, { count: 'exact' })
    .eq('is_public', true)
    .not('status', 'in', '(withdrawn,rejected)')
    .order('created_at', { ascending: false })
    .range((page - 1) * size, page * size - 1);
  if (filters.placeCategory) query = query.eq('place.category', filters.placeCategory);
  query = applyComplaintFilters(query, filters);
  const { data, count } = await query;
  return {
    complaints: (data ?? []) as ComplaintWithPlace[],
    total: count ?? 0,
    page,
    pageCount: Math.max(1, Math.ceil((count ?? 0) / size)),
  };
}

// ---------------------------------------------------------------------
// Management
// ---------------------------------------------------------------------
export async function getManagedPlaces(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from('places').select('*').eq('management_id', userId).order('name');
  return (data ?? []) as Place[];
}

export async function getManagerComplaints(placeIds: string[], filters: ComplaintFilters = {}) {
  if (!placeIds.length) return { complaints: [], total: 0, page: 1, pageCount: 1 };
  const supabase = await createClient();
  const page = Math.max(1, filters.page ?? 1);
  const size = filters.pageSize ?? 15;
  let query = supabase
    .from('complaints')
    .select(COMPLAINT_WITH_PLACE, { count: 'exact' })
    .in('place_id', placeIds)
    .order('updated_at', { ascending: false })
    .range((page - 1) * size, page * size - 1);
  query = applyComplaintFilters(query, filters);
  const { data, count } = await query;
  return {
    complaints: (data ?? []) as ComplaintWithPlace[],
    total: count ?? 0,
    page,
    pageCount: Math.max(1, Math.ceil((count ?? 0) / size)),
  };
}

export async function getPlaceCategoryBreakdown(placeIds: string[]) {
  if (!placeIds.length) return [];
  const supabase = await createClient();
  const { data } = await supabase.from('complaints').select('category, place_id, created_at').in('place_id', placeIds).limit(5000);
  return (data ?? []) as { category: string; place_id: string; created_at: string }[];
}

export async function getPlaceFeedback(placeIds: string[], limit = 10) {
  if (!placeIds.length) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from('feedback')
    .select('*, complaint:complaints!inner(id, complaint_number, title, place_id)')
    .in('complaint.place_id', placeIds)
    .order('created_at', { ascending: false })
    .limit(limit);
  return (data ?? []) as (Feedback & { complaint: Pick<Complaint, 'id' | 'complaint_number' | 'title' | 'place_id'> })[];
}

// ---------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------
export async function getNotifications(userId: string, opts: { unreadOnly?: boolean; limit?: number } = {}) {
  const supabase = await createClient();
  let query = supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(opts.limit ?? 50);
  if (opts.unreadOnly) query = query.eq('is_read', false);
  const { data } = await query;
  return (data ?? []) as Notification[];
}

export const getUnreadCount = cache(async (userId: string) => {
  const supabase = await createClient();
  const { count } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  return count ?? 0;
});

// ---------------------------------------------------------------------
// Platform
// ---------------------------------------------------------------------
export async function getPlatformStats() {
  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc('get_platform_stats');
    return data as { places: number; complaints: number; resolved: number; avg_resolution_hours: number | null } | null;
  } catch {
    return null;
  }
}
