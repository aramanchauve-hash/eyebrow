import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";

function AuthSkeleton() {
  return (
    <div className="h-96 animate-pulse border border-stone-200 bg-white p-8" />
  );
}

export default function LoginPage() {
  const { configured } = getSupabaseConfigStatus();

  return (
    <div className="mx-auto max-w-xl px-6 py-12 sm:px-10 sm:py-16">
      <div className="mb-8 space-y-2 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          Accès collectionneurs &amp; curateurs
        </p>
        <h1 className="font-serif text-4xl font-medium text-stone-950">
          Rejoindre la salle des ventes
        </h1>
        <p className="text-sm text-stone-600">
          Enchérissez en direct, suivez vos lots favoris et constituez votre
          profil de collectionneur.
        </p>
      </div>

      <Suspense fallback={<AuthSkeleton />}>
        <AuthForm supabaseConfigured={configured} />
      </Suspense>
    </div>
  );
}
