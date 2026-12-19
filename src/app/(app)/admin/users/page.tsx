import type { Metadata } from 'next';
import { Search, Users } from 'lucide-react';
import { RoleSelect, SuspendButton } from '@/components/admin/admin-actions';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Avatar, EmptyState, PageHeader } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/pagination';
import { requireRole } from '@/lib/auth';
import { searchTerm } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import { firstParam, formatDate } from '@/lib/utils';
import type { Profile } from '@/types';

export const metadata: Metadata = { title: 'Users' };
const SIZE = 20;

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { profile: me } = await requireRole(['admin']);
  const sp = await searchParams;
  const q = firstParam(sp.q);
  const role = firstParam(sp.role);
  const status = firstParam(sp.status);
  const page = Number(firstParam(sp.page)) || 1;

  const supabase = await createClient();
  let query = supabase.from('profiles').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  const term = searchTerm(q);
  if (term) query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
  if (role === 'user' || role === 'management' || role === 'admin') query = query.eq('role', role);
  if (status === 'suspended') query = query.eq('is_suspended', true);
  const { data, count } = await query;
  const users = (data ?? []) as Profile[];

  // Complaint counts for listed users
  const { data: complaintRows } = users.length
    ? await supabase.from('complaints').select('user_id').in('user_id', users.map((u) => u.id))
    : { data: [] };
  const complaintCount = new Map<string, number>();
  (complaintRows ?? []).forEach((r) => complaintCount.set(r.user_id as string, (complaintCount.get(r.user_id as string) ?? 0) + 1));

  return (
    <>
      <PageHeader title="Users" description="Manage roles and suspend accounts that misuse the platform." />
      <form action="/admin/users" className="mb-4 grid gap-3 rounded-2xl border border-border bg-white p-3 shadow-card sm:grid-cols-[1fr_170px_170px_auto]">
        <label className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder="Search name or email…" className="h-10 pl-10" aria-label="Search users" />
        </label>
        <Select name="role" defaultValue={role ?? ''} className="h-10" aria-label="Role">
          <option value="">All roles</option>
          <option value="user">Users</option>
          <option value="management">Management</option>
          <option value="admin">Admins</option>
        </Select>
        <Select name="status" defaultValue={status ?? ''} className="h-10" aria-label="Status">
          <option value="">Any status</option>
          <option value="suspended">Suspended</option>
        </Select>
        <Button type="submit" variant="dark" className="h-10">Filter</Button>
      </form>

      <Card className="overflow-hidden">
        {users.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="border-b border-border bg-muted/60 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">User</th>
                  <th className="px-3 py-3">Role</th>
                  <th className="px-3 py-3">Complaints</th>
                  <th className="px-3 py-3">Joined</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u) => (
                  <tr key={u.id} className={u.is_suspended ? 'bg-red-50/40' : undefined}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={u.full_name} className="size-8" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">
                            {u.full_name} {u.id === me.id && <span className="text-xs font-normal text-muted-foreground">(you)</span>}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                          {u.is_suspended && <p className="text-xs font-semibold text-red-600">Suspended: {u.suspended_reason}</p>}
                          {u.management_status === 'pending' && <p className="text-xs font-semibold text-amber-700">Management request pending</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <RoleSelect userId={u.id} role={u.role} disabled={u.id === me.id} />
                    </td>
                    <td className="px-3 py-3 tabular-nums">{complaintCount.get(u.id) ?? 0}</td>
                    <td className="px-3 py-3 text-muted-foreground">{formatDate(u.created_at)}</td>
                    <td className="px-5 py-3 text-right">{u.id !== me.id && <SuspendButton userId={u.id} suspended={u.is_suspended} name={u.full_name} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<Users />} title="No users found" />
        )}
      </Card>
      <Pagination page={page} pageCount={Math.max(1, Math.ceil((count ?? 0) / SIZE))} basePath="/admin/users" params={{ q, role, status }} />
    </>
  );
}
