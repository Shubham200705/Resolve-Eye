'use client';

import Link from 'next/link';
import { LayoutDashboard, LogOut, UserRound, ChevronDown } from 'lucide-react';
import { signOut } from '@/actions/auth';
import { Avatar } from '@/components/ui/misc';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { UserRole } from '@/types';

const ROLE_LABEL: Record<UserRole, string> = { user: 'Member', management: 'Management', admin: 'Administrator' };

export function UserMenu({ name, email, role, home, compact }: { name: string; email: string; role: UserRole; home: string; compact?: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-full p-0.5 pr-1.5 transition hover:bg-muted data-[state=open]:bg-muted">
        <Avatar name={name} className="size-8" />
        {!compact && <span className="hidden max-w-32 truncate text-sm font-semibold text-foreground md:block">{name}</span>}
        <ChevronDown className="hidden size-4 text-muted-foreground md:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <p className="truncate text-sm font-bold text-foreground">{name}</p>
          <p className="truncate text-xs text-muted-foreground">{email}</p>
          <span className="mt-1.5 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-brand-700">
            {ROLE_LABEL[role]}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={home}>
            <LayoutDashboard /> Dashboard
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserRound /> Profile & settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()} className="text-red-600 [&_svg]:text-red-500">
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
