import type { Metadata } from 'next';
import { PlaceForm } from '@/components/places/place-form';
import { PageHeader } from '@/components/ui/misc';
import { requireRole } from '@/lib/auth';

export const metadata: Metadata = { title: 'Register a place' };

export default async function NewManagedPlacePage() {
  const { profile } = await requireRole(['management']);
  return (
    <>
      <PageHeader title="Register a place" description="Add the restaurant, hostel or PG you manage." />
      <PlaceForm userId={profile.id} redirectTo="/manage/performance" />
    </>
  );
}
