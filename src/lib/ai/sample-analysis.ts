import type { SupabaseClient } from '@supabase/supabase-js';
import { detectFileKind } from '../files';
import { normalizeTemplate } from '../invoice/validate';
import { analyseSample, type AnalysisResult } from './design-extraction';
import type { AiMime } from './anthropic';

const BUCKET = 'invoice-uploads';

// A sample path must sit inside the signed-in user's own samples folder.
export function isOwnSamplePath(userId: string, path: string): boolean {
  return path.startsWith(`${userId}/samples/`) && !path.includes('..') && !path.includes('//');
}

async function readCache(supabase: SupabaseClient, path: string): Promise<AnalysisResult | null> {
  const { data, error } = await supabase.storage.from(BUCKET).download(`${path}.analysis.json`);
  if (error || !data) return null;
  try {
    const raw = JSON.parse(await data.text()) as { template?: unknown; issues?: unknown };
    const result = normalizeTemplate(raw.template);
    if (!result) return null;
    const issues = Array.isArray(raw.issues)
      ? raw.issues.filter((i): i is string => typeof i === 'string').slice(0, 20)
      : [];
    return { template: result.template, issues, source: 'ai' };
  } catch {
    return null;
  }
}

// Returns the analysis for one of the user's samples, using the cache when it exists.
// Only successful AI results are cached, so a fallback is retried once the AI is available.
export async function analyseSampleForUser(
  supabase: SupabaseClient,
  userId: string,
  path: string,
): Promise<AnalysisResult | null> {
  if (!isOwnSamplePath(userId, path)) return null;

  const cached = await readCache(supabase, path);
  if (cached) return cached;

  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error || !data) return null;
  const bytes = new Uint8Array(await data.arrayBuffer());
  const kind = detectFileKind(bytes);
  if (!kind) return null;

  const result = await analyseSample({ mime: kind.mime as AiMime, bytes });
  if (result.source === 'ai') {
    // A failed cache write is fine: the analysis would just run again.
    await supabase.storage
      .from(BUCKET)
      .upload(
        `${path}.analysis.json`,
        new Blob([JSON.stringify({ template: result.template, issues: result.issues })], {
          type: 'application/json',
        }),
        { contentType: 'application/json', upsert: true },
      );
  }
  return result;
}
