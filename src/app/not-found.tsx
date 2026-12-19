import Link from 'next/link';
import { Compass } from 'lucide-react';
import { LogoMark } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <LogoMark className="size-12" />
      <p className="mt-8 text-sm font-bold uppercase tracking-[0.14em] text-brand-600">404</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-navy-900">We couldn’t find that page</h1>
      <p className="mt-2 max-w-md text-muted-foreground">It may have been moved, or you may not have access to it.</p>
      <div className="mt-8 flex gap-3">
        <Button asChild>
          <Link href="/">Go home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/places"><Compass /> Explore places</Link>
        </Button>
      </div>
    </div>
  );
}
