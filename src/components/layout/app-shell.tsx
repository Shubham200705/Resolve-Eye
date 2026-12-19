'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  Bell,
  Bot,
  Building2,
  ChartColumn,
  ClipboardCheck,
  Compass,
  Inbox,
  LayoutDashboard,
  Megaphone,
  Menu,
  Plus,
  ShieldCheck,
  Tags,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types';
import type { NavIcon, NavSection } from './nav-config';
import { UserMenu } from './user-menu';
import { NotificationBell } from './notification-bell';

const ICONS: Record<NavIcon, typeof Bell> = {
  dashboard: LayoutDashboard,
  inbox: Inbox,
  compass: Compass,
  users: Users,
  bell: Bell,
  user: UserRound,
  bot: Bot,
  chart: ChartColumn,
  building: Building2,
  shield: ShieldCheck,
  tags: Tags,
  check: ClipboardCheck,
  megaphone: Megaphone,
};

interface ShellProps {
  nav: NavSection[];
  user: { id: string; name: string; email: string; role: UserRole };
  home: string;
  unread: number;
  badges?: Record<string, number>;
  children: React.ReactNode;
}

function SidebarContent({ nav, role, unread, badges, onNavigate }: { nav: NavSection[]; role: UserRole; unread: number; badges?: Record<string, number>; onNavigate?: () => void }) {
  const pathname = usePathname();
  const isActive = (href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo light href={nav[0]?.items[0]?.href ?? '/'} />
      </div>
      {role === 'user' && (
        <div className="px-4 pb-2 pt-3">
          <Button asChild className="h-11 w-full bg-brand-500 hover:bg-brand-400" onClick={onNavigate}>
            <Link href="/report">
              <Plus className="size-4.5" /> Report a problem
            </Link>
          </Button>
        </div>
      )}
      <nav className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Sidebar">
        {nav.map((section, i) => (
          <div key={i}>
            {section.title && <p className="mb-2 px-3 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-slate-500">{section.title}</p>}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = ICONS[item.icon];
                const active = isActive(item.href, item.exact);
                const count = item.href === '/notifications' ? unread : (badges?.[item.href] ?? 0);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition',
                        active ? 'bg-white/10 text-white shadow-inner shadow-white/5' : 'text-slate-400 hover:bg-white/5 hover:text-white',
                      )}
                    >
                      <Icon className={cn('size-4.5', active ? 'text-brand-300' : 'text-slate-500 group-hover:text-slate-300')} />
                      <span className="flex-1">{item.label}</span>
                      {count > 0 && (
                        <span className="min-w-5 rounded-full bg-brand-500 px-1.5 py-0.5 text-center text-[0.68rem] font-bold text-white">
                          {count > 99 ? '99+' : count}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="m-3 rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs leading-relaxed text-slate-400">
        <p className="font-semibold text-slate-200">Emergency?</p>
        Call <strong className="text-white">112</strong> for fire, medical or safety emergencies.
      </div>
    </div>
  );
}

export function AppShell({ nav, user, home, unread, badges, children }: ShellProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-68 bg-navy-900 lg:block">
        <SidebarContent nav={nav} role={user.role} unread={unread} badges={badges} />
      </aside>

      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-navy-950/60 data-[state=open]:animate-fade-in lg:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 w-72 bg-navy-900 shadow-2xl focus:outline-none lg:hidden">
            <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Main navigation</DialogPrimitive.Description>
            <SidebarContent nav={nav} role={user.role} unread={unread} badges={badges} onNavigate={() => setOpen(false)} />
            <DialogPrimitive.Close className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close menu">
              <X className="size-5" />
            </DialogPrimitive.Close>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-68">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-white/85 px-4 backdrop-blur-lg sm:px-6">
          <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </Button>
          <div className="lg:hidden">
            <Logo href={home} className="[&>span]:hidden sm:[&>span]:inline" />
          </div>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            {user.role === 'user' && (
              <Button asChild size="sm" className="hidden h-9 sm:inline-flex lg:hidden">
                <Link href="/report">
                  <Plus /> Report
                </Link>
              </Button>
            )}
            <NotificationBell userId={user.id} initialUnread={unread} />
            <UserMenu name={user.name} email={user.email} role={user.role} home={home} />
          </div>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          <div className="mx-auto w-full max-w-6xl animate-fade-up">{children}</div>
        </main>
      </div>
    </div>
  );
}
