import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlaceForm } from '@/components/places/place-form';
import { PageHeader } from '@/components/ui/misc';
import { requireRole } from '@/lib/auth';
import { getPlace } from '@/lib/data';

export const metadata: Metadata = { title: 'Edit place' };

export default async function EditManagedPlacePage({ params }: { params: Promise<{ id: string }> }) {
  const { profile } = await requireRole(['management']);
  const place = await getPlace((await params).id);
  if (!place || place.management_id !== profile.id) notFound();
  return (
    <>
      <PageHeader title={`Edit ${place.name}`} description="Update the details residents and customers see." />
      <PlaceForm place={place} userId={profile.id} redirectTo="/manage/performance" />
    </>
  );
}
