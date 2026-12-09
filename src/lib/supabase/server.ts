import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import type { Database } from "@/types/supabase";

/**
 * Create a typed Supabase client for Server Components, Server Actions, and Route Handlers.
 *
 * Returns `null` when the Supabase environment variables are missing or still hold the
 * placeholder values from `.env.example`, so that every caller has to handle the
 * demonstration mode: `createServerClient` throws on missing values, and with the
 * placeholders it would silently target a project that does not exist.
 */
export async function createClient() {
  const { configured } = getSupabaseConfigStatus();
  if (!configured) {
    return null;
  }

  await io();
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored because proxy.ts refreshes user sessions.
          }
        },
      },
    }
  );
}
