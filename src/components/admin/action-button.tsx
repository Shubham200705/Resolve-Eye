'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/button';
import type { ActionResult } from '@/types';

/** Runs a server action and toasts the result. */
export function ActionButton({ action, confirm, children, ...props }: Omit<ButtonProps, 'onClick'> & { action: () => Promise<ActionResult>; confirm?: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      {...props}
      loading={pending}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const r = await action();
          if (r.ok) toast.success(r.message ?? 'Done.');
          else toast.error(r.error);
        });
      }}
    >
      {children}
    </Button>
  );
}
