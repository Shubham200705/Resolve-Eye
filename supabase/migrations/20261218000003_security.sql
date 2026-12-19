-- =====================================================================
-- ResolveEye — access control (Row Level Security), grants, storage
-- =====================================================================

-- ---------- Internal functions are not callable from the API ----------
revoke execute on function public.notify(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.notify_admins(text, text, text) from public, anon, authenticated;
revoke execute on function public.log_audit(text, text, uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.set_complaint_status(uuid, public.complaint_status, uuid, text) from public, anon, authenticated;
revoke execute on function public.display_name(uuid) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_user_email_change() from public, anon, authenticated;

-- RPCs that require a signed-in user
revoke execute on function public.withdraw_complaint(uuid) from public, anon;
revoke execute on function public.reopen_complaint(uuid, text) from public, anon;
revoke execute on function public.submit_feedback(uuid, boolean, smallint, smallint, smallint, smallint, text) from public, anon;
revoke execute on function public.toggle_support(uuid) from public, anon;
revoke execute on function public.respond_to_complaint(uuid, text) from public, anon;
revoke execute on function public.update_complaint_status(uuid, public.complaint_status, text) from public, anon;
revoke execute on function public.admin_review_management(uuid, boolean) from public, anon;
revoke execute on function public.admin_set_role(uuid, public.user_role) from public, anon;
revoke execute on function public.admin_set_suspension(uuid, boolean, text) from public, anon;
revoke execute on function public.admin_moderate_complaint(uuid, text, text) from public, anon;
revoke execute on function public.admin_set_comment_hidden(uuid, boolean) from public, anon;
revoke execute on function public.admin_resolve_report(uuid, public.report_status) from public, anon;
revoke execute on function public.consume_ai_quota(text) from public, anon;
revoke execute on function public.request_management_access(text) from public, anon;

grant execute on function public.withdraw_complaint(uuid) to authenticated;
grant execute on function public.reopen_complaint(uuid, text) to authenticated;
grant execute on function public.submit_feedback(uuid, boolean, smallint, smallint, smallint, smallint, text) to authenticated;
grant execute on function public.toggle_support(uuid) to authenticated;
grant execute on function public.respond_to_complaint(uuid, text) to authenticated;
grant execute on function public.update_complaint_status(uuid, public.complaint_status, text) to authenticated;
grant execute on function public.admin_review_management(uuid, boolean) to authenticated;
grant execute on function public.admin_set_role(uuid, public.user_role) to authenticated;
grant execute on function public.admin_set_suspension(uuid, boolean, text) to authenticated;
grant execute on function public.admin_moderate_complaint(uuid, text, text) to authenticated;
grant execute on function public.admin_set_comment_hidden(uuid, boolean) to authenticated;
grant execute on function public.admin_resolve_report(uuid, public.report_status) to authenticated;
grant execute on function public.consume_ai_quota(text) to authenticated;
grant execute on function public.request_management_access(text) to authenticated;
grant execute on function public.get_place_score_facts(uuid[]) to anon, authenticated;
grant execute on function public.get_platform_stats() to anon, authenticated;

-- ---------- Anonymous visitors can only read ----------
revoke insert, update, delete, truncate on all tables in schema public from anon;

-- ---------- Enable RLS everywhere ----------
alter table public.profiles enable row level security;
alter table public.issue_categories enable row level security;
alter table public.places enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_evidence enable row level security;
alter table public.complaint_updates enable row level security;
alter table public.complaint_responses enable row level security;
alter table public.complaint_support enable row level security;
alter table public.complaint_comments enable row level security;
alter table public.complaint_ai_analysis enable row level security;
alter table public.feedback enable row level security;
alter table public.notifications enable row level security;
alter table public.content_reports enable row level security;
alter table public.audit_logs enable row level security;
alter table public.ai_usage enable row level security;

-- ---------- profiles ----------
create policy "profiles: read own, admin all, managers read their reporters"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_admin())
    or exists (
      select 1 from public.complaints c
      join public.places p on p.id = c.place_id
      where c.user_id = profiles.id and p.management_id = (select auth.uid())
    )
  );

create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------- issue_categories ----------
create policy "categories: anyone can read"
  on public.issue_categories for select to anon, authenticated using (true);
create policy "categories: admin insert"
  on public.issue_categories for insert to authenticated with check ((select public.is_admin()));
create policy "categories: admin update"
  on public.issue_categories for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- places ----------
create policy "places: approved are public; owners and admins see the rest"
  on public.places for select to anon, authenticated
  using (
    approval_status = 'approved'
    or management_id = (select auth.uid())
    or created_by = (select auth.uid())
    or (select public.is_admin())
  );
create policy "places: admins and approved managers can create"
  on public.places for insert to authenticated
  with check ((select public.is_admin()) or (select public.is_approved_manager()));
create policy "places: admins and assigned managers can update"
  on public.places for update to authenticated
  using ((select public.is_admin()) or (management_id = (select auth.uid()) and (select public.is_approved_manager())))
  with check ((select public.is_admin()) or (management_id = (select auth.uid()) and (select public.is_approved_manager())));
create policy "places: admins can delete"
  on public.places for delete to authenticated using ((select public.is_admin()));

-- ---------- complaints ----------
create policy "complaints: reporter, place manager, admin, or public"
  on public.complaints for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (is_public and status not in ('rejected', 'withdrawn'))
    or (select public.is_admin())
    or public.is_place_manager(place_id)
  );
create policy "complaints: active users create their own"
  on public.complaints for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_active_user()));
create policy "complaints: reporter edits before management acts"
  on public.complaints for update to authenticated
  using (user_id = (select auth.uid()) and status in ('reported', 'sent') and (select public.is_active_user()))
  with check (user_id = (select auth.uid()));

-- ---------- complaint_evidence (never public) ----------
create policy "evidence: reporter, place manager, admin"
  on public.complaint_evidence for select to authenticated
  using (exists (
    select 1 from public.complaints c
    where c.id = complaint_id
      and (c.user_id = (select auth.uid()) or (select public.is_admin()) or public.is_place_manager(c.place_id))
  ));
create policy "evidence: reporter adds to own active complaint"
  on public.complaint_evidence for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and (select public.is_active_user())
    and exists (
      select 1 from public.complaints c
      where c.id = complaint_id and c.user_id = (select auth.uid())
        and c.status not in ('closed', 'withdrawn', 'rejected')
    )
  );
create policy "evidence: reporter removes before management acts"
  on public.complaint_evidence for delete to authenticated
  using (
    uploaded_by = (select auth.uid())
    and exists (select 1 from public.complaints c where c.id = complaint_id and c.status in ('reported', 'sent'))
  );

-- ---------- timeline & responses ----------
create policy "updates: visible with complaint"
  on public.complaint_updates for select to anon, authenticated
  using (public.can_view_complaint(complaint_id));
create policy "responses: visible with complaint"
  on public.complaint_responses for select to anon, authenticated
  using (public.can_view_complaint(complaint_id));

-- ---------- support ----------
create policy "support: own rows"
  on public.complaint_support for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- ---------- comments ----------
create policy "comments: visible with complaint unless hidden"
  on public.complaint_comments for select to anon, authenticated
  using (
    public.can_view_complaint(complaint_id)
    and (not is_hidden or user_id = (select auth.uid()) or (select public.is_admin()))
  );
create policy "comments: active users comment on visible complaints"
  on public.complaint_comments for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.is_active_user())
    and public.can_view_complaint(complaint_id)
    and exists (select 1 from public.complaints c where c.id = complaint_id and c.status not in ('withdrawn', 'rejected'))
  );
create policy "comments: authors delete own"
  on public.complaint_comments for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------- AI analysis ----------
create policy "ai analysis: reporter, place manager, admin"
  on public.complaint_ai_analysis for select to authenticated
  using (exists (
    select 1 from public.complaints c
    where c.id = complaint_id
      and (c.user_id = (select auth.uid()) or (select public.is_admin()) or public.is_place_manager(c.place_id))
  ));
create policy "ai analysis: reporter stores suggestions for a new complaint"
  on public.complaint_ai_analysis for insert to authenticated
  with check (exists (
    select 1 from public.complaints c
    where c.id = complaint_id and c.user_id = (select auth.uid()) and c.created_at > now() - interval '1 hour'
  ));

-- ---------- feedback ----------
create policy "feedback: reporter, place manager, admin"
  on public.feedback for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or exists (select 1 from public.complaints c where c.id = complaint_id and public.is_place_manager(c.place_id))
  );

-- ---------- notifications ----------
create policy "notifications: own"
  on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: mark own read"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications: delete own"
  on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- content reports ----------
create policy "reports: reporter and admins read"
  on public.content_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()));
create policy "reports: active users report visible content"
  on public.content_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and (select public.is_active_user())
    and (
      (complaint_id is not null and public.can_view_complaint(complaint_id))
      or (comment_id is not null and exists (
        select 1 from public.complaint_comments cc
        where cc.id = comment_id and public.can_view_complaint(cc.complaint_id)
      ))
    )
  );

-- ---------- audit logs ----------
create policy "audit: admins read"
  on public.audit_logs for select to authenticated using ((select public.is_admin()));

-- ai_usage: no policies → no direct access (only consume_ai_quota()).

-- ---------- Realtime for in-app notifications ----------
alter publication supabase_realtime add table public.notifications;

-- =====================================================================
-- Storage
-- Free plan friendly limits: evidence ≤ 20 MB per file (images are
-- compressed in the browser first), place photos ≤ 3 MB.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('evidence', 'evidence', false, 20971520,
    array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']),
  ('place-images', 'place-images', true, 3145728,
    array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Evidence: path = <uploader uuid>/<complaint uuid>/<file>
create policy "evidence files: upload to own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'evidence'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_active_user())
  );

create policy "evidence files: reporter, place manager, admin can read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'evidence'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_admin())
      or exists (
        select 1 from public.complaint_evidence e
        join public.complaints c on c.id = e.complaint_id
        where e.storage_path = storage.objects.name and public.is_place_manager(c.place_id)
      )
    )
  );

create policy "evidence files: uploader can delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'evidence' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Place photos: path = <uploader uuid>/<file>
create policy "place images: admins and managers upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'place-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and ((select public.is_admin()) or (select public.is_approved_manager()))
  );

create policy "place images: uploader can delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'place-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
