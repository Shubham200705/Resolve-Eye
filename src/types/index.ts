export type UserRole = 'user' | 'management' | 'admin';
export type ManagementStatus = 'none' | 'pending' | 'approved' | 'rejected';
export type PlaceCategory = 'restaurant' | 'hostel' | 'pg';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type Severity = 'low' | 'medium' | 'high' | 'critical';
export type ComplaintStatus =
  | 'reported'
  | 'sent'
  | 'responded'
  | 'in_progress'
  | 'resolved'
  | 'reopened'
  | 'closed'
  | 'withdrawn'
  | 'rejected';
export type ReportStatus = 'open' | 'actioned' | 'dismissed';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  management_status: ManagementStatus;
  organization_name: string | null;
  is_suspended: boolean;
  suspended_reason: string | null;
  created_at: string;
}

export interface IssueCategory {
  slug: string;
  label: string;
  description: string | null;
  icon: string;
  sort_order: number;
  is_active: boolean;
}

export interface Place {
  id: string;
  name: string;
  category: PlaceCategory;
  description: string | null;
  address: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  image_url: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  show_contact: boolean;
  management_id: string | null;
  approval_status: ApprovalStatus;
  created_by: string | null;
  created_at: string;
}

export interface Complaint {
  id: string;
  complaint_number: string;
  user_id: string;
  place_id: string;
  title: string;
  description: string;
  category: string;
  severity: Severity;
  status: ComplaintStatus;
  location_details: string | null;
  occurred_at: string | null;
  is_public: boolean;
  support_count: number;
  reopen_count: number;
  first_response_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  moderation_note: string | null;
  created_at: string;
  updated_at: string;
}

export type ComplaintWithPlace = Complaint & {
  place: Pick<Place, 'id' | 'name' | 'category' | 'city'> | null;
};

export interface ComplaintUpdate {
  id: string;
  complaint_id: string;
  updated_by: string | null;
  old_status: ComplaintStatus | null;
  new_status: ComplaintStatus;
  message: string | null;
  created_at: string;
}

export interface ComplaintResponse {
  id: string;
  complaint_id: string;
  management_id: string | null;
  response: string;
  created_at: string;
}

export interface Evidence {
  id: string;
  complaint_id: string;
  storage_path: string;
  file_name: string;
  file_type: 'image' | 'video';
  mime_type: string;
  size_bytes: number;
  uploaded_by: string;
  created_at: string;
  signed_url?: string | null;
}

export interface Comment {
  id: string;
  complaint_id: string;
  user_id: string;
  author_name: string;
  body: string;
  is_hidden: boolean;
  created_at: string;
}

export interface AiAnalysis {
  suggested_category: string | null;
  suggested_severity: Severity | null;
  summary: string | null;
  next_steps: string[];
  model: string | null;
  created_at: string;
}

export interface Feedback {
  id: string;
  complaint_id: string;
  problem_solved: boolean;
  effectiveness_rating: number;
  speed_rating: number;
  responsiveness_rating: number;
  satisfaction_rating: number;
  comments: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ScoreFact {
  place_id: string;
  severity: Severity;
  status: ComplaintStatus;
  created_at: string;
  first_response_at: string | null;
  resolved_at: string | null;
  reopen_count: number;
  problem_solved: boolean | null;
  effectiveness_rating: number | null;
  speed_rating: number | null;
  responsiveness_rating: number | null;
  satisfaction_rating: number | null;
}

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

export interface AiSuggestion {
  category: string;
  severity: Severity;
  title: string;
  summary: string;
  nextSteps: string[];
  draft: string;
  isEmergency: boolean;
  model: string;
}
