import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const supabasePublishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();

export function createSupabaseClient(
  url = supabaseUrl,
  publishableKey = supabasePublishableKey
): SupabaseClient | null {
  if (!url || !publishableKey) {
    return null;
  }
  return createClient(url, publishableKey);
}

export const supabase = createSupabaseClient();
export const isSupabaseConfigured = Boolean(supabase);
