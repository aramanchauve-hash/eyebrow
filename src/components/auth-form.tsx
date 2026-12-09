"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type AuthMode = "login" | "signup";

interface AuthFormProps {
  supabaseConfigured: boolean;
  destination: string;
  initialError: string | null;
}

export function AuthForm({ destination, initialError, supabaseConfigured }: AuthFormProps) {
  const router = useRouter();
  const seller = destination === "/sell";
  const signInLabel = seller ? "Continue to my submission" : "Enter the saleroom";
  const signUpLabel = seller ? "Create my account" : "Create my collector account";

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
    if (!supabaseConfigured) {
      setConfirmationSent(null);
      setErrorMsg("Account access is unavailable until Supabase is configured.");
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
      router.push(destination);
      return;
    }

    const cleanDisplayName = displayName.trim();
    const cleanLocation = location.trim();

    if (!cleanDisplayName) {
      setErrorMsg("Enter your name or a display name.");
      setSubmitting(false);
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(destination)}`,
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
      router.push(destination);
      return;
    }

    const nextStep = seller ? "submit your piece" : "start bidding";
    setConfirmationSent(
      `We’ve sent a confirmation link to ${email.trim()}. Follow it to activate your account and ${nextStep}.`
    );
    setSubmitting(false);
  }

  return (
    <div className="border border-stone-200 bg-white p-6 shadow-xs sm:p-8">
      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Account access"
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
          Sign in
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
          Create an account
        </button>
      </div>

      {confirmationSent ? (
        <div className="mt-6 space-y-4 border border-emerald-200 bg-emerald-50/70 p-5 text-sm text-emerald-950">
          <p className="font-medium">Check your inbox</p>
          <p className="leading-relaxed">{confirmationSent}</p>
          {!seller && (
            <p className="text-xs text-emerald-900/80">
              To test account creation without waiting for an email, developers
              can turn off <em>Confirm email</em> in{" "}
              <strong>Supabase Dashboard → Authentication → Providers → Email</strong>.
            </p>
          )}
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
                  {seller ? "Name or display name" : "Collector name or display name"} *
                </label>
                <input
                  id="auth-display-name"
                  type="text"
                  required
                  placeholder="e.g. Constantin R."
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
                  Town or city
                </label>
                <input
                  id="auth-location"
                  type="text"
                  placeholder="e.g. Bucharest, Paris or Kraków"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
                />
                <p className="text-[11px] leading-relaxed text-stone-500">
                  {seller ? "This location will appear on your lot page." : (
                    <>
                      Your bids appear under an anonymous label such as{" "}
                      <span className="font-mono text-stone-700">
                        Collector · {location.trim() || "Paris"}
                      </span>
                      .
                    </>
                  )}
                </p>
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="auth-email"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Email address *
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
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
              Password *
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-stone-950 px-5 py-3 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
          >
            {submitting
              ? (mode === "login" ? "Signing in…" : "Creating your account…")
              : (mode === "login" ? signInLabel : signUpLabel)}
          </button>

          <p className="pt-1 text-center text-xs text-stone-500">
            <Link href="/" className="underline underline-offset-4 hover:text-stone-900">
              Back to the catalogue
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}
