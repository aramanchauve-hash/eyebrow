import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { getAuthReturnPath } from "@/lib/auth-return-path";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import { SupabaseRequiredNotice } from "@/components/supabase-required-notice";

export const metadata: Metadata = {
  title: "Sign in or create an account · eyebrow",
  description: "Sign in to bid on auction lots, submit a piece for sale or follow your submissions.",
};

function AuthSkeleton() {
  return (
    <div className="h-96 animate-pulse border border-stone-200 bg-white p-8" />
  );
}

async function LoginContent({ searchParams }: PageProps<"/login">) {
  const { configured } = getSupabaseConfigStatus();
  const params = await searchParams;
  const next = Array.isArray(params.next) ? params.next[0] : params.next;
  const destination = getAuthReturnPath(next);
  const seller = destination === "/sell";
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  return (
    <>
      <div className="mb-8 space-y-2 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          {seller ? "For sellers" : "For collectors and curators"}
        </p>
        <h1 className="font-serif text-4xl font-medium text-stone-950">
          {seller ? "Submit your piece" : "Join the saleroom"}
        </h1>
        <p className="text-sm text-stone-600">
          {seller
            ? "Sign in or create an account to submit your piece and follow its progress."
            : "Bid live, follow the lots you love and build your collector profile."}
        </p>
      </div>
      {configured ? (
        <AuthForm key={destination} destination={destination} initialError={error ?? null} supabaseConfigured={configured} />
      ) : (
        <SupabaseRequiredNotice feature="Signing in or creating an account" />
      )}
    </>
  );
}

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <div className="mx-auto max-w-xl px-6 py-12 sm:px-10 sm:py-16">
      <Suspense fallback={<AuthSkeleton />}>
        <LoginContent {...props} />
      </Suspense>
    </div>
  );
}
