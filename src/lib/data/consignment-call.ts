import type { ArtworkLot } from "@/types/catalog";

interface ConsignmentDesign {
  editorialCode: string;
  slug: string;
  title: string;
  designer: string;
  country: string;
  materials: string;
  note: string;
}

type ModelDetails = Pick<ArtworkLot, "category" | "schoolMovement" | "yearCreated" | "dimensions" | "imageUrls">;

export type EditorialConsignmentCall = ArtworkLot & { editorialCode: string };

/** An editorial request has a public code until the database assigns an inventory lot number. */
export function createConsignmentCall(design: ConsignmentDesign, details: ModelDetails): EditorialConsignmentCall {
  return {
    ...details,
    id: `editorial:${design.slug}`,
    editorialCode: design.editorialCode,
    slug: design.slug,
    lotNumber: 0,
    status: "approved",
    sellerId: null,
    sellerLabel: "Seeking consignment",
    sellerLocation: "Awaiting a seller",
    curatorName: "eyebrow editorial team",
    title: design.title,
    artistName: design.designer,
    artistDates: null,
    originCountry: design.country,
    medium: design.materials,
    conditionReport: "Condition will be recorded when a piece is submitted.",
    provenance: "The ownership history of the submitted piece will be documented during consignment.",
    curatorNote: design.note,
    visualPalette: "carpathian-ochre",
    // The catalogue hides monetary fields until a piece is consigned.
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
  };
}
