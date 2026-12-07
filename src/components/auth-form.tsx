"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type AuthMode = "login" | "signup";

interface AuthFormProps {
  supabaseConfigured: boolean;
}

function sanitizeNextPath(rawNext: string | null): string {
  if (rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")) {
    return rawNext;
  }
  return "/account";
}

export function AuthForm({ supabaseConfigured }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeNext = sanitizeNextPath(searchParams.get("next"));
  const initialError = searchParams.get("error");

  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [location, setLocation] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);
  const [confirmationSent, setConfirmationSent] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    // Demonstration mode: no browser client can be created without the project keys.
    if (!supabaseConfigured) {
      const attempt =
        mode === "login" ? "Connexion impossible" : "Création de compte impossible";
      setConfirmationSent(null);
      setErrorMsg(
        `${attempt} : le projet Supabase partagé n'est pas encore relié à ce poste.`
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setConfirmationSent(null);

    const supabase = createClient();

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        setSubmitting(false);
        return;
      }

      router.refresh();
      router.push(safeNext);
      return;
    }

    const cleanDisplayName = displayName.trim();
    const cleanLocation = location.trim();

    if (!cleanDisplayName) {
      setErrorMsg("Merci d'indiquer votre nom ou pseudonyme de collectionneur.");
      setSubmitting(false);
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        data: {
          display_name: cleanDisplayName,
          location: cleanLocation || null,
        },
      },
    });

    if (error) {
      setErrorMsg(error.message);
      setSubmitting(false);
      return;
    }

    if (data.session) {
      router.refresh();
      router.push(safeNext);
      return;
    }

    setConfirmationSent(
      `Un lien de confirmation vient d'être envoyé à ${email.trim()}. Ouvrez-le pour activer votre compte et accéder aux enchères.`
    );
    setSubmitting(false);
  }

  return (
    <div className="border border-stone-200 bg-white p-6 shadow-xs sm:p-8">
      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Authentification"
        className="grid grid-cols-2 border-b border-stone-200 pb-4"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          onClick={() => {
            setMode("login");
            setErrorMsg(null);
            setConfirmationSent(null);
          }}
          className={`pb-2 text-left font-serif text-xl transition-colors ${
            mode === "login"
              ? "border-b-2 border-stone-950 font-medium text-stone-950"
              : "text-stone-500 hover:text-stone-800"
          }`}
        >
          Se connecter
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          onClick={() => {
            setMode("signup");
            setErrorMsg(null);
            setConfirmationSent(null);
          }}
          className={`pb-2 text-left font-serif text-xl transition-colors ${
            mode === "signup"
              ? "border-b-2 border-stone-950 font-medium text-stone-950"
              : "text-stone-500 hover:text-stone-800"
          }`}
        >
          Créer un compte
        </button>
      </div>

      {confirmationSent ? (
        <div className="mt-6 space-y-4 border border-emerald-200 bg-emerald-50/70 p-5 text-sm text-emerald-950">
          <p className="font-medium">Vérifiez votre boîte e-mail</p>
          <p className="leading-relaxed">{confirmationSent}</p>
          <p className="text-xs text-emerald-900/80">
            Astuce développement : pour tester instantanément sans attendre
            l&apos;e-mail, vous pouvez désactiver <em>Confirm email</em> dans{" "}
            <strong>Supabase Dashboard → Authentication → Providers → Email</strong>.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {mode === "signup" && (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-display-name"
                  className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
                >
                  Nom ou pseudonyme de collectionneur *
                </label>
                <input
                  id="auth-display-name"
                  type="text"
                  required
                  placeholder="ex. Constantin R."
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-location"
                  className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
                >
                  Ville de collection
                </label>
                <input
                  id="auth-location"
                  type="text"
                  placeholder="ex. Bucarest, Paris, Cracovie…"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
                />
                <p className="text-[11px] leading-relaxed text-stone-500">
                  Sert uniquement à signer vos enchères de manière anonymisée
                  (ex.{" "}
                  <span className="font-mono text-stone-700">
                    Collectionneur · {location.trim() || "Paris"}
                  </span>
                  ).
                </p>
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="auth-email"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Adresse e-mail *
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              placeholder="vous@exemple.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="auth-password"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Mot de passe *
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              placeholder="6 caractères minimum"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
              {errorMsg}
              {!supabaseConfigured && (
                <Link
                  href="/setup"
                  className="mt-1 block w-fit font-mono text-[11px] underline underline-offset-4"
                >
                  Configurer Supabase →
                </Link>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-stone-950 px-5 py-3 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
          >
            {submitting
              ? "Connexion en cours..."
              : mode === "login"
                ? "Entrer dans la salle des ventes"
                : "Créer mon compte collectionneur"}
          </button>

          <p className="pt-1 text-center text-xs text-stone-500">
            <Link href="/" className="underline underline-offset-4 hover:text-stone-900">
              Retour au catalogue public
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}
