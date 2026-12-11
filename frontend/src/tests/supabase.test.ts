import { describe, expect, it } from 'vitest';
import { createSupabaseClient } from '../lib/supabase';

describe('Supabase client helper', () => {
  it('returns null when URL or publishable key is missing', () => {
    expect(createSupabaseClient('', 'sb_publishable_123')).toBeNull();
    expect(createSupabaseClient('https://example.supabase.co', '')).toBeNull();
  });

  it('creates a SupabaseClient when URL and publishable key are provided', () => {
    const client = createSupabaseClient(
      'https://example.supabase.co',
      'sb_publishable_example_key'
    );
    expect(client).not.toBeNull();
    expect(client?.auth).toBeDefined();
  });
});
