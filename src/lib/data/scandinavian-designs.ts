import type { ArtworkLot } from "@/types/catalog";
import records from "./scandinavian-designs.json";

interface ScandinavianDesign {
  editorialCode: string;
  slug: string;
  title: string;
  designer: string;
  country: string;
  designYear: string;
  materials: string;
  dimensions: string;
  note: string;
  sourceName: string;
  sourceUrl: string;
  imageUrls: string[];
  photo?: { author: string; sourceUrl: string; license: string; licenseUrl: string };
}

export const scandinavianDesigns: ScandinavianDesign[] = records;


export type EditorialConsignmentCall = ArtworkLot & { editorialCode: string };

/** Authored calls for future consignments, independent of demo or live inventory. */
export const SCANDINAVIAN_CONSIGNMENT_CALLS: EditorialConsignmentCall[] = scandinavianDesigns.map((design) => ({
  id: `editorial:${design.slug}`,
  editorialCode: design.editorialCode,
  slug: design.slug,
  // Editorial codes are displayed instead of allocating an inventory lot number.
  lotNumber: 0,
  category: "furniture",
  status: "approved",
  sellerId: null,
  sellerLabel: "Seeking consignment",
  sellerLocation: "Awaiting a seller",
  curatorName: "eyebrow editorial team",
  title: design.title,
  artistName: design.designer,
  artistDates: null,
  originCountry: design.country,
  schoolMovement: "Scandinavian design",
  yearCreated: `Model year ${design.designYear}`,
  medium: design.materials,
  dimensions: design.dimensions,
  conditionReport: "Condition will be recorded when a piece is submitted.",
  provenance: "The ownership history of the submitted piece will be documented during consignment.",
  curatorNote: design.note,
  visualPalette: "carpathian-ochre",
  imageUrls: design.imageUrls,
  // Required model fields only: these editorial calls never display an asking price.
  estimateLowEur: 0,
  estimateHighEur: 0,
  startingPriceEur: 0,
  reservePriceEur: null,
  currentBidEur: null,
  bidsCount: 0,
  openedAt: null,
  endsAt: null,
  winnerId: null,
  winningBidEur: null,
  ownerId: null,
  openToOffers: false,
}));
