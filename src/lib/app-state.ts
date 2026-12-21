import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

// Loads who is signed in, their business and their default template.
// Pages use it to send people to the right step of setup.
export async function getAppState() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');
  const user = { id: userId };
  const supabase = await createClient();

  const [businessResult, templateResult] = await Promise.all([
    supabase
      .from('businesses')
      .select('id, business_name, phone, address, logo_url')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('invoice_templates')
      .select('id, template_name')
      .eq('user_id', user.id)
      .eq('is_default', true)
      .maybeSingle(),
  ]);
  if (businessResult.error || templateResult.error) {
    throw new Error('Could not load your account.');
  }
  return {
    supabase,
    user,
    business: businessResult.data,
    template: templateResult.data,
  };
}
