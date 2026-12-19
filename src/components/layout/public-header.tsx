import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { getSession, homeFor } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { UserMenu } from './user-menu';
import { PublicMobileNav } from './public-mobile-nav';

const LINKS = [
  { href: '/places', label: 'Explore places' },
  { href: '/community', label: 'Community' },
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#resolution-score', label: 'Resolution Score' },
];

export async function PublicHeader() {
  const session = isSupabaseConfigured ? await getSession() : null;
  const home = session ? homeFor(session.profile.role) : '/dashboard';

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-white/85 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {session ? (
            <>
              <Button asChild size="sm" className="hidden h-9 sm:inline-flex">
                <Link href={home}>Go to dashboard</Link>
              </Button>
              <UserMenu name={session.profile.full_name} email={session.email} role={session.profile.role} home={home} compact />
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden h-9 sm:inline-flex">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm" className="h-9">
                <Link href="/signup">Get started</Link>
              </Button>
            </>
          )}
          <PublicMobileNav links={LINKS} signedIn={Boolean(session)} home={home} />
        </div>
      </div>
    </header>
  );
}
