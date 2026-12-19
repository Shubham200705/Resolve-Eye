import type { Metadata } from 'next';
import Link from 'next/link';
import { SignupForm } from '@/components/auth/signup-form';
import { firstParam } from '@/lib/utils';

export const metadata: Metadata = { title: 'Create account' };

export default async function SignupPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight text-navy-900">Create your account</h1>
      <p className="mb-7 mt-2 text-muted-foreground">Free for residents and customers. Takes less than a minute.</p>
      <SignupForm defaultManagement={firstParam(sp.role) === 'management'} />
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-brand-600 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
