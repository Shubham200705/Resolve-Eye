import Link from 'next/link';
import { ChevronRight, MapPin, ThumbsUp } from 'lucide-react';
import type { ComplaintWithPlace, IssueCategory } from '@/types';
import { CategoryIcon, SeverityBadge, StatusBadge } from './badges';
import { timeAgo } from '@/lib/utils';

export function ComplaintRow({
  complaint,
  categories,
  href,
  showPlace = true,
}: {
  complaint: ComplaintWithPlace;
  categories: Record<string, IssueCategory>;
  href?: string;
  showPlace?: boolean;
}) {
  const cat = categories[complaint.category];
  return (
    <Link
      href={href ?? `/complaints/${complaint.id}`}
      className="group flex items-center gap-4 px-5 py-4 transition hover:bg-slate-50/80 sm:px-6"
    >
      <span className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 sm:flex">
        <CategoryIcon icon={cat?.icon} className="size-4.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-mono text-xs font-semibold text-muted-foreground">{complaint.complaint_number}</span>
          <StatusBadge status={complaint.status} />
          <SeverityBadge severity={complaint.severity} className="hidden sm:inline-flex" />
        </div>
        <p className="mt-1 truncate font-semibold text-foreground group-hover:text-brand-700">{complaint.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          {showPlace && complaint.place && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3" />
              {complaint.place.name}
            </span>
          )}
          <span>{cat?.label ?? complaint.category}</span>
          <span>Reported {timeAgo(complaint.created_at)}</span>
          {complaint.support_count > 0 && (
            <span className="inline-flex items-center gap-1">
              <ThumbsUp className="size-3" />
              {complaint.support_count}
            </span>
          )}
        </div>
      </div>
      <ChevronRight className="size-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500" />
    </Link>
  );
}
