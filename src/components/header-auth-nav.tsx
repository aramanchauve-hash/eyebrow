"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface HeaderAuthNavProps {
  supabaseConfigured: boolean;
}

export function HeaderAuthNav({ supabaseConfigured }: HeaderAuthNavProps) {
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [loaded, setLoaded] = useState(!supabaseConfigured);

  useEffect(() => {
    if (!supabaseConfigured) {
      return;
    }

    const supabase = createClient();
    let ignore = false;

    async function syncUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (ignore) return;

      if (!user) {
        setIsSignedIn(false);
        setDisplayName(null);
        setLoaded(true);
        return;
      }

      setIsSignedIn(true);

      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .maybeSingle();

      if (!ignore) {
        setDisplayName(
          profile?.display_name ??
            (typeof user.user_metadata?.display_name === "string"
              ? user.user_metadata.display_name
              : null) ??
            user.email?.split("@")[0] ??
            "Collectionneur"
        );
        setLoaded(true);
      }
    }

    syncUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      syncUser();
    });

    return () => {
      ignore = true;
      subscription.unsubscribe();
    };
  }, [supabaseConfigured]);

  if (!supabaseConfigured) {
    return null;
  }

  if (!loaded) {
    return (
      <span className="inline-block h-7 w-24 animate-pulse rounded-full bg-stone-200/70" />
    );
  }

  if (isSignedIn) {
    return (
      <Link
        href="/account"
        className="inline-flex items-center gap-2 rounded-full border border-stone-900 bg-stone-950 px-3.5 py-1 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        <span className="max-w-[150px] truncate">
          Mon espace · {displayName ?? "Collectionneur"}
        </span>
      </Link>
    );
  }

  return (
    <Link
      href="/login"
      className="inline-flex items-center rounded-full border border-stone-900 bg-stone-950 px-3.5 py-1 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800"
    >
      Connexion
    </Link>
  );
}
