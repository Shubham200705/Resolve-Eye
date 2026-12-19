'use client';

import { createBrowserClient } from '@supabase/ssr';
import { SUPABASE_ANON_KEY, SUPABASE_URL, assertSupabaseEnv } from './env';

let client: ReturnType<typeof createBrowserClient> | undefined;

/** Browser client — used for direct evidence uploads and realtime only. */
export function createClient() {
  assertSupabaseEnv();
  client ??= createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return client;
}
