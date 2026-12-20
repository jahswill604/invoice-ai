import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { analyseSampleForUser, isOwnSamplePath } from '@/lib/ai/sample-analysis';
import { Designer } from './designer';

// The AI analysis can take a while on a large PDF.
export const maxDuration = 120;

export default async function DesignerPage({
  searchParams,
}: {
  searchParams: Promise<{ sample?: string }>;
}) {
  const { supabase, user, business } = await getAppState();
  if (!business) redirect('/onboarding');

  const { sample } = await searchParams;
  if (typeof sample !== 'string' || !isOwnSamplePath(user.id, sample)) redirect('/upload');

  const analysis = await analyseSampleForUser(supabase, user.id, sample);
  if (!analysis) redirect('/upload');

  return (
    <Designer
      initial={analysis.template}
      issues={analysis.issues}
      source={analysis.source}
      samplePath={sample}
    />
  );
}
