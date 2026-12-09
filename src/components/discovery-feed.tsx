"use client";

import { useId, useMemo, useState } from "react";
import { ArtworkCard } from "@/components/artwork-card";
import { isReferenceLot } from "@/lib/data/catalog";
import { isLotAwaitingResult } from "@/lib/lot-expiry";
import { useClock } from "@/lib/use-clock";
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

function isOpenToOffers(lot: ArtworkLot): boolean {
  return !isReferenceLot(lot) && lot.status === "sold" && lot.openToOffers === true && Boolean(lot.ownerId);
}

function isLiveAuction(lot: ArtworkLot, nowMs: number | null): boolean {
  return !isReferenceLot(lot) && lot.status === "active" && !isLotAwaitingResult(lot, nowMs);
}

export function DiscoveryFeed({ artworks }: DiscoveryFeedProps) {
  const nowMs = useClock();
  const resultsId = useId();
  const [tab, setTab] = useState<FeedTab>("all");
  const [originFilter, setOriginFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<FeedSort>("featured");

  const origins = useMemo(() => {
    const set = new Set<string>();
    for (const lot of artworks) {
      if (lot.originCountry) set.add(lot.originCountry);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "en-GB"));
  }, [artworks]);

  const counts = useMemo(() => {
    const active = artworks.filter((lot) => isLiveAuction(lot, nowMs)).length;
    const offers = artworks.filter(isOpenToOffers).length;
    return {
      all: artworks.length,
      active,
      offers,
    };
  }, [artworks, nowMs]);

  const filtered = useMemo(() => {
    const base = artworks.filter((lot) => {
      if (tab === "active" && !isLiveAuction(lot, nowMs)) return false;
      if (
        tab === "offers" &&
        !isOpenToOffers(lot)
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
        const referenceOrder = Number(isReferenceLot(a)) - Number(isReferenceLot(b));
        if (referenceOrder) return referenceOrder;
        if (isReferenceLot(a)) return a.lotNumber - b.lotNumber;
        return effectivePrice(a) - effectivePrice(b);
      }
      if (sortBy === "price_desc") {
        const referenceOrder = Number(isReferenceLot(a)) - Number(isReferenceLot(b));
        if (referenceOrder) return referenceOrder;
        if (isReferenceLot(a)) return a.lotNumber - b.lotNumber;
        return effectivePrice(b) - effectivePrice(a);
      }
      if (sortBy === "popular") {
        return b.bidsCount - a.bidsCount || a.lotNumber - b.lotNumber;
      }
      const rank = (lot: ArtworkLot) => {
        if (isLiveAuction(lot, nowMs)) return 0;
        if (isOpenToOffers(lot)) return 1;
        if (lot.status === "sold") return 2;
        return 3;
      };
      return rank(a) - rank(b) || a.lotNumber - b.lotNumber;
    });

    return sorted;
  }, [artworks, originFilter, sortBy, tab, nowMs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-y border-stone-200 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Availability" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("all")}
            aria-pressed={tab === "all"}
            aria-controls={resultsId}
            className={`cursor-pointer rounded-full px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
              tab === "all"
                ? "bg-stone-950 text-stone-50"
                : "border border-stone-300 bg-white text-stone-700 hover:border-stone-500"
            }`}
          >
            All pieces ({counts.all})
          </button>
          <button
            type="button"
            onClick={() => setTab("active")}
            aria-pressed={tab === "active"}
            aria-controls={resultsId}
            className={`cursor-pointer rounded-full px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
              tab === "active"
                ? "bg-stone-950 text-stone-50"
                : "border border-stone-300 bg-white text-stone-700 hover:border-stone-500"
            }`}
          >
            {nowMs === null ? "Auction lots" : "Live auctions"} ({counts.active})
          </button>
          <button
            type="button"
            onClick={() => setTab("offers")}
            aria-pressed={tab === "offers"}
            aria-controls={resultsId}
            className={`cursor-pointer rounded-full px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
              tab === "offers"
                ? "bg-emerald-900 text-stone-50"
                : "border border-stone-300 bg-white text-stone-700 hover:border-stone-500"
            }`}
          >
            Open to offers ({counts.offers})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div role="group" aria-label="Country of origin" className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOriginFilter("all")}
              aria-pressed={originFilter === "all"}
              aria-controls={resultsId}
              className={`cursor-pointer rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                originFilter === "all"
                  ? "bg-stone-200 text-stone-950"
                  : "text-stone-500 hover:bg-stone-100 hover:text-stone-900"
              }`}
            >
              All countries
            </button>
            {origins.map((origin) => (
              <button
                key={origin}
                type="button"
                onClick={() => setOriginFilter(origin)}
                aria-pressed={originFilter === origin}
                aria-controls={resultsId}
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
            <span className="hidden sm:inline">Sort by</span>
            <select
              aria-label="Sort pieces"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as FeedSort)}
              className="rounded-full border border-stone-300 bg-white px-3 py-1 font-mono text-[11px] text-stone-800 outline-none focus:border-stone-600"
            >
              <option value="featured">Auctions and available pieces</option>
              <option value="popular">Most bids</option>
              <option value="price_asc">Price, low to high</option>
              <option value="price_desc">Price, high to low</option>
            </select>
          </label>
        </div>
      </div>

      <p role="status" className="text-sm text-stone-600">
        {filtered.length} piece{filtered.length === 1 ? "" : "s"}
      </p>
      <div id={resultsId}>
      {filtered.length === 0 ? (
        <div className="border border-stone-200 bg-white px-6 py-10 text-center">
          <p className="font-serif text-xl text-stone-900">
            No pieces match these filters.
          </p>
          <p className="mt-1 text-sm text-stone-600">
            Reset the filters to browse all pieces in circulation.
          </p>
          <button type="button" className="mt-4 text-sm underline underline-offset-4" onClick={() => {setTab("all"); setOriginFilter("all");}}>
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((lot) => (
            <ArtworkCard key={lot.id} lot={lot} />
          ))}
        </div>
      )}
      </div>
    </div>
  );
}
