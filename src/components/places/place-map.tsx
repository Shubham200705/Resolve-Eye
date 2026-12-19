import { ExternalLink } from 'lucide-react';

/** OpenStreetMap embed — free, no API key or billing account required. */
export function PlaceMap({ lat, lng, name, address }: { lat: number | null; lng: number | null; name: string; address: string }) {
  const googleQuery = lat != null && lng != null ? `${lat},${lng}` : `${name}, ${address}`;
  const mapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(googleQuery)}`;

  if (lat == null || lng == null) {
    return (
      <a href={mapsLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        Open in Google Maps <ExternalLink className="size-3.5" />
      </a>
    );
  }
  const d = 0.006;
  const bbox = [lng - d, lat - d, lng + d, lat + d].join(',');
  return (
    <div className="space-y-2">
      <iframe
        title={`Map of ${name}`}
        className="h-56 w-full rounded-xl border border-border"
        loading="lazy"
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`}
      />
      <a href={mapsLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        Get directions <ExternalLink className="size-3.5" />
      </a>
    </div>
  );
}
