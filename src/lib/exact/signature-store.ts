// Server only. One private signature per account, in the folder only that account can read.
import type { SupabaseClient } from '@supabase/supabase-js';

const BUCKET = 'business-logos';
const path = (userId: string) => `${userId}/signature.png`;

export async function loadSignature(supabase: SupabaseClient, userId: string): Promise<string | null> {
  const { data } = await supabase.storage.from(BUCKET).download(path(userId));
  return data ? Buffer.from(await data.arrayBuffer()).toString('base64') : null;
}

export async function saveSignature(supabase: SupabaseClient, userId: string, png: ArrayBuffer): Promise<boolean> {
  const { error } = await supabase.storage.from(BUCKET).upload(path(userId), png, { upsert: true, contentType: 'image/png', cacheControl: '0' });
  return !error;
}

export async function removeSignature(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const { error } = await supabase.storage.from(BUCKET).remove([path(userId)]);
  return !error;
}
