"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface HeaderAuthNavProps {
  supabaseConfigured: boolean;
}

export function HeaderAuthNav({ supabaseConfigured }: HeaderAuthNavProps) {
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [role, setRole] = useState<string>("collector");
  const [pendingOffersCount, setPendingOffersCount] = useState(0);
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
        setRole("collector");
        setPendingOffersCount(0);
        setLoaded(true);
        return;
      }

      setIsSignedIn(true);

      const [{ data: profile }, { data: myOffers }] = await Promise.all([
        supabase
          .from("profiles")
          .select("display_name, role")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("buyout_offers")
          .select("id, status, seller_id, buyer_id")
          .in("status", ["pending", "countered"]),
      ]);

      const actionableCount = (myOffers ?? []).filter(
        (offer) =>
          (offer.status === "pending" && offer.seller_id === user.id) ||
          (offer.status === "countered" && offer.buyer_id === user.id)
      ).length;

      if (!ignore) {
        setDisplayName(
          profile?.display_name ??
            (typeof user.user_metadata?.display_name === "string"
              ? user.user_metadata.display_name
              : null) ??
            user.email?.split("@")[0] ??
            "Collectionneur"
        );
        setRole(profile?.role ?? "collector");
        setPendingOffersCount(actionableCount);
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
    const canCurate = role === "curator" || role === "admin";
    return (
      <div className="flex items-center gap-2.5">
        {canCurate && (
          <Link
            href="/curation"
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-700/35 bg-amber-50 px-3 py-1 font-mono text-[11px] font-medium text-amber-950 transition-colors hover:border-amber-700"
          >
            Curation
          </Link>
        )}
        <Link
          href="/account"
          className="inline-flex items-center gap-2 rounded-full border border-stone-900 bg-stone-950 px-3.5 py-1 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span className="max-w-[150px] truncate">
            Mon espace · {displayName ?? "Collectionneur"}
          </span>
          {pendingOffersCount > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[10px] font-semibold text-stone-950">
              {pendingOffersCount}
            </span>
          )}
        </Link>
      </div>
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
