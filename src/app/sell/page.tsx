import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SubmitArtworkForm } from "@/components/submit-artwork-form";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Submit a piece for auction · eyebrow",
  description: "Submit designer furniture, objects of interest, curiosities and memorabilia to eyebrow. Our team reviews each piece for auction as an individual lot.",
};

function SellSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-6 py-12 sm:px-10">
      <div className="h-12 w-2/3 animate-pulse bg-stone-200" />
      <div className="h-96 animate-pulse border border-stone-200 bg-white" />
    </div>
  );
}

async function SellContent() {
  const { configured } = getSupabaseConfigStatus();
  const supabase = configured ? await createClient() : null;
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  if (!user || !supabase) {
    return (
      <div className="mx-auto max-w-4xl space-y-10 px-6 py-12 sm:px-10 sm:py-16">
        <header className="space-y-4 border-b border-stone-200 pb-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
            Sell with eyebrow
          </p>
          <h1 className="font-serif text-4xl font-medium leading-tight text-stone-950 sm:text-5xl">
            Submit a piece for auction
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-stone-600">
            An architect’s armchair, a pocket globe or a signed concert
            programme? Tell us how it came into your hands. Our specialists
            review each piece before offering it as an individual lot.
          </p>
          {configured ? (
            <Link
              href="/login?next=/sell"
              className="inline-block bg-stone-950 px-6 py-3 text-sm font-medium text-stone-50 hover:bg-stone-800"
            >
              Sign in or create an account to submit a piece
            </Link>
          ) : (
            <p className="border-l-2 border-amber-500 pl-3 text-sm text-stone-700">
              Submissions are closed in this demo. You can use the guidance
              below to prepare your submission.
            </p>
          )}
        </header>

        <div className="grid gap-6 sm:grid-cols-3">
          <div className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-400">
              Step 1
            </p>
            <h2 className="mt-2 font-serif text-xl font-medium text-stone-950">
              Describe your piece
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-600">
              Give its dimensions and describe its condition. Photograph the whole
              piece, then take a close-up of any signature, stamp or maker’s mark.
            </p>
          </div>
          <div className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-400">
              Step 2
            </p>
            <h2 className="mt-2 font-serif text-xl font-medium text-stone-950">
              Tell us its history
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-600">
              Tell us what you know about its provenance and give your estimate.
              For sports or entertainment memorabilia, include the team,
              performer or event it relates to.
            </p>
          </div>
          <div className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-400">
              Step 3
            </p>
            <h2 className="mt-2 font-serif text-xl font-medium text-stone-950">
              Track your lot
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-600">
              Follow your submission in your account. Once your piece opens for
              bidding, its auction runs for seven days.
            </p>
          </div>
        </div>

        <Link href="/#lots" className="inline-block text-sm text-stone-600 underline underline-offset-4 hover:text-stone-950">
          Back to the catalogue
        </Link>
      </div>
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, location")
    .eq("id", user.id)
    .maybeSingle();

  const sellerDisplayName =
    profile?.display_name ??
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : null) ??
    user.email?.split("@")[0] ??
    "Collector";

  const sellerLocation =
    profile?.location ??
    (typeof user.user_metadata?.location === "string"
      ? user.user_metadata.location
      : "Europe") ??
    "Europe";

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-6 py-12 sm:px-10 sm:py-14">
      <header className="space-y-3 border-b border-stone-200 pb-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          Single-lot submission
        </p>
        <h1 className="font-serif text-4xl font-medium text-stone-950">
          Submit a piece for auction
        </h1>
        <p className="text-sm leading-relaxed text-stone-600">
          Submit one piece at a time, whether it’s furniture, a collectable or
          a piece of memorabilia. You can follow the review in your account.
        </p>
        <p className="text-sm leading-relaxed text-stone-600">
          You’re submitting this piece as{" "}
          <span className="font-medium text-stone-900">{sellerDisplayName}</span>{" "}
          ({sellerLocation || "Europe"}).
        </p>
      </header>

      <SubmitArtworkForm
        userId={user.id}
        sellerDisplayName={sellerDisplayName}
        sellerLocation={sellerLocation || "Europe"}
      />
    </div>
  );
}

export default function SellPage() {
  return (
    <Suspense fallback={<SellSkeleton />}>
      <SellContent />
    </Suspense>
  );
}
