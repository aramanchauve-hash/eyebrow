import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  // Without Supabase keys there is no session to close.
  if (getSupabaseConfigStatus().configured) {
    const supabase = await createClient();
    const { data: claimsData } = await supabase.auth.getClaims();

    if (claimsData?.claims) {
      await supabase.auth.signOut();
    }
  }

  revalidatePath("/", "layout");
  return NextResponse.redirect(new URL("/login", request.url), {
    status: 302,
  });
}
