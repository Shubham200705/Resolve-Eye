# ResolveEye

ResolveEye is a platform for reporting and resolving problems at restaurants, hostels and PGs.
Residents and customers report problems with photo or video evidence. Gemini AI helps them describe the problem and rate its severity. The place's management responds and fixes it, and every place earns a public **Resolution Score** based on how well it handles complaints.

A single Next.js project holds both the UI and the backend (Server Actions, Route Handlers, Supabase Postgres with row-level security).
Everything runs on **free plans**: Supabase Free, the Gemini API free tier, Vercel Hobby, and OpenStreetMap for maps.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Actions, `src/proxy.ts`), React 19, TypeScript |
| Styling | Tailwind CSS v4, Radix primitives, lucide icons |
| Data / auth / files | Supabase: Postgres + RLS, Auth, Storage, Realtime (notifications) |
| AI | Google Gemini (`@google/genai`), called only on the server, with per-user quotas |
| Maps | OpenStreetMap embed (no API key needed) |

## Roles

- **User** reports complaints, tracks progress, supports others' complaints, confirms the fix and gives feedback, and can reopen a complaint within 14 days (up to 2 times).
- **Management** registers places (an admin approves them), responds to complaints, updates their status and resolves them.
- **Admin** approves management accounts and places, moderates complaints, comments and reports, and manages categories.

The complaint lifecycle is: Reported → Sent to management → Management responded → Being fixed → Resolved → Closed after feedback. A complaint can also be reopened, withdrawn or rejected.

## Local setup

1. **Install:** `npm install` (Node 20+).
2. **Create a Supabase project** (free plan). In the **SQL Editor**, paste and run [supabase/setup.sql](supabase/setup.sql) once. It creates the tables, functions, RLS policies, storage buckets and Realtime publication.
3. **Environment:** copy `.env.example` to `.env.local` and fill it in:

   | Variable | Where to find it | Exposed to browser? |
   | --- | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | yes |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon / publishable key | yes |
   | `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally, your domain in production | yes |
   | `GEMINI_API_KEY` | Google AI Studio (free tier) | **no** |
   | `GEMINI_MODEL` | optional, default `gemini-3.5-flash-lite` | no |
   | `SUPABASE_SECRET_KEY` | secret / service-role key. Used **only** by the seed script, never by the app | **no** |

   Never add `NEXT_PUBLIC_` to the Gemini or secret keys.
4. **Auth URLs:** in Supabase → Authentication → URL Configuration, set the Site URL to your `NEXT_PUBLIC_SITE_URL` and add `<site>/auth/confirm` to the Redirect URLs.
5. **Run:** `npm run dev`, then open http://localhost:3000.

### First admin

Sign up normally, then run this in the SQL Editor:

```sql
update public.profiles set role = 'admin' where email = 'you@example.com';
```

After that, admins promote other users from **Admin → Users**.

### Demo data (optional)

```bash
npm run seed:demo
```

The seed script needs `SUPABASE_SECRET_KEY` in `.env.local`. It creates realistic places in Bengaluru and Pune, plus 28 complaints that go through the real database functions and have spread-out timelines. As a result, three places have live Resolution Scores. All demo accounts use the password **`Resolve@2026`**:

| Role | Email |
| --- | --- |
| Admin | admin@example.com |
| Management | ravi.kumar@example.com, meera.nair@example.com, anil.desai@example.com |
| Resident | aarav.sharma@example.com, sneha.reddy@example.com, priya.iyer@example.com, … |
| Pending management request | deepak.joshi@example.com |

Running the script again is safe: it reuses existing accounts. Delete the demo users (all `@example.com` addresses) before going live.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint`, `npm run typecheck` | ESLint, TypeScript |
| `npm test` | Unit tests (Resolution Score) |
| `npm run test:db` | Runs every migration plus 72 RLS/business-rule checks in an in-memory Postgres (PGlite). No Supabase project is needed |

Schema changes go in a new file in `supabase/migrations/`. Then regenerate `supabase/setup.sql` by concatenating the migrations in order.

## Deploying to Vercel (Hobby)

1. Import the repository in Vercel. The framework is detected automatically.
2. Add the environment variables from the table above. Leave out `SUPABASE_SECRET_KEY`, because the app doesn't need it. Set `NEXT_PUBLIC_SITE_URL` to the Vercel domain.
3. Add `https://<your-domain>/auth/confirm` to the Supabase Redirect URLs.

## Free-tier notes

- **Uploads** go straight from the browser to Supabase Storage, so they never hit Vercel's 4.5 MB body limit.
  Images are compressed in the browser to at most 1600 px JPEG, and their EXIF/GPS data is removed.
  Videos are capped at 20 MB, and each complaint can have up to 5 files. This keeps usage well inside the 1 GB of free storage.
- **Gemini** is called only from the server. Each user is limited to 20 AI requests per hour and 60 per day, which the database enforces. If AI is unavailable, reporting still works and the AI step is skipped.
- **Spam limits:** each user can file 5 complaints per hour and 15 per day, and post 20 comments per hour.
- **Email:** Supabase's built-in email sender is heavily rate-limited (a few emails per hour). For real traffic, connect a free SMTP plan such as Resend or Brevo under Authentication → SMTP Settings.
- **Inactivity pause:** Supabase Free pauses projects after a week without activity. Open the dashboard to resume it.

## Security model

- RLS is enabled on every table. Every status change, response, feedback submission, moderation action and role change goes through `SECURITY DEFINER` database functions, and each of those functions checks the caller's permissions. Guard triggers block direct writes to protected columns.
- Evidence files are stored in a private bucket and served through short-lived signed URLs. Only the reporter, the place's manager and admins can see them.
- Anonymous visitors see only public complaint summaries and scores. They never see evidence files or personal profiles.

## Resolution Score

See [docs/RESOLUTION_SCORE.md](docs/RESOLUTION_SCORE.md).
