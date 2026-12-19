'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  const notConfigured = error.message?.includes('Supabase is not configured');
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center px-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
        <TriangleAlert className="size-7" />
      </span>
      <h1 className="mt-5 text-2xl font-extrabold tracking-tight">{notConfigured ? 'Setup required' : 'Something went wrong'}</h1>
      <p className="mt-2 max-w-md text-muted-foreground">
        {notConfigured
          ? 'Add your Supabase URL and anon key to .env.local (see .env.example) and restart the server.'
          : 'An unexpected error occurred. Please try again — if it keeps happening, contact support.'}
      </p>
      {error.digest && <p className="mt-2 font-mono text-xs text-muted-foreground">Ref: {error.digest}</p>}
      <div className="mt-6 flex gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/">Home</Link>
        </Button>
      </div>
    </div>
  );
}
