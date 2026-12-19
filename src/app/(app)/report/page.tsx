import type { Metadata } from 'next';
import { ReportWizard } from '@/components/report/report-wizard';
import { PageHeader } from '@/components/ui/misc';
import { requireSession } from '@/lib/auth';
import { getApprovedPlacesForSelect, getCategories } from '@/lib/data';
import { isAiConfigured } from '@/lib/gemini';
import { firstParam } from '@/lib/utils';

export const metadata: Metadata = { title: 'Report a problem' };

export default async function ReportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { profile } = await requireSession('/report');
  const placeId = firstParam((await searchParams).place);
  const [places, categories] = await Promise.all([getApprovedPlacesForSelect(), getCategories()]);

  return (
    <>
      <PageHeader title="Report a problem" description="Takes about two minutes. Management is notified as soon as you submit." />
      <ReportWizard
        userId={profile.id}
        places={places}
        categories={categories}
        initialPlaceId={placeId}
        aiEnabled={isAiConfigured()}
        suspended={profile.is_suspended}
      />
    </>
  );
}
