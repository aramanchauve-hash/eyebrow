"use client";

import { useState } from "react";
import { ArtworkPlate, type PlateViewMode } from "@/components/artwork-plate";
import type { VisualPalette } from "@/types/catalog";

interface ArtworkStageProps {
  title: string;
  artistName: string;
  palette: VisualPalette;
  imageUrls: string[];
  lotNumber: number;
}

const VIEW_TABS: { key: PlateViewMode; label: string }[] = [
  { key: "ensemble", label: "Vue d'ensemble" },
  { key: "detail", label: "Détail & matière" },
  { key: "verso", label: "Verso, cachets & étiquettes" },
];

export function ArtworkStage({
  title,
  artistName,
  palette,
  imageUrls,
  lotNumber,
}: ArtworkStageProps) {
  const [view, setView] = useState<PlateViewMode>("ensemble");

  return (
    <div className="space-y-3">
      <ArtworkPlate
        title={title}
        artistName={artistName}
        palette={palette}
        imageUrls={imageUrls}
        view={view}
        lotNumber={lotNumber}
      />

      <div
        role="tablist"
        aria-label="Vues de l'œuvre"
        className="flex flex-wrap gap-2"
      >
        {VIEW_TABS.map((tab) => {
          const active = view === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(tab.key)}
              className={`border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                active
                  ? "border-stone-950 bg-stone-950 text-stone-50"
                  : "border-stone-300 bg-white text-stone-700 hover:border-stone-500"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
