import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Profile, UserRole } from '@/types';

export interface Session {
  userId: string;
  email: string;
  profile: Profile;
}

/** The signed-in user and profile, deduplicated per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  if (!profile) return null;
  return { userId: user.id, email: user.email ?? '', profile: profile as Profile };
});

export async function requireSession(next?: string): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(next ? `/login?next=${encodeURIComponent(next)}` : '/login');
  return session;
}

export async function requireRole(roles: UserRole[]): Promise<Session> {
  const session = await requireSession();
  if (!roles.includes(session.profile.role)) redirect('/dashboard');
  return session;
}

/** Home page for each role after sign-in. */
export function homeFor(role: UserRole) {
  if (role === 'admin') return '/admin';
  if (role === 'management') return '/manage';
  return '/dashboard';
}
