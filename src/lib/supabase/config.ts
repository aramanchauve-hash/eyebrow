import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export interface SupabaseConfigStatus {
  configured: boolean;
  projectHost: string | null;
}

const PLACEHOLDER_URL = "https://votre-projet.supabase.co";
const PLACEHOLDER_KEY = "votre-cle-anon-publique";

/**
 * Check whether valid Supabase environment variables are present.
 */
export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (
    !url ||
    !anonKey ||
    url === PLACEHOLDER_URL ||
    anonKey === PLACEHOLDER_KEY
  ) {
    return { configured: false, projectHost: null };
  }

  try {
    const parsed = new URL(url);
    return { configured: true, projectHost: parsed.host };
  } catch {
    return { configured: false, projectHost: null };
  }
}

/**
 * Create a stateless public Supabase client for public catalog queries.
 */
export function createPublicClient() {
  const { configured } = getSupabaseConfigStatus();
  if (!configured) {
    return null;
  }

  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
