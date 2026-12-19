import type { ComplaintStatus, PlaceCategory, Severity } from '@/types';

export const APP_NAME = 'ResolveEye';
export const APP_TAGLINE = 'Problems deserve resolution, not just reviews.';

export const PLACE_CATEGORIES: { value: PlaceCategory; label: string; plural: string }[] = [
  { value: 'restaurant', label: 'Restaurant', plural: 'Restaurants' },
  { value: 'hostel', label: 'Hostel', plural: 'Hostels' },
  { value: 'pg', label: 'PG Accommodation', plural: 'PGs' },
];

export const PLACE_LABEL: Record<PlaceCategory, string> = {
  restaurant: 'Restaurant',
  hostel: 'Hostel',
  pg: 'PG Accommodation',
};

export const SEVERITIES: { value: Severity; label: string; hint: string }[] = [
  { value: 'low', label: 'Low', hint: 'Minor inconvenience, can wait a few days' },
  { value: 'medium', label: 'Medium', hint: 'Affects daily routine, should be fixed soon' },
  { value: 'high', label: 'High', hint: 'Serious problem affecting many people or basic needs' },
  { value: 'critical', label: 'Critical', hint: 'Health or safety risk — needs immediate action' },
];

export const SEVERITY_META: Record<Severity, { label: string; className: string; dot: string }> = {
  low: { label: 'Low', className: 'bg-slate-100 text-slate-700 ring-slate-200', dot: 'bg-slate-400' },
  medium: { label: 'Medium', className: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-500' },
  high: { label: 'High', className: 'bg-orange-50 text-orange-800 ring-orange-200', dot: 'bg-orange-500' },
  critical: { label: 'Critical', className: 'bg-red-50 text-red-700 ring-red-200', dot: 'bg-red-600' },
};

export const STATUS_META: Record<
  ComplaintStatus,
  { label: string; description: string; className: string; dot: string }
> = {
  reported: {
    label: 'Reported',
    description: 'Complaint saved. Waiting for the place to be linked to its management.',
    className: 'bg-slate-100 text-slate-700 ring-slate-200',
    dot: 'bg-slate-500',
  },
  sent: {
    label: 'Sent to management',
    description: 'Management can now see this complaint.',
    className: 'bg-sky-50 text-sky-800 ring-sky-200',
    dot: 'bg-sky-500',
  },
  responded: {
    label: 'Management responded',
    description: 'Management has replied to the complaint.',
    className: 'bg-violet-50 text-violet-800 ring-violet-200',
    dot: 'bg-violet-500',
  },
  in_progress: {
    label: 'Being fixed',
    description: 'Management is working on the problem.',
    className: 'bg-amber-50 text-amber-800 ring-amber-200',
    dot: 'bg-amber-500',
  },
  resolved: {
    label: 'Resolved',
    description: 'Management says the problem is fixed. Waiting for the reporter to confirm.',
    className: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    dot: 'bg-emerald-500',
  },
  reopened: {
    label: 'Reopened',
    description: 'The reporter says the problem is not solved.',
    className: 'bg-rose-50 text-rose-700 ring-rose-200',
    dot: 'bg-rose-500',
  },
  closed: {
    label: 'Closed',
    description: 'The reporter confirmed the outcome and left feedback.',
    className: 'bg-emerald-600 text-white ring-emerald-600',
    dot: 'bg-emerald-600',
  },
  withdrawn: {
    label: 'Withdrawn',
    description: 'The reporter withdrew this complaint.',
    className: 'bg-slate-100 text-slate-500 ring-slate-200',
    dot: 'bg-slate-400',
  },
  rejected: {
    label: 'Removed',
    description: 'Removed by a moderator.',
    className: 'bg-red-50 text-red-700 ring-red-200',
    dot: 'bg-red-500',
  },
};

/** The five user-facing stages from the SRS, in order. */
export const PROGRESS_STEPS: { key: string; label: string; statuses: ComplaintStatus[] }[] = [
  { key: 'reported', label: 'Reported', statuses: ['reported'] },
  { key: 'sent', label: 'Sent', statuses: ['sent'] },
  { key: 'responded', label: 'Responded', statuses: ['responded', 'reopened'] },
  { key: 'in_progress', label: 'Being fixed', statuses: ['in_progress'] },
  { key: 'resolved', label: 'Resolved', statuses: ['resolved', 'closed'] },
];

export const OPEN_STATUSES: ComplaintStatus[] = ['reported', 'sent', 'responded', 'in_progress', 'reopened'];
export const PENDING_STATUSES: ComplaintStatus[] = ['reported', 'sent'];
export const ACTIVE_STATUSES: ComplaintStatus[] = ['responded', 'in_progress', 'reopened'];
export const DONE_STATUSES: ComplaintStatus[] = ['resolved', 'closed'];
/** Statuses that need an action from management. */
export const NEEDS_ACTION_STATUSES: ComplaintStatus[] = ['sent', 'reported', 'reopened'];

export const EVIDENCE_LIMITS = {
  maxFiles: 5,
  maxImageBytes: 8 * 1024 * 1024, // before compression
  maxVideoBytes: 20 * 1024 * 1024,
  imageTypes: ['image/jpeg', 'image/png', 'image/webp'],
  videoTypes: ['video/mp4', 'video/webm', 'video/quicktime'],
} as const;

export const SCORE_MIN_RATED = 5;
export const REOPEN_WINDOW_DAYS = 14;
export const MAX_REOPENS = 2;
export const PAGE_SIZE = 12;
