import type { Metadata } from 'next';
import { PlaceForm } from '@/components/places/place-form';
import { PageHeader } from '@/components/ui/misc';
import { requireRole } from '@/lib/auth';

export const metadata: Metadata = { title: 'Add place' };

export default async function AdminNewPlacePage() {
  const { profile } = await requireRole(['admin']);
  return (
    <>
      <PageHeader title="Add a place" description="Admin-created places are pending until you approve them in the list. Assign a manager there too." />
      <PlaceForm userId={profile.id} redirectTo="/admin/places?status=pending" isAdmin />
    </>
  );
}
