'use client';

import { useOptimistic, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ThumbsUp } from 'lucide-react';
import { toast } from 'sonner';
import { toggleSupport } from '@/actions/complaints';
import { cn } from '@/lib/utils';

export function SupportButton({
  complaintId,
  count,
  supported,
  canSupport,
  signedIn,
  size = 'md',
}: {
  complaintId: string;
  count: number;
  supported: boolean;
  canSupport: boolean;
  signedIn: boolean;
  size?: 'sm' | 'md';
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [state, setState] = useOptimistic({ count, supported });

  const onClick = () => {
    if (!signedIn) {
      router.push(`/login?next=/complaints/${complaintId}`);
      return;
    }
    start(async () => {
      setState({ supported: !state.supported, count: state.count + (state.supported ? -1 : 1) });
      const res = await toggleSupport(complaintId);
      if (!res.ok) toast.error(res.error);
      else if (res.data?.supported) toast.success('Thanks — management can see more people are affected.');
    });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending || (!canSupport && signedIn)}
      title={!canSupport && signedIn ? 'You cannot support this complaint' : 'I face this problem too'}
      className={cn(
        'inline-flex items-center gap-2 rounded-xl border font-semibold transition disabled:cursor-not-allowed disabled:opacity-60',
        size === 'sm' ? 'h-8 px-3 text-xs' : 'h-10 px-4 text-sm',
        state.supported ? 'border-brand-600 bg-brand-600 text-white hover:bg-brand-700' : 'border-input bg-white text-foreground hover:border-brand-300 hover:bg-brand-50',
      )}
      aria-pressed={state.supported}
    >
      <ThumbsUp className={cn(size === 'sm' ? 'size-3.5' : 'size-4', state.supported && 'fill-white/30')} />
      {state.supported ? 'Supported' : 'Me too'}
      <span className={cn('rounded-md px-1.5 text-xs', state.supported ? 'bg-white/20' : 'bg-muted')}>{state.count}</span>
    </button>
  );
}
