import type { Metadata } from 'next';
import { Building2, KeyRound, UserRound } from 'lucide-react';
import { ChangePasswordForm, ProfileForm, RequestManagementForm } from '@/components/profile/profile-forms';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Alert, Avatar, PageHeader } from '@/components/ui/misc';
import { requireSession } from '@/lib/auth';
import { getStatusCounts } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import { formatDate } from '@/lib/utils';

export const metadata: Metadata = { title: 'Profile' };

const ROLE_LABEL = { user: 'Member', management: 'Management', admin: 'Administrator' } as const;

export default async function ProfilePage() {
  const { profile, email } = await requireSession('/profile');
  const supabase = await createClient();
  const [counts, supports] = await Promise.all([
    getStatusCounts({ userId: profile.id }),
    supabase.from('complaint_support').select('id', { count: 'exact', head: true }).eq('user_id', profile.id),
  ]);
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  const resolved = (counts.resolved ?? 0) + (counts.closed ?? 0);

  return (
    <>
      <PageHeader title="Profile & settings" />
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <Card className="self-start">
          <CardBody className="text-center">
            <Avatar name={profile.full_name} className="mx-auto size-20 text-2xl" />
            <h2 className="mt-4 text-lg font-bold">{profile.full_name}</h2>
            <p className="text-sm text-muted-foreground">{email}</p>
            <span className="mt-2 inline-block rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">{ROLE_LABEL[profile.role]}</span>
            <p className="mt-3 text-xs text-muted-foreground">Member since {formatDate(profile.created_at, 'MMMM yyyy')}</p>
            <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-border pt-5">
              {[
                ['Reported', total],
                ['Resolved', resolved],
                ['Supported', supports.count ?? 0],
              ].map(([k, v]) => (
                <div key={k}>
                  <dd className="text-xl font-extrabold">{v}</dd>
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Personal information" icon={<UserRound />} />
            <CardBody>
              <ProfileForm fullName={profile.full_name} phone={profile.phone} email={email} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Password" icon={<KeyRound />} />
            <CardBody>
              <ChangePasswordForm />
            </CardBody>
          </Card>
          {profile.role === 'user' && (
            <Card>
              <CardHeader title="Do you manage a place?" description="Get a management dashboard to receive and resolve complaints." icon={<Building2 />} />
              <CardBody>
                {profile.management_status === 'pending' ? (
                  <Alert tone="info">Your request for {profile.organization_name} is being reviewed by an administrator.</Alert>
                ) : (
                  <>
                    {profile.management_status === 'rejected' && (
                      <Alert tone="warning" className="mb-4">Your previous request was not approved. You can submit a new one with more details.</Alert>
                    )}
                    <RequestManagementForm />
                  </>
                )}
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
