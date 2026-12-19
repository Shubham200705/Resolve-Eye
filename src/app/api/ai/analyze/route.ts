import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { AiQuotaError, AiUnavailableError, analyzeComplaint, isAiConfigured } from '@/lib/gemini';
import type { IssueCategory } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 30;

const MAX_IMAGE_BASE64 = 700_000; // ~500 KB per image after browser compression

const bodySchema = z.object({
  title: z.string().trim().max(150).optional(),
  description: z.string().trim().min(15, 'Describe the problem in a little more detail first').max(5000),
  placeId: z.string().uuid().optional(),
  locationDetails: z.string().trim().max(200).optional(),
  images: z
    .array(
      z.object({
        mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
        data: z.string().max(MAX_IMAGE_BASE64).regex(/^[A-Za-z0-9+/=]+$/),
      }),
    )
    .max(3)
    .default([]),
});

export async function POST(request: Request) {
  if (!isAiConfigured()) {
    return NextResponse.json({ error: 'AI assistance is not available right now. You can fill in the details yourself.' }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid request.' }, { status: 400 });
  }

  const { data: allowed } = await supabase.rpc('consume_ai_quota', { p_kind: 'analyze' });
  if (!allowed) {
    return NextResponse.json({ error: 'You have used the AI assistant a lot recently. Please try again later.' }, { status: 429 });
  }

  const [{ data: categories }, place] = await Promise.all([
    supabase.from('issue_categories').select('*').eq('is_active', true).order('sort_order'),
    parsed.data.placeId
      ? supabase.from('places').select('name, category').eq('id', parsed.data.placeId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  try {
    const suggestion = await analyzeComplaint({
      ...parsed.data,
      placeName: place.data?.name,
      placeCategory: place.data?.category,
      categories: (categories ?? []) as IssueCategory[],
    });
    return NextResponse.json({ suggestion });
  } catch (e) {
    if (e instanceof AiQuotaError) return NextResponse.json({ error: e.message }, { status: 429 });
    if (e instanceof AiUnavailableError) return NextResponse.json({ error: e.message }, { status: 503 });
    console.error('[api/ai/analyze]', e);
    return NextResponse.json({ error: 'AI analysis failed. You can continue without it.' }, { status: 500 });
  }
}
