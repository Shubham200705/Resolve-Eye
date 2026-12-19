'use client';

import { useState, useTransition } from 'react';
import { EyeOff, Eye, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { addComment, deleteComment } from '@/actions/complaints';
import { setCommentHidden } from '@/actions/admin';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { Avatar } from '@/components/ui/misc';
import { cn, timeAgo } from '@/lib/utils';
import type { Comment } from '@/types';
import { ReportContentButton } from './report-dialog';

export function Comments({
  complaintId,
  comments,
  viewerId,
  reporterId,
  canComment,
  isAdmin,
  placeholder,
}: {
  complaintId: string;
  comments: Comment[];
  viewerId: string | null;
  reporterId: string;
  canComment: boolean;
  isAdmin: boolean;
  placeholder: string;
}) {
  const [body, setBody] = useState('');
  const [pending, start] = useTransition();

  return (
    <div className="space-y-5">
      {comments.length > 0 ? (
        <ul className="space-y-4">
          {comments.map((c) => (
            <li key={c.id} className={cn('flex gap-3', c.is_hidden && 'opacity-60')}>
              <Avatar name={c.author_name} className="size-8" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold">{c.author_name}</span>
                  {c.user_id === reporterId && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[0.65rem] font-bold uppercase text-brand-700">Reporter</span>}
                  {c.is_hidden && <span className="rounded-full bg-red-50 px-2 py-0.5 text-[0.65rem] font-bold uppercase text-red-700">Hidden</span>}
                  <span className="text-xs text-muted-foreground">{timeAgo(c.created_at)}</span>
                </div>
                <p className="mt-1 whitespace-pre-line text-sm text-foreground">{c.body}</p>
                <div className="mt-1.5 flex gap-3">
                  {viewerId && c.user_id === viewerId && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-red-600"
                      onClick={() => start(async () => {
                        const r = await deleteComment(c.id, complaintId);
                        if (!r.ok) toast.error(r.error);
                      })}
                    >
                      <Trash2 className="size-3" /> Delete
                    </button>
                  )}
                  {viewerId && c.user_id !== viewerId && !isAdmin && <ReportContentButton commentId={c.id} compact />}
                  {isAdmin && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                      onClick={() => start(async () => {
                        const r = await setCommentHidden(c.id, !c.is_hidden, complaintId);
                        if (r.ok) toast.success(r.message);
                        else toast.error(r.error);
                      })}
                    >
                      {c.is_hidden ? <Eye className="size-3" /> : <EyeOff className="size-3" />} {c.is_hidden ? 'Unhide' : 'Hide'}
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No comments yet.</p>
      )}

      {canComment && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await addComment({ complaintId, body });
              if (r.ok) setBody('');
              else toast.error(r.error);
            });
          }}
        >
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder={placeholder} rows={3} maxLength={1000} aria-label="Add a comment" />
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Be respectful. Comments are moderated.</p>
            <Button type="submit" size="sm" loading={pending} disabled={body.trim().length < 2}>
              {!pending && <Send />} Post
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
