import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { AiQuotaError, AiUnavailableError, isAiConfigured, streamAssistantReply } from '@/lib/gemini';

export const runtime = 'nodejs';
export const maxDuration = 30;

const bodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(2000) }))
    .min(1)
    .max(30)
    .refine((m) => m[m.length - 1]?.role === 'user', 'The last message must come from the user'),
});

export async function POST(request: Request) {
  if (!isAiConfigured()) {
    return NextResponse.json({ error: 'The AI assistant is not available right now.' }, { status: 503 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid message.' }, { status: 400 });

  const { data: allowed } = await supabase.rpc('consume_ai_quota', { p_kind: 'chat' });
  if (!allowed) {
    return NextResponse.json({ error: 'You have reached the AI usage limit. Please try again later.' }, { status: 429 });
  }

  try {
    // Only the most recent turns are sent, to stay within free-tier token limits.
    const stream = await streamAssistantReply(parsed.data.messages.slice(-12));
    return new Response(stream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    if (e instanceof AiQuotaError) return NextResponse.json({ error: e.message }, { status: 429 });
    if (e instanceof AiUnavailableError) return NextResponse.json({ error: e.message }, { status: 503 });
    return NextResponse.json({ error: 'Something went wrong.' }, { status: 500 });
  }
}
