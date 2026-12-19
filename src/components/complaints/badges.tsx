import {
  Building,
  CircleDot,
  Droplets,
  ShieldAlert,
  Sparkles,
  UserX,
  Utensils,
  Wrench,
  Zap,
  Bug,
  Wifi,
  Volume2,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { SEVERITY_META, STATUS_META } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { ComplaintStatus, IssueCategory, Severity } from '@/types';

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  utensils: Utensils,
  droplets: Droplets,
  zap: Zap,
  wrench: Wrench,
  'shield-alert': ShieldAlert,
  'user-x': UserX,
  building: Building,
  'circle-dot': CircleDot,
  bug: Bug,
  wifi: Wifi,
  'volume-2': Volume2,
};
export const CATEGORY_ICON_OPTIONS = Object.keys(CATEGORY_ICONS);

export function CategoryIcon({ icon, className }: { icon?: string | null; className?: string }) {
  const Icon = CATEGORY_ICONS[icon ?? ''] ?? CircleDot;
  return <Icon className={className} aria-hidden />;
}

export function StatusBadge({ status, className }: { status: ComplaintStatus; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <Badge className={cn(meta.className, className)} title={meta.description}>
      <span className={cn('size-1.5 rounded-full', status === 'closed' ? 'bg-white' : meta.dot)} />
      {meta.label}
    </Badge>
  );
}

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const meta = SEVERITY_META[severity];
  return (
    <Badge className={cn(meta.className, className)}>
      <span className={cn('size-1.5 rounded-full', meta.dot)} />
      {meta.label}
    </Badge>
  );
}

export function CategoryBadge({ category, slug, className }: { category?: IssueCategory; slug: string; className?: string }) {
  return (
    <Badge className={cn('bg-white text-slate-700', className)}>
      <CategoryIcon icon={category?.icon} className="size-3.5 text-brand-600" />
      {category?.label ?? slug.replace(/_/g, ' ')}
    </Badge>
  );
}
