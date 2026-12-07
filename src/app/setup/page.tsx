import Link from "next/link";
import { Suspense } from "react";
import { getHomeData } from "@/lib/data/catalog";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";

async function SetupStatusCard() {
  const { configured, projectHost } = getSupabaseConfigStatus();
  const { mode, auctions, artworks } = await getHomeData();

  return (
    <section className="border border-stone-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-stone-400">
            Diagnostic en direct de ce poste
          </p>
          <p className="font-serif text-2xl text-stone-950">
            {configured && mode === "supabase"
              ? "Supabase connecté et peuplé"
              : configured
                ? "Clés détectées — tables à migrer"
                : "En attente du fichier .env.local"}
          </p>
          {projectHost && (
            <p className="font-mono text-xs text-stone-500">
              Hôte configuré : {projectHost}
            </p>
          )}
        </div>
        <span
          className={`rounded-full px-3 py-1 font-mono text-[11px] ${
            configured && mode === "supabase"
              ? "bg-emerald-50 text-emerald-900"
              : "bg-amber-50 text-amber-900"
          }`}
        >
          {mode === "supabase"
            ? `${auctions.length} ventes · ${artworks.length} lots lus depuis PostgreSQL`
            : "Mode maquette locale actif"}
        </span>
      </div>
    </section>
  );
}

export default function SetupPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-10 px-6 py-12 sm:px-10 sm:py-16">
      <div className="space-y-3 border-b border-stone-200 pb-8">
        <Link
          href="/"
          className="font-mono text-[11px] uppercase tracking-wider text-stone-500 hover:text-stone-950"
        >
          ← Retour à l&apos;accueil
        </Link>
        <h1 className="font-serif text-4xl font-medium text-stone-950">
          Connexion au socle Supabase partagé
        </h1>
        <p className="text-sm leading-relaxed text-stone-600 sm:text-base">
          Checklist à suivre à deux pour relier votre Organisation Supabase
          commune, créer les tables PostgreSQL et activer les enchères en
          base.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-28 animate-pulse border border-stone-200 bg-white p-6" />
        }
      >
        <SetupStatusCard />
      </Suspense>

      <section className="space-y-4">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          Les 4 étapes (à faire une seule fois)
        </h2>

        <ol className="space-y-4">
          <li className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-xs font-medium text-stone-900">
              1. Créer l&apos;Organisation Supabase partagée
            </p>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Sur <strong>supabase.com</strong>, crée une{" "}
              <em>Organization</em> (offre gratuite), invite l&apos;adresse
              e-mail de ton ami dans <strong>Team</strong>, puis crée un projet
              nommé <code>eyebrow-dev</code> (région Europe / Paris ou
              Francfort).
            </p>
          </li>

          <li className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-xs font-medium text-stone-900">
              2. Créer les tables et les données de départ
            </p>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Dans le menu <strong>SQL Editor</strong> de Supabase, exécute dans
              l&apos;ordre le contenu des deux fichiers déjà présents dans votre
              dépôt Git :
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 font-mono text-xs text-stone-800">
              <li>supabase/migrations/0002_core_schema.sql</li>
              <li>supabase/migrations/0003_seed_editorial_demo.sql</li>
            </ul>
          </li>

          <li className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-xs font-medium text-stone-900">
              3. Remplir <code>.env.local</code> sur les deux ordinateurs
            </p>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Dans <strong>Project Settings → API</strong> sur Supabase, copie
              l&apos;URL du projet et la clé publique{" "}
              <code>anon / publishable</code>. Copie <code>.env.example</code>{" "}
              vers <code>.env.local</code> à la racine du dossier sur ta
              machine, puis partage ces deux valeurs à ton ami par messagerie
              chiffrée (ne jamais commiter <code>.env.local</code>).
            </p>
          </li>

          <li className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-xs font-medium text-stone-900">
              4. Redémarrer le serveur Next.js
            </p>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Relance <code>npm run dev</code> puis recharge cette page : la
              pastille en haut passera au vert (<code>Supabase connecté</code>)
              et vos données proviendront directement de PostgreSQL.
            </p>
          </li>
        </ol>
      </section>
    </div>
  );
}
