"use client";

import { useMemo, useState } from "react";
import { ArtworkCard } from "@/components/artwork-card";
import type { ArtworkLot } from "@/types/catalog";

interface DiscoveryFeedProps {
  artworks: ArtworkLot[];
}

type FeedTab = "all" | "active" | "offers";
type FeedSort = "featured" | "price_asc" | "price_desc" | "popular";

function effectivePrice(lot: ArtworkLot): number {
  if (lot.status === "sold") {
    return (
      lot.lastSalePriceEur ??
      lot.winningBidEur ??
      lot.currentBidEur ??
      lot.startingPriceEur
    );
  }
  return lot.currentBidEur ?? lot.startingPriceEur;
}

export function DiscoveryFeed({ artworks }: DiscoveryFeedProps) {
  const [tab, setTab] = useState<FeedTab>("all");
  const [originFilter, setOriginFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<FeedSort>("featured");

  const origins = useMemo(() => {
    const set = new Set<string>();
    for (const lot of artworks) {
      if (lot.originCountry) set.add(lot.originCountry);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "fr"));
  }, [artworks]);

  const counts = useMemo(() => {
    const active = artworks.filter((l) => l.status === "active").length;
    const offers = artworks.filter(
      (l) => l.status === "sold" && l.openToOffers !== false
    ).length;
    return {
      all: artworks.length,
      active,
      offers,
    };
  }, [artworks]);

  const filtered = useMemo(() => {
    const base = artworks.filter((lot) => {
      if (tab === "active" && lot.status !== "active") return false;
      if (
        tab === "offers" &&
        !(lot.status === "sold" && lot.openToOffers !== false)
      ) {
        return false;
      }
      if (originFilter !== "all" && lot.originCountry !== originFilter) {
        return false;
      }
      return true;
    });

    const sorted = [...base];
    sorted.sort((a, b) => {
      if (sortBy === "price_asc") {
        return effectivePrice(a) - effectivePrice(b);
      }
      if (sortBy === "price_desc") {
        return effectivePrice(b) - effectivePrice(a);
      }
      if (sortBy === "popular") {
        return b.bidsCount - a.bidsCount || a.lotNumber - b.lotNumber;
      }
      const rank = (lot: ArtworkLot) => {
        if (lot.status === "active") return 0;
        if (lot.status === "sold" && lot.openToOffers !== false) return 1;
        if (lot.status === "sold") return 2;
        return 3;
      };
      return rank(a) - rank(b) || a.lotNumber - b.lotNumber;
    });

    return sorted;
  }, [artworks, originFilter, sortBy, tab]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-y border-stone-200 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("all")}
            className={`cursor-pointer rounded-full px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
              tab === "all"
                ? "bg-stone-950 text-stone-50"
                : "border border-stone-300 bg-white text-stone-700 hover:border-stone-500"
            }`}
          >
            Tout voir ({counts.all})
          </button>
          <button
            type="button"
            onClick={() => setTab("active")}
            className={`cursor-pointer rounded-full px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
              tab === "active"
                ? "bg-stone-950 text-stone-50"
                : "border border-stone-300 bg-white text-stone-700 hover:border-stone-500"
            }`}
          >
            Enchères live ({counts.active})
          </button>
          <button
            type="button"
            onClick={() => setTab("offers")}
            className={`cursor-pointer rounded-full px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
              tab === "offers"
                ? "bg-emerald-900 text-stone-50"
                : "border border-stone-300 bg-white text-stone-700 hover:border-stone-500"
            }`}
          >
            Ouvert aux offres ({counts.offers})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOriginFilter("all")}
              className={`cursor-pointer rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                originFilter === "all"
                  ? "bg-stone-200 text-stone-950"
                  : "text-stone-500 hover:bg-stone-100 hover:text-stone-900"
              }`}
            >
              Toutes origines
            </button>
            {origins.map((origin) => (
              <button
                key={origin}
                type="button"
                onClick={() => setOriginFilter(origin)}
                className={`cursor-pointer rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                  originFilter === origin
                    ? "bg-stone-200 text-stone-950"
                    : "text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                }`}
              >
                {origin}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-stone-500">
            <span className="hidden sm:inline">Trier :</span>
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as FeedSort)}
              className="rounded-full border border-stone-300 bg-white px-3 py-1 font-mono text-[11px] text-stone-800 outline-none focus:border-stone-600"
            >
              <option value="featured">Enchères &amp; pièces actives</option>
              <option value="popular">Plus suivis</option>
              <option value="price_asc">Prix croissant</option>
              <option value="price_desc">Prix décroissant</option>
            </select>
          </label>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-stone-200 bg-white px-6 py-10 text-center">
          <p className="font-serif text-xl text-stone-900">
            Aucune pièce pour ce filtre pour le moment.
          </p>
          <p className="mt-1 text-sm text-stone-600">
            Réinitialisez les filtres ou parcourez toutes les pièces en circulation.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((lot) => (
            <ArtworkCard key={lot.id} lot={lot} />
          ))}
        </div>
      )}
    </div>
  );
}
