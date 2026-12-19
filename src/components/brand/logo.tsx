import Link from 'next/link';
import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-9', className)} aria-hidden>
      <rect width="32" height="32" rx="9" fill="#2f5bea" />
      <path d="M5.5 16c2.6-4.6 6.2-7 10.5-7s7.9 2.4 10.5 7c-2.6 4.6-6.2 7-10.5 7s-7.9-2.4-10.5-7Z" fill="#fff" />
      <circle cx="16" cy="16" r="4.2" fill="#0b1530" />
      <path d="m14.1 16 1.3 1.3 2.6-2.7" stroke="#34d399" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ href = '/', light = false, className }: { href?: string; light?: boolean; className?: string }) {
  return (
    <Link href={href} className={cn('group inline-flex items-center gap-2.5', className)} aria-label="ResolveEye home">
      <LogoMark className="transition-transform group-hover:scale-105" />
      <span className={cn('text-lg font-extrabold tracking-tight', light ? 'text-white' : 'text-navy-900')}>
        Resolve<span className={light ? 'text-brand-300' : 'text-brand-600'}>Eye</span>
      </span>
    </Link>
  );
}
