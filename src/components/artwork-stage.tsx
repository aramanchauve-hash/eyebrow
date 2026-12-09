"use client";

import { useState } from "react";
import { ArtworkPlate } from "@/components/artwork-plate";
import type { VisualPalette } from "@/types/catalog";

interface ArtworkStageProps {
  title: string;
  artistName: string;
  palette: VisualPalette;
  imageUrls: string[];
  lotNumber?: number;
}

export function ArtworkStage({
  title,
  artistName,
  palette,
  imageUrls,
  lotNumber,
}: ArtworkStageProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const photographs = Array.from(new Set(imageUrls.filter(Boolean)));
  const currentIndex = photographs[selectedIndex] ? selectedIndex : 0;

  return (
    <div className="space-y-3">
      <ArtworkPlate
        title={title}
        artistName={artistName}
        palette={palette}
        imageUrls={photographs}
        imageIndex={currentIndex}
        lotNumber={lotNumber}
      />

      {photographs.length > 1 && (
        <div
          role="group"
          aria-label="Lot photographs"
          className="flex flex-wrap gap-2"
        >
          {photographs.map((photograph, index) => {
            const active = currentIndex === index;
            return (
              <button
                key={photograph}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedIndex(index)}
                className={`border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                  active
                    ? "border-stone-950 bg-stone-950 text-stone-50"
                    : "border-stone-300 bg-white text-stone-700 hover:border-stone-500"
                }`}
              >
                Photo {index + 1}
              </button>
            );
          })}
        </div>
      )}

      {photographs.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600">
          <p>
            {photographs.length} photograph{photographs.length === 1 ? "" : "s"} available
          </p>
          <a
            href={photographs[currentIndex]}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-4 hover:text-stone-950"
          >
            View full-size photograph ↗
          </a>
        </div>
      )}
    </div>
  );
}
