export interface SupabaseConfig {
  url: string;
  publishableKey: string;
  configured: boolean;
}

export function getSupabaseConfig(
  overrides?: Partial<{ url: string; publishableKey: string }>
): SupabaseConfig {
  const url = (overrides?.url ?? process.env.SUPABASE_URL ?? '').trim();
  const publishableKey = (
    overrides?.publishableKey ??
    process.env.SUPABASE_PUBLISHABLE_KEY ??
    ''
  ).trim();

  return {
    url,
    publishableKey,
    configured: Boolean(url && publishableKey)
  };
}
