// Runs every migration against an in-process Postgres (PGlite) with a
// minimal stand-in for Supabase's auth/storage schemas, then exercises the
// complaint lifecycle and the security rules as different users.
//
//   npm run test:db
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..', 'migrations');

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;

  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
  $$;
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
  grant select on storage.buckets to anon, authenticated;

  create publication supabase_realtime;

  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

const db = new PGlite();
let passed = 0;
let failed = 0;

async function as(uid, sql, params = []) {
  await db.exec('reset role');
  if (uid === 'anon') {
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
    await db.exec('set role anon');
  } else if (uid) {
    await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]);
    await db.exec('set role authenticated');
  } else {
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec('reset role');
  }
}

function check(name, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.log(`  ✗ ${name} ${detail}`);
  }
}

async function expectError(name, fn, pattern) {
  try {
    await fn();
    check(name, false, '(expected an error, got none)');
  } catch (e) {
    check(name, !pattern || pattern.test(e.message), `(got: ${e.message})`);
  }
}

const U = {
  admin: '00000000-0000-4000-8000-00000000000a',
  manager: '00000000-0000-4000-8000-00000000000b',
  reporter: '00000000-0000-4000-8000-00000000000c',
  other: '00000000-0000-4000-8000-00000000000d',
  manager2: '00000000-0000-4000-8000-00000000000e',
};

async function main() {
  await db.exec(SUPABASE_STUB);
  for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(migrationsDir, file), 'utf8'));
    console.log(`applied ${file}`);
  }

  console.log('\nAccounts');
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'admin@x.test', '{"full_name":"Asha Admin"}')`, [U.admin]);
  // First admin is bootstrapped with SQL, exactly as documented in the README.
  await db.query(`update public.profiles set role = 'admin' where id = $1`, [U.admin]);
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values
    ($1, 'mgr@x.test', '{"full_name":"Ravi Kumar","wants_management":"true","organization_name":"Green Valley"}'),
    ($2, 'rep@x.test', '{"full_name":"Aarav Sharma","phone":"+91 98765 43210"}'),
    ($3, 'other@x.test', '{"full_name":"Neha"}'),
    ($4, 'mgr2@x.test', '{"full_name":"Other Manager","wants_management":"true"}')`,
    [U.manager, U.reporter, U.other, U.manager2]);

  const profiles = await db.query(`select id, role, management_status, phone from public.profiles order by email`);
  check('profiles created for every signup', profiles.rows.length === 5);
  check('management request is pending', profiles.rows.find((p) => p.id === U.manager).management_status === 'pending');
  const adminNotes = await db.query(`select count(*)::int n from public.notifications where user_id = $1`, [U.admin]);
  check('admin notified about management requests', adminNotes.rows[0].n === 2);

  await as(U.reporter, `update public.profiles set role = 'admin', full_name = 'Aarav S Sharma' where id = $1`, [U.reporter]);
  const rep = await db.query(`select role, full_name from public.profiles where id = $1`, [U.reporter]);
  check('user cannot escalate own role', rep.rows[0].role === 'user');
  check('user can edit own name', rep.rows[0].full_name === 'Aarav S Sharma');

  const seeOthers = await as(U.reporter, `select id from public.profiles`);
  check('user only sees own profile', seeOthers.rows.length === 1);

  await expectError('non-admin cannot approve management', () =>
    as(U.reporter, `select public.admin_review_management($1, true)`, [U.manager]), /Not authorised/);
  await as(U.admin, `select public.admin_review_management($1, true)`, [U.manager]);
  await as(U.admin, `select public.admin_review_management($1, true)`, [U.manager2]);
  const mgr = await db.query(`select role, management_status from public.profiles where id = $1`, [U.manager]);
  check('admin approval makes the user a manager', mgr.rows[0].role === 'management' && mgr.rows[0].management_status === 'approved');

  console.log('\nPlaces');
  const placeRes = await as(U.admin, `insert into public.places (name, category, address, city, approval_status)
    values ('Green Valley PG', 'pg', 'Sector 2, HSR Layout', 'Bengaluru', 'approved') returning id`);
  const placeId = placeRes.rows[0].id;
  const pending = await as(U.manager2, `insert into public.places (name, category, address, city, approval_status, management_id)
    values ('Sneaky Hostel', 'hostel', '1 Main Road', 'Pune', 'approved', $1) returning id, approval_status, management_id`, [U.admin]);
  check('manager-created place is forced to pending', pending.rows[0].approval_status === 'pending');
  check('manager-created place is assigned to its creator', pending.rows[0].management_id === U.manager2);
  await expectError('regular users cannot create places', () =>
    as(U.reporter, `insert into public.places (name, category, address, city) values ('X Place', 'pg', 'Some road', 'Delhi')`));
  const anonPlaces = await as('anon', `select id from public.places`);
  check('anonymous visitors see only approved places', anonPlaces.rows.length === 1);
  await expectError('complaints cannot be filed at unapproved places', () =>
    as(U.reporter, `insert into public.complaints (user_id, place_id, title, description, category, severity)
      values ($1, $2, 'Water problem', 'There is no water in the building today at all.', 'water_supply', 'high')`,
      [U.reporter, pending.rows[0].id]), /not accepting/);

  console.log('\nComplaint without a manager');
  const early = await as(U.reporter, `insert into public.complaints (user_id, place_id, title, description, category, severity)
    values ($1, $2, 'Broken geyser', 'The geyser on the second floor has not worked for two days.', 'maintenance', 'medium')
    returning id, status, complaint_number`, [U.reporter, placeId]);
  check('complaint with no manager stays "reported"', early.rows[0].status === 'reported');
  check('complaint number generated', /^RE-\d{4}-\d{5}$/.test(early.rows[0].complaint_number), early.rows[0].complaint_number);

  await as(U.admin, `update public.places set management_id = $1 where id = $2`, [U.manager, placeId]);
  const handed = await db.query(`select status from public.complaints where id = $1`, [early.rows[0].id]);
  check('assigning a manager sends waiting complaints', handed.rows[0].status === 'sent');

  console.log('\nComplaint lifecycle');
  const cRes = await as(U.reporter, `insert into public.complaints (user_id, place_id, title, description, category, severity, status, support_count)
    values ($1, $2, 'No water since morning', 'There has been no water supply in our PG since 6am today.', 'water_supply', 'high', 'closed', 999)
    returning id, status, support_count`, [U.reporter, placeId]);
  const cid = cRes.rows[0].id;
  check('new complaint goes straight to management', cRes.rows[0].status === 'sent');
  check('client cannot preset status or counters', cRes.rows[0].support_count === 0);

  const timeline = await db.query(`select new_status from public.complaint_updates where complaint_id = $1 order by created_at`, [cid]);
  check('timeline records reported → sent', timeline.rows.map((r) => r.new_status).join(',') === 'reported,sent');
  const mgrNote = await db.query(`select count(*)::int n from public.notifications where user_id = $1 and link like '%' || $2`, [U.manager, cid]);
  check('manager notified of the new complaint', mgrNote.rows[0].n === 1);

  await as(U.reporter, `update public.complaints set status = 'resolved', title = 'No water since 6am' where id = $1`, [cid]);
  const afterEdit = await db.query(`select status, title from public.complaints where id = $1`, [cid]);
  check('reporter cannot change status directly', afterEdit.rows[0].status === 'sent');
  check('reporter can edit content before management acts', afterEdit.rows[0].title === 'No water since 6am');

  await expectError('reporter cannot write timeline entries', () =>
    as(U.reporter, `insert into public.complaint_updates (complaint_id, new_status) values ($1, 'resolved')`, [cid]));
  await expectError('reporter cannot create notifications', () =>
    as(U.reporter, `select public.notify($1, 'x', 'y')`, [U.reporter]));

  console.log('\nCommunity support');
  const supported = await as(U.other, `select public.toggle_support($1) as on`, [cid]);
  check('another user can support a public complaint', supported.rows[0].on === true);
  const count1 = await db.query(`select support_count from public.complaints where id = $1`, [cid]);
  check('support count increments', count1.rows[0].support_count === 1);
  await expectError('support is unique per user (no direct insert)', () =>
    as(U.other, `insert into public.complaint_support (complaint_id, user_id) values ($1, $2)`, [cid, U.other]));
  await expectError('reporter cannot support own complaint', () =>
    as(U.reporter, `select public.toggle_support($1)`, [cid]), /own complaint/);

  const pubView = await as('anon', `select id from public.complaints where id = $1`, [cid]);
  check('public complaint visible to visitors', pubView.rows.length === 1);
  await as(U.reporter, `update public.complaints set is_public = false where id = $1`, [cid]);
  const privView = await as(U.other, `select id from public.complaints where id = $1`, [cid]);
  check('private complaint hidden from other users', privView.rows.length === 0);
  const mgrView = await as(U.manager, `select id from public.complaints where id = $1`, [cid]);
  check('private complaint visible to the place manager', mgrView.rows.length === 1);
  const mgr2View = await as(U.manager2, `select id from public.complaints where id = $1`, [cid]);
  check('other managers cannot see it', mgr2View.rows.length === 0);
  const reporterVisible = await as(U.manager, `select full_name from public.profiles where id = $1`, [U.reporter]);
  check('manager can see the reporter name', reporterVisible.rows.length === 1);

  console.log('\nManagement');
  await expectError('other manager cannot respond', () =>
    as(U.manager2, `select public.respond_to_complaint($1, 'Hello')`, [cid]), /not found/);
  await as(U.manager, `select public.respond_to_complaint($1, 'We have called the plumber.')`, [cid]);
  const responded = await db.query(`select status, first_response_at from public.complaints where id = $1`, [cid]);
  check('responding moves status to responded', responded.rows[0].status === 'responded');
  check('first response time recorded', responded.rows[0].first_response_at !== null);

  const lateEdit = await as(U.reporter, `update public.complaints set title = 'Changed after response' where id = $1 returning id`, [cid]);
  check('reporter cannot edit after management responds', lateEdit.rows.length === 0);
  await expectError('reporter cannot withdraw after response', () =>
    as(U.reporter, `select public.withdraw_complaint($1)`, [cid]), /before management/);

  await expectError('management cannot close complaints', () =>
    as(U.manager, `select public.update_complaint_status($1, 'closed')`, [cid]), /Being fixed/);
  await as(U.manager, `select public.update_complaint_status($1, 'in_progress')`, [cid]);
  await expectError('resolving requires an explanation', () =>
    as(U.manager, `select public.update_complaint_status($1, 'resolved', 'done')`, [cid]), /describe/);
  await expectError('feedback not allowed before resolution', () =>
    as(U.reporter, `select public.submit_feedback($1, true, 5::smallint, 5::smallint, 5::smallint, 5::smallint)`, [cid]), /after management/);
  await as(U.manager, `select public.update_complaint_status($1, 'resolved', 'Pump motor replaced, water is back.')`, [cid]);
  const resolved = await db.query(`select status, resolved_at from public.complaints where id = $1`, [cid]);
  check('status resolved with timestamp', resolved.rows[0].status === 'resolved' && resolved.rows[0].resolved_at);

  console.log('\nReopen & feedback');
  await expectError('other users cannot reopen', () =>
    as(U.other, `select public.reopen_complaint($1, 'Still no water here')`, [cid]), /not found/);
  await as(U.reporter, `select public.reopen_complaint($1, 'Water stopped again after an hour.')`, [cid]);
  const reopened = await db.query(`select status, reopen_count, resolved_at from public.complaints where id = $1`, [cid]);
  check('reopen sets status and count', reopened.rows[0].status === 'reopened' && reopened.rows[0].reopen_count === 1);
  await as(U.manager, `select public.update_complaint_status($1, 'resolved', 'Replaced the valve as well.')`, [cid]);
  await as(U.reporter, `select public.submit_feedback($1, true, 4::smallint, 3::smallint, 5::smallint, 4::smallint, 'Thanks')`, [cid]);
  const closed = await db.query(`select status, closed_at from public.complaints where id = $1`, [cid]);
  check('feedback closes the complaint', closed.rows[0].status === 'closed' && closed.rows[0].closed_at);
  await expectError('feedback only once', () =>
    as(U.reporter, `select public.submit_feedback($1, true, 5::smallint, 5::smallint, 5::smallint, 5::smallint)`, [cid]));
  await expectError('direct feedback insert blocked', () =>
    as(U.reporter, `insert into public.feedback (complaint_id, user_id, problem_solved, effectiveness_rating, speed_rating, responsiveness_rating, satisfaction_rating)
      values ($1, $2, true, 5, 5, 5, 5)`, [early.rows[0].id, U.reporter]));

  const facts = await as('anon', `select * from public.get_place_score_facts(array[$1]::uuid[])`, [placeId]);
  check('score facts available publicly', facts.rows.length === 2);
  check('score facts carry ratings', facts.rows.some((r) => r.effectiveness_rating === 4));
  check('score facts expose no identity', !('user_id' in facts.rows[0]));

  const fullTimeline = await db.query(`select new_status from public.complaint_updates where complaint_id = $1 order by created_at`, [cid]);
  check('full status history recorded',
    fullTimeline.rows.map((r) => r.new_status).join(',') === 'reported,sent,responded,in_progress,resolved,reopened,resolved,closed',
    fullTimeline.rows.map((r) => r.new_status).join(','));

  console.log('\nEvidence & storage');
  await expectError('evidence path must start with uploader id', () =>
    as(U.reporter, `insert into public.complaint_evidence (complaint_id, storage_path, file_name, file_type, mime_type, size_bytes, uploaded_by)
      values ($1, $2, 'a.jpg', 'image', 'image/jpeg', 1000, $3)`, [early.rows[0].id, `${U.other}/x/a.jpg`, U.reporter]), /Invalid evidence path/);
  const evPath = `${U.reporter}/${early.rows[0].id}/a.jpg`;
  await as(U.reporter, `insert into storage.objects (bucket_id, name) values ('evidence', $1)`, [evPath]);
  await as(U.reporter, `insert into public.complaint_evidence (complaint_id, storage_path, file_name, file_type, mime_type, size_bytes, uploaded_by)
      values ($1, $2, 'a.jpg', 'image', 'image/jpeg', 1000, $3)`, [early.rows[0].id, evPath, U.reporter]);
  await expectError('cannot upload into another user folder', () =>
    as(U.other, `insert into storage.objects (bucket_id, name) values ('evidence', $1)`, [`${U.reporter}/hack.jpg`]));
  const mgrFile = await as(U.manager, `select name from storage.objects where bucket_id = 'evidence'`);
  check('place manager can read evidence files', mgrFile.rows.length === 1);
  const otherFile = await as(U.other, `select name from storage.objects where bucket_id = 'evidence'`);
  check('other users cannot read evidence files', otherFile.rows.length === 0);
  const otherEv = await as(U.other, `select id from public.complaint_evidence`);
  check('evidence rows are private', otherEv.rows.length === 0);

  console.log('\nModeration');
  await as(U.other, `insert into public.complaint_comments (complaint_id, user_id, body) values ($1, $2, 'Same problem in my room')`, [early.rows[0].id, U.other]);
  const comment = await db.query(`select id, author_name from public.complaint_comments limit 1`);
  check('comment author shown as short name', comment.rows[0].author_name === 'Neha');
  await as(U.reporter, `insert into public.content_reports (reporter_id, comment_id, reason) values ($1, $2, 'This is spam content')`, [U.reporter, comment.rows[0].id]);
  await expectError('duplicate content reports blocked', () =>
    as(U.reporter, `insert into public.content_reports (reporter_id, comment_id, reason) values ($1, $2, 'Spam again please')`, [U.reporter, comment.rows[0].id]));
  await as(U.admin, `select public.admin_set_comment_hidden($1, true)`, [comment.rows[0].id]);
  const hidden = await as(U.reporter, `select id from public.complaint_comments`);
  check('hidden comments disappear for others', hidden.rows.length === 0);

  await as(U.admin, `select public.admin_moderate_complaint($1, 'reject', 'Duplicate of another report')`, [early.rows[0].id]);
  const rej = await as('anon', `select id from public.complaints where id = $1`, [early.rows[0].id]);
  check('rejected complaint hidden from public', rej.rows.length === 0);
  await as(U.admin, `select public.admin_moderate_complaint($1, 'restore')`, [early.rows[0].id]);
  const restored = await db.query(`select status from public.complaints where id = $1`, [early.rows[0].id]);
  check('restore returns previous status', restored.rows[0].status === 'sent', restored.rows[0].status);

  console.log('\nSuspension & limits');
  await as(U.admin, `select public.admin_set_suspension($1, true, 'Posting fake complaints')`, [U.other]);
  await expectError('suspended users cannot file complaints', () =>
    as(U.other, `insert into public.complaints (user_id, place_id, title, description, category, severity)
      values ($1, $2, 'Water problem', 'There is no water in the building today at all.', 'water_supply', 'high')`, [U.other, placeId]));
  await expectError('admins cannot suspend themselves', () =>
    as(U.admin, `select public.admin_set_suspension($1, true, 'testing self')`, [U.admin]), /own account/);

  for (let i = 0; i < 3; i++) {
    await as(U.reporter, `insert into public.complaints (user_id, place_id, title, description, category, severity)
      values ($1, $2, 'Problem number ${i}', 'Detailed description of the problem number ${i}.', 'other', 'low')`, [U.reporter, placeId]);
  }
  await expectError('complaint rate limit (5 per hour)', () =>
    as(U.reporter, `insert into public.complaints (user_id, place_id, title, description, category, severity)
      values ($1, $2, 'One too many', 'This should be blocked by the hourly limit.', 'other', 'low')`, [U.reporter, placeId]), /limit/);

  let allowed = 0;
  for (let i = 0; i < 22; i++) {
    const r = await as(U.reporter, `select public.consume_ai_quota('analyze') ok`);
    if (r.rows[0].ok) allowed++;
  }
  check('AI quota caps at 20 per hour', allowed === 20, `allowed=${allowed}`);
  await expectError('anon cannot use AI quota', () => as('anon', `select public.consume_ai_quota('analyze')`));

  const notesRead = await as(U.reporter, `update public.notifications set is_read = true, title = 'hacked' where user_id = $1 returning title`, [U.reporter]);
  check('users can mark notifications read but not rewrite them', notesRead.rows.every((r) => r.title !== 'hacked'));
  const audit = await as(U.admin, `select count(*)::int n from public.audit_logs`);
  check('audit log records management actions', audit.rows[0].n > 5);
  const auditDenied = await as(U.reporter, `select count(*)::int n from public.audit_logs`);
  check('audit log hidden from users', auditDenied.rows[0].n === 0);

  await as(U.reporter, `select public.request_management_access('Sunrise Restaurant')`);
  const req = await db.query(`select management_status, role from public.profiles where id = $1`, [U.reporter]);
  check('users can request management access later', req.rows[0].management_status === 'pending' && req.rows[0].role === 'user');
  await expectError('duplicate management request blocked', () =>
    as(U.reporter, `select public.request_management_access('Again')`), /not possible/);

  const stats = await as('anon', `select public.get_platform_stats() s`);
  check('platform stats available', stats.rows[0].s.places === 1);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
