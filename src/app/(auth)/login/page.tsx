import type { Metadata } from 'next';
import Link from 'next/link';
import { LoginForm } from '@/components/auth/login-form';
import { firstParam } from '@/lib/utils';

export const metadata: Metadata = { title: 'Sign in' };

const NOTICES: Record<string, string> = {
  confirmed: 'Email confirmed. You can sign in now.',
  'password-updated': 'Password updated. Sign in with your new password.',
};
const ERRORS: Record<string, string> = {
  'link-expired': 'That link is invalid or has expired. Please try again.',
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const next = firstParam(sp.next);
  const notice = NOTICES[firstParam(sp.notice) ?? ''] ?? ERRORS[firstParam(sp.error) ?? ''];
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight text-navy-900">Welcome back</h1>
      <p className="mb-8 mt-2 text-muted-foreground">Sign in to report problems and track your complaints.</p>
      <LoginForm next={next} notice={notice} />
      <p className="mt-8 text-center text-sm text-muted-foreground">
        New to ResolveEye?{' '}
        <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : '/signup'} className="font-semibold text-brand-600 hover:underline">
          Create a free account
        </Link>
      </p>
    </>
  );
}
