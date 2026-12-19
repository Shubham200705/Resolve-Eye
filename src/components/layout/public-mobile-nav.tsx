'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Menu } from 'lucide-react';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export function PublicMobileNav({ links, signedIn, home }: { links: { href: string; label: string }[]; signedIn: boolean; home: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
          <Menu className="size-5" />
        </Button>
      </DialogTrigger>
      <DialogContent title="Menu" className="top-4 max-w-sm translate-y-0">
        <nav className="flex flex-col gap-1">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 font-semibold text-foreground hover:bg-muted">
              {l.label}
            </Link>
          ))}
          <div className="mt-3 grid gap-2 border-t pt-4">
            {signedIn ? (
              <Button asChild onClick={() => setOpen(false)}>
                <Link href={home}>Go to dashboard</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="outline" onClick={() => setOpen(false)}>
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild onClick={() => setOpen(false)}>
                  <Link href="/signup">Create free account</Link>
                </Button>
              </>
            )}
          </div>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
