"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface AccountProfileFormProps {
  userId: string;
  initialDisplayName: string;
  initialUsername: string;
  initialLocation: string;
  initialBio: string;
}

export function AccountProfileForm({
  userId,
  initialDisplayName,
  initialUsername,
  initialLocation,
  initialBio,
}: AccountProfileFormProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [username, setUsername] = useState(initialUsername);
  const [location, setLocation] = useState(initialLocation);
  const [bio, setBio] = useState(initialBio);

  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const cleanDisplayName = displayName.trim();
    if (!cleanDisplayName) {
      setStatus({
        kind: "error",
        text: "Le nom affiché ne peut pas être vide.",
      });
      return;
    }

    setSaving(true);
    setStatus(null);

    const supabase = createClient();
    const cleanUsername = username.trim();
    const cleanLocation = location.trim();
    const cleanBio = bio.trim();

    const { error } = await supabase
      .from("profiles")
      .update({
        display_name: cleanDisplayName,
        username: cleanUsername || null,
        location: cleanLocation || null,
        bio: cleanBio || null,
      })
      .eq("id", userId);

    if (error) {
      setStatus({
        kind: "error",
        text: error.message.includes("profiles_username_key")
          ? "Ce pseudonyme (@username) est déjà utilisé par un autre collectionneur."
          : error.message,
      });
      setSaving(false);
      return;
    }

    setStatus({
      kind: "success",
      text: "Profil mis à jour. Vos prochaines enchères porteront cette signature.",
    });
    setSaving(false);
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSave}
      className="space-y-5 border border-stone-200 bg-white p-6"
    >
      <div className="border-b border-stone-100 pb-3">
        <h2 className="font-serif text-2xl font-medium text-stone-950">
          Profil du collectionneur
        </h2>
        <p className="mt-1 text-xs text-stone-500">
          Votre ville apparaît de façon anonyme dans l&apos;historique des
          enchères ; votre nom reste privé lors des ventes en cours.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="profile-display-name"
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
          >
            Nom affiché *
          </label>
          <input
            id="profile-display-name"
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile-username"
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
          >
            Identifiant unique (optionnel)
          </label>
          <input
            id="profile-username"
            type="text"
            placeholder="ex. cabinet_bucarest"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="profile-location"
          className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
        >
          Ville / Pays
        </label>
        <input
          id="profile-location"
          type="text"
          placeholder="ex. Paris, Bucarest, Cracovie…"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
        />
        <p className="text-[11px] text-stone-500">
          Signature publique sur les enchères :{" "}
          <span className="font-mono text-stone-800">
            Collectionneur · {location.trim() || "Europe"}
          </span>
        </p>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="profile-bio"
          className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
        >
          Écoles, périodes &amp; recherches (Personal Shopper)
        </label>
        <textarea
          id="profile-bio"
          rows={3}
          placeholder="Ex. Peintres roumains de l'école de Barbizon, gravures du XIXᵉ, symbolisme d'Europe centrale…"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
        />
      </div>

      {status && (
        <div
          className={`border px-3.5 py-2.5 text-xs ${
            status.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {status.text}
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="bg-stone-950 px-5 py-2.5 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
      >
        {saving ? "Enregistrement..." : "Enregistrer le profil"}
      </button>
    </form>
  );
}
