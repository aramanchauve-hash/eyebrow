import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/supabase";

/**
 * Create a typed Supabase client for Client Components (browser context).
 *
 * Throws when the Supabase environment variables are missing: call it only where
 * a Server Component has reported the project as configured (the
 * `supabaseConfigured` prop) or has already rendered the page for a signed-in user.
 */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
