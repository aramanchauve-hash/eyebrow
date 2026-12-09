import type { LotCategory } from "@/lib/lot-categories";

export type VisualPalette =
  | "carpathian-ochre"
  | "barbizon-moss"
  | "bucharest-anemone"
  | "salon-umber"
  | "krakow-gold"
  | "prague-twilight";

export type ArtworkStatus =
  | "pending_curation"
  | "approved"
  | "rejected"
  | "active"
  | "sold"
  | "unsold";

export type CatalogMode = "supabase" | "seed-fallback" | "demo-local";

export interface ArtworkLot {
  id: string;
  /** Public identifier for a house request before a database lot number is assigned. */
  editorialCode?: string;
  category: LotCategory;
  slug: string;
  lotNumber: number;
  sellerId?: string | null;
  sellerLabel: string;
  sellerLocation: string;
  curatorName: string;
  title: string;
  artistName: string;
  artistDates: string | null;
  originCountry: string;
  schoolMovement: string | null;
  yearCreated: string;
  medium: string;
  dimensions: string;
  conditionReport: string;
  provenance: string;
  curatorNote: string;
  visualPalette: VisualPalette;
  imageUrls: string[];
  estimateLowEur: number;
  estimateHighEur: number;
  startingPriceEur: number;
  reservePriceEur: number | null;
  currentBidEur: number | null;
  bidsCount: number;
  status: ArtworkStatus;
  openedAt?: string | null;
  endsAt: string | null;
  winnerId?: string | null;
  winningBidEur?: number | null;
  ownerId?: string | null;
  ownerName?: string | null;
  ownerUsername?: string | null;
  ownerLocation?: string | null;
  openToOffers?: boolean;
  lastSalePriceEur?: number | null;
  auctionRound?: number;
}

export interface BidEntry {
  id: string;
  artworkId: string;
  bidderLabel: string;
  auctionRound?: number;
  amountEur: number;
  createdAt: string;
}

export type OwnershipEventType =
  | "consigned"
  | "auction_won"
  | "buyout_accepted"
  | "relisted";

export interface OwnershipEventEntry {
  id: string;
  artworkId: string;
  eventType: OwnershipEventType;
  fromUserId: string | null;
  fromUserName: string | null;
  fromUsername: string | null;
  toUserId: string | null;
  toUserName: string | null;
  toUsername: string | null;
  priceEur: number | null;
  note: string | null;
  createdAt: string;
}

export interface PublicCollectorProfile {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  location: string | null;
  reputationScore: number;
  role: string;
  ownedCount: number;
  openToOffersCount: number;
  previewPieces: ArtworkLot[];
}

export type BuyoutOfferStatus =
  | "pending"
  | "countered"
  | "accepted"
  | "declined"
  | "withdrawn"
  | "expired";

export interface BuyoutOfferEntry {
  id: string;
  artworkId: string;
  buyerId: string;
  sellerId: string;
  amountEur: number;
  counterAmountEur: number | null;
  message: string | null;
  ownerNote: string | null;
  status: BuyoutOfferStatus;
  respondedAt: string | null;
  createdAt: string;
}
