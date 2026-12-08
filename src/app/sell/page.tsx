import Link from "next/link";
import { Suspense } from "react";
import { SubmitArtworkForm } from "@/components/submit-artwork-form";
import { SupabaseSetupCallout } from "@/components/supabase-required-notice";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

function SellSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-6 py-12 sm:px-10">
      <div className="h-12 w-2/3 animate-pulse bg-stone-200" />
      <div className="h-96 animate-pulse border border-stone-200 bg-white" />
    </div>
  );
}

/**
 * Public presentation of the consignment workflow, shown to signed-out
 * visitors and, without sign-in link, when Supabase is not configured.
 */
function SellIntroduction({
  supabaseConfigured,
}: {
  supabaseConfigured: boolean;
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-10 px-6 py-12 sm:px-10 sm:py-16">
      <header className="space-y-4 border-b border-stone-200 pb-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          Dépôt entre collectionneurs
        </p>
        <h1 className="font-serif text-4xl font-medium leading-tight text-stone-950 sm:text-5xl">
          Proposer une œuvre à la curation
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-stone-600">
          Chaque lot présenté sur eyebrow est examiné pour son intérêt
          curatorial, son état de conservation et la lisibilité de sa
          provenance avant d&apos;entrer dans une vente thématique.
        </p>
      </header>

      <div className="grid gap-6 sm:grid-cols-3">
        <div className="border border-stone-200 bg-white p-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-400">
            Étape 01
          </p>
          <h2 className="mt-2 font-serif text-xl font-medium text-stone-950">
            Photos recto, détail &amp; verso
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-stone-600">
            Déposez vos clichés et renseignez la provenance ainsi que les
            marques anciennes visibles au dos.
          </p>
        </div>
        <div className="border border-stone-200 bg-white p-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-400">
            Étape 02
          </p>
          <h2 className="mt-2 font-serif text-xl font-medium text-stone-950">
            Lecture curatoriale
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-stone-600">
            Un curateur relit le dossier, rédige ou affine la note d&apos;atelier
            et rattache la pièce à la vente thématique adaptée.
          </p>
        </div>
        <div className="border border-stone-200 bg-white p-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-400">
            Étape 03
          </p>
          <h2 className="mt-2 font-serif text-xl font-medium text-stone-950">
            Mise aux enchères &amp; réputation
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-stone-600">
            Dès la validation d&apos;un lot, votre profil reçoit +10 points de
            réputation vers l&apos;accréditation curatoriale.
          </p>
        </div>
      </div>

      {supabaseConfigured ? (
        <div className="flex flex-wrap items-center gap-4 border border-stone-200 bg-white p-6">
          <Link
            href="/login?next=/sell"
            className="bg-stone-950 px-6 py-3 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800"
          >
            Se connecter pour proposer une œuvre →
          </Link>
          <Link
            href="/"
            className="text-sm text-stone-600 underline underline-offset-4 hover:text-stone-950"
          >
            Retour au catalogue
          </Link>
        </div>
      ) : (
        <SupabaseSetupCallout message="Le dépôt d'une œuvre s'appuie sur le projet Supabase partagé, qui n'est pas encore relié sur ce poste." />
      )}
    </div>
  );
}

async function SellContent() {
  const { configured } = getSupabaseConfigStatus();
  if (!configured) {
    return <SellIntroduction supabaseConfigured={false} />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return <SellIntroduction supabaseConfigured />;
  }

  const [{ data: profile }, { data: auctionsData }] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, location")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("auctions")
      .select("id, title, sale_number, ends_at")
      .in("status", ["live", "upcoming"])
      .order("sale_number", { ascending: true }),
  ]);

  const sellerDisplayName =
    profile?.display_name ??
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : null) ??
    user.email?.split("@")[0] ??
    "Collectionneur";

  const sellerLocation =
    profile?.location ??
    (typeof user.user_metadata?.location === "string"
      ? user.user_metadata.location
      : "Europe") ??
    "Europe";

  const auctions = (auctionsData ?? []).map((a) => ({
    id: a.id,
    title: a.title,
    saleNumber: a.sale_number,
    endsAt: a.ends_at,
  }));

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-6 py-12 sm:px-10 sm:py-14">
      <header className="space-y-3 border-b border-stone-200 pb-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          Dépôt de lot · Curation phase 1
        </p>
        <h1 className="font-serif text-4xl font-medium text-stone-950">
          Proposer une œuvre aux enchères
        </h1>
        <p className="text-sm leading-relaxed text-stone-600">
          Déposant identifié :{" "}
          <span className="font-medium text-stone-900">{sellerDisplayName}</span>{" "}
          ({sellerLocation || "Europe"}). Vos coordonnées nominatives restent
          confidentielles pendant toute la durée de la vente.
        </p>
      </header>

      <SubmitArtworkForm
        userId={user.id}
        sellerDisplayName={sellerDisplayName}
        sellerLocation={sellerLocation || "Europe"}
        auctions={auctions}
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
