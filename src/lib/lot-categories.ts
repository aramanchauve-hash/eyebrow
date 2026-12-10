export const LOT_CATEGORIES = [
  { value: "furniture", label: "Furniture" },
  { value: "objects", label: "Objects of interest" },
  { value: "curiosities", label: "Curiosities" },
  { value: "memorabilia", label: "Memorabilia" },
  { value: "art", label: "Artworks" },
  { value: "clothing", label: "Clothing" },
  { value: "other", label: "Other items" },
] as const;

export type LotCategory = (typeof LOT_CATEGORIES)[number]["value"];

export function isLotCategory(value: unknown): value is LotCategory {
  return LOT_CATEGORIES.some((category) => category.value === value);
}

export function getLotCategoryLabel(value: LotCategory): string {
  return LOT_CATEGORIES.find((category) => category.value === value)?.label ?? "Other items";
}
