import Link from 'next/link';
import { BedDouble, Building2, MapPin, Utensils, BadgeCheck } from 'lucide-react';
import { PLACE_LABEL } from '@/lib/constants';
import type { ResolutionScore } from '@/lib/scoring';
import type { Place, PlaceCategory } from '@/types';
import { ScorePill } from './score';
import { cn } from '@/lib/utils';

export const PLACE_ICONS: Record<PlaceCategory, typeof Utensils> = {
  restaurant: Utensils,
  hostel: Building2,
  pg: BedDouble,
};

const PLACE_GRADIENTS: Record<PlaceCategory, string> = {
  restaurant: 'from-amber-400 via-orange-500 to-rose-500',
  hostel: 'from-brand-500 via-brand-600 to-navy-800',
  pg: 'from-emerald-400 via-teal-500 to-cyan-600',
};

export function PlaceImage({ place, className }: { place: Pick<Place, 'image_url' | 'category' | 'name'>; className?: string }) {
  const Icon = PLACE_ICONS[place.category];
  if (place.image_url) {
    // eslint-disable-next-line @next/next/no-img-element -- arbitrary admin-provided hosts
    return <img src={place.image_url} alt={place.name} className={cn('size-full object-cover', className)} loading="lazy" />;
  }
  return (
    <div className={cn('flex size-full items-center justify-center bg-gradient-to-br', PLACE_GRADIENTS[place.category], className)}>
      <Icon className="size-12 text-white/85" strokeWidth={1.5} />
    </div>
  );
}

export function PlaceCard({ place, score }: { place: Place; score?: ResolutionScore }) {
  const Icon = PLACE_ICONS[place.category];
  return (
    <Link
      href={`/places/${place.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card transition hover:-translate-y-0.5 hover:shadow-elevated"
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-muted">
        <PlaceImage place={place} className="transition duration-500 group-hover:scale-105" />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-navy-900 shadow-sm backdrop-blur">
          <Icon className="size-3.5 text-brand-600" />
          {PLACE_LABEL[place.category]}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="flex items-center gap-1.5 font-bold text-foreground group-hover:text-brand-700">
          <span className="truncate">{place.name}</span>
          {place.management_id && <BadgeCheck className="size-4 shrink-0 text-brand-600" aria-label="Management on ResolveEye" />}
        </h3>
        <p className="mt-1 flex items-start gap-1 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 size-3.5 shrink-0" />
          <span className="line-clamp-1">
            {place.address}, {place.city}
          </span>
        </p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <ScorePill score={score} />
          <span className="text-xs font-semibold text-brand-600 opacity-0 transition group-hover:opacity-100">View details →</span>
        </div>
      </div>
    </Link>
  );
}
