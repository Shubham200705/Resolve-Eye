import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlaceForm } from '@/components/places/place-form';
import { PageHeader } from '@/components/ui/misc';
import { requireRole } from '@/lib/auth';
import { getPlace } from '@/lib/data';

export const metadata: Metadata = { title: 'Edit place' };

export default async function AdminEditPlacePage({ params }: { params: Promise<{ id: string }> }) {
  const { profile } = await requireRole(['admin']);
  const place = await getPlace((await params).id);
  if (!place) notFound();
  return (
    <>
      <PageHeader title={`Edit ${place.name}`} />
      <PlaceForm place={place} userId={profile.id} redirectTo="/admin/places" isAdmin />
    </>
  );
}
