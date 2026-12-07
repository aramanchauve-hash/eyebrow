"use client";

import { useMemo, useState } from "react";
import { ArtworkCard } from "@/components/artwork-card";
import type { ArtworkLot } from "@/types/catalog";

type SortKey = "lot" | "bids" | "estimate-asc" | "estimate-desc";

interface SaleLotsBrowserProps {
  lots: ArtworkLot[];
}

export function SaleLotsBrowser({ lots }: SaleLotsBrowserProps) {
  const [selectedCountry, setSelectedCountry] = useState<string>("tous");
  const [sortBy, setSortBy] = useState<SortKey>("lot");

  const countries = useMemo(() => {
    const unique = Array.from(new Set(lots.map((l) => l.originCountry)));
    return ["tous", ...unique];
  }, [lots]);

  const filteredLots = useMemo(() => {
    const base =
      selectedCountry === "tous"
        ? [...lots]
        : lots.filter((l) => l.originCountry === selectedCountry);

    base.sort((a, b) => {
      if (sortBy === "bids") {
        return b.bidsCount - a.bidsCount;
      }
      if (sortBy === "estimate-asc") {
        return a.estimateLowEur - b.estimateLowEur;
      }
      if (sortBy === "estimate-desc") {
        return b.estimateLowEur - a.estimateLowEur;
      }
      return a.lotNumber - b.lotNumber;
    });

    return base;
  }, [lots, selectedCountry, sortBy]);

  if (lots.length === 0) {
    return (
      <div className="border border-stone-200 bg-white p-10 text-center">
        <p className="font-serif text-2xl text-stone-900">
          Catalogue en cours de clôture éditoriale
        </p>
        <p className="mt-2 text-sm text-stone-600">
          Les premiers lots vérifiés seront mis en ligne dès l&apos;ouverture de
          cette vente thématique.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-y border-stone-200 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 font-mono text-[11px] uppercase tracking-wider text-stone-500">
            Origine :
          </span>
          {countries.map((country) => {
            const active = selectedCountry === country;
            return (
              <button
                key={country}
                type="button"
                onClick={() => setSelectedCountry(country)}
                className={`rounded-full px-3 py-1 text-xs transition-colors ${
                  active
                    ? "bg-stone-950 text-stone-50"
                    : "border border-stone-300 bg-white text-stone-700 hover:border-stone-500"
                }`}
              >
                {country === "tous" ? "Toutes les écoles" : country}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="sale-sort"
            className="font-mono text-[11px] uppercase tracking-wider text-stone-500"
          >
            Trier :
          </label>
          <select
            id="sale-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-800 focus:border-stone-600 focus:outline-none"
          >
            <option value="lot">Ordre du catalogue</option>
            <option value="bids">Enchères les plus disputées</option>
            <option value="estimate-asc">Estimation croissante</option>
            <option value="estimate-desc">Estimation décroissante</option>
          </select>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filteredLots.map((lot) => (
          <ArtworkCard key={lot.id} lot={lot} />
        ))}
      </div>
    </div>
  );
}
