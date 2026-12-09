import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getAuthReturnPath } from "@/lib/auth-return-path";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const safeNext = getAuthReturnPath(searchParams.get("next"));

  const supabase = getSupabaseConfigStatus().configured ? await createClient() : null;

  if (supabase && code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      redirect(safeNext);
    }
  } else if (supabase && tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      redirect(safeNext);
    }
  }

  const message = supabase
    ? "Your confirmation link is invalid or has expired."
    : "Account confirmation is unavailable until Supabase is configured.";
  const retryParams = new URLSearchParams({ error: message });
  if (safeNext !== "/account") retryParams.set("next", safeNext);
  redirect(`/login?${retryParams}`);
}
