"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArtworkCard } from "@/components/artwork-card";
import { hasCataloguePrice, isReferenceLot, isSeekingConsignment } from "@/lib/data/catalog";
import { getLotCategoryLabel, isLotCategory, LOT_CATEGORIES, type LotCategory } from "@/lib/lot-categories";
import { isLotAwaitingResult } from "@/lib/lot-expiry";
import { useClock } from "@/lib/use-clock";
import type { ArtworkLot } from "@/types/catalog";

type SortKey = "lot" | "bids" | "estimate-asc" | "estimate-desc";
type CategoryFilter = LotCategory | "all";

const featuredCategories = [
  { category: "clothing", image: "/categories/clothing.jpg", tone: "bg-[#dcd2c9]" },
  { category: "furniture", image: "/furniture/dresser-elephant-armchair.jpg", tone: "bg-[#d9cabb]" },
  { category: "curiosities", image: "/objects/microscope.jpg", tone: "bg-[#d1d2b9]" },
  { category: "memorabilia", image: "/objects/baseball-card.jpg", tone: "bg-[#e2d4b8]" },
  { category: "art", image: "/categories/artworks.jpg", tone: "bg-[#d9d3c4]" },
] as const;

const selectClass = "block max-w-full border border-stone-300 bg-[#fffdf9] px-3 py-2 text-sm text-stone-800 focus-visible:outline-[#244839]";

export function LotsBrowser({ lots, demo }: { lots: ArtworkLot[]; demo: boolean }) {
  const nowMs = useClock();
  const searchParams = useSearchParams();
  const requestedCategory = searchParams.get("category");
  const category: CategoryFilter = isLotCategory(requestedCategory) ? requestedCategory : "all";
  const [country, setCountry] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("lot");
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const countries = useMemo(() => Array.from(new Set(lots.map((lot) => lot.originCountry))).sort((a, b) => a.localeCompare(b, "en-GB")), [lots]);

  useEffect(() => {
    // The catalogue can arrive after Next's initial anchor-scroll attempt.
    // Restore it once on mount without scrolling again when filters change.
    const frame = window.requestAnimationFrame(() => {
      const target = window.location.hash.slice(1);
      if (target === "lots" || target === "catalogue-results") {
        document.getElementById(target)?.scrollIntoView({ block: "start" });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const filtered = useMemo(() => {
    return lots.filter((lot) =>
      (category === "all" || lot.category === category) && (!country || lot.originCountry === country)
    ).sort((a, b) => {
      if (sortBy === "bids") return b.bidsCount - a.bidsCount || a.lotNumber - b.lotNumber;
      if (sortBy === "estimate-asc" || sortBy === "estimate-desc") {
        const priceOrder = Number(hasCataloguePrice(b)) - Number(hasCataloguePrice(a));
        if (priceOrder) return priceOrder;
        if (!hasCataloguePrice(a)) return a.lotNumber - b.lotNumber;
        const direction = sortBy === "estimate-asc" ? 1 : -1;
        return direction * (a.estimateLowEur - b.estimateLowEur) || a.lotNumber - b.lotNumber;
      }
      return a.lotNumber - b.lotNumber;
    });
  }, [lots, category, country, sortBy]);

  const groups = [
    {
      title: nowMs === null ? "Auction lots" : "Open for bidding",
      items: filtered.filter((lot) => lot.status === "active" && !isReferenceLot(lot) && !isLotAwaitingResult(lot, nowMs)),
    },
    { title: "Awaiting result", items: filtered.filter((lot) => !isReferenceLot(lot) && isLotAwaitingResult(lot, nowMs)) },
    { title: "Upcoming lots", items: filtered.filter((lot) => lot.status === "approved" && hasCataloguePrice(lot)) },
    { title: "Open to direct offers", items: filtered.filter((lot) => lot.status === "sold" && lot.ownerId && lot.openToOffers === true) },
    { title: "Closed lots", items: filtered.filter((lot) => lot.status === "unsold" || (lot.status === "sold" && !(lot.ownerId && lot.openToOffers === true))) },
    { title: "Seeking consignment", items: filtered.filter(isSeekingConsignment) },
    { title: "Reference entries", items: filtered.filter(isReferenceLot) },
  ];

  function updateCategory(value: CategoryFilter) {
    const url = new URL(window.location.href);
    if (value === "all") url.searchParams.delete("category");
    else url.searchParams.set("category", value);
    if (url.href !== window.location.href) {
      window.history.pushState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }

  function exploreCategory(value: LotCategory) {
    updateCategory(value);
    setCountry("");
    resultsHeading.current?.focus();
  }

  return (
    <>
      <h2 className="mb-5 font-serif text-4xl font-medium tracking-tight text-[#233c32] sm:text-5xl">
        Browse by category
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
        {featuredCategories.map((entry) => (
          <button key={entry.category} type="button" aria-pressed={category === entry.category} aria-controls="catalogue-results"
            onClick={() => exploreCategory(entry.category)}
            className="group flex h-full min-w-0 flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#244839]">
            <span className={`relative block aspect-[1.65] w-full shrink-0 overflow-hidden ${entry.tone}`}>
              <Image src={entry.image} alt="" fill sizes="(min-width: 1280px) 220px, (min-width: 640px) 33vw, 50vw"
                className={`object-contain py-2 mix-blend-multiply transition-transform duration-300 motion-safe:group-hover:scale-105 sm:py-3 ${entry.category === "memorabilia" ? "-rotate-3" : ""}`} />
            </span>
            <span className={`flex min-h-[4.25rem] w-full flex-1 items-start justify-between gap-2 border-b pb-2 pt-2.5 text-[#213e32] ${category === entry.category ? "border-b-2 border-[#27503e]" : "border-[#c9c4b8]"}`}>
              <span className="font-serif text-xl font-medium leading-tight sm:text-2xl xl:text-xl">{getLotCategoryLabel(entry.category)}</span>
              <span aria-hidden="true" className="mt-0.5 shrink-0 text-sm">→</span>
            </span>
          </button>
        ))}
      </div>

      <div id="catalogue-results" className="mt-12 scroll-mt-5 sm:mt-16">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 tabIndex={-1} ref={resultsHeading} className="scroll-mt-6 font-serif text-4xl font-medium tracking-tight text-[#233c32] sm:text-5xl">
            {category === "all" ? "The catalogue" : getLotCategoryLabel(category)}
          </h2>
          {demo && <p className="text-xs text-stone-600">Demo catalogue · Simulated auctions</p>}
        </div>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3 border-y border-[#c9c4b8] py-4">
          <label className="space-y-1 text-xs text-stone-600">
            <span className="block">Category</span>
            <select className={selectClass} value={category} onChange={(event) => updateCategory(event.target.value as CategoryFilter)}>
              <option value="all">All categories</option>
              {LOT_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-xs text-stone-600">
            <span className="block">Country of origin</span>
            <select className={selectClass} value={country} onChange={(event) => setCountry(event.target.value)}>
              <option value="">All countries</option>
              {countries.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-xs text-stone-600 sm:ml-auto">
            <span className="block">Sort by</span>
            <select className={selectClass} value={sortBy} onChange={(event) => setSortBy(event.target.value as SortKey)}>
              <option value="lot">Lot number</option>
              <option value="bids">Number of bids</option>
              <option value="estimate-asc">Estimate, low to high</option>
              <option value="estimate-desc">Estimate, high to low</option>
            </select>
          </label>
        </div>
        <p role="status" className="my-4 text-sm text-stone-600">
          {filtered.length === 0 ? "No items match these filters." : `${filtered.length} item${filtered.length > 1 ? "s" : ""}`}
        </p>
        {filtered.length === 0 && (category !== "all" || country) && (
          <button type="button" className="text-sm underline underline-offset-4" onClick={() => {updateCategory("all"); setCountry("");}}>
            Show all items
          </button>
        )}
        {groups.filter((group) => group.items.length > 0).map((group) => (
          <section aria-label={group.title} key={group.title} className="mt-8">
            <h3 className="mb-4 font-serif text-3xl font-medium text-stone-900">{group.title}</h3>
            {group.title === "Seeking consignment" && (
              <p className="mb-5 -mt-2 text-sm text-stone-600">We’re looking for examples of these designs. Select a model to offer your piece for auction.</p>
            )}
            {group.title === "Reference entries" && (
              <p className="mb-5 -mt-2 text-sm text-stone-600">Museum pieces that help identify a design, period or maker. These examples are for reference only.</p>
            )}
            {group.title === "Awaiting result" && (
              <p className="mb-5 -mt-2 text-sm text-stone-600">Bidding has ended. The results have not yet been confirmed.</p>
            )}
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map((lot) => <li key={lot.id} className="grid"><ArtworkCard lot={lot} /></li>)}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
