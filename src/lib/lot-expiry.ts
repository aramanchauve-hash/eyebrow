import type { ArtworkLot } from "@/types/catalog";

/** Lazy settlement leaves a closed auction active until its result is recorded. */
export function isLotAwaitingResult(
  lot: Pick<ArtworkLot, "status" | "endsAt">,
  nowMs: number | null
): boolean {
  if (lot.status !== "active" || !lot.endsAt || nowMs === null) return false;
  const closesAt = Date.parse(lot.endsAt);
  return Number.isFinite(closesAt) && closesAt <= nowMs;
}
