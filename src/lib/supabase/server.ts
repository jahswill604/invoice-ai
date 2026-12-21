import { auth } from '@clerk/nextjs/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { getSupabaseEnv } from './env';

// Every request carries the Clerk session token, so row level security knows who is asking.
// Signed-out visitors send no token and can only call verify_invoice.
export async function createClient() {
  const { url, key } = getSupabaseEnv();
  const { getToken } = await auth();
  return createSupabaseClient(url, key, { accessToken: async () => await getToken() });
}
