export const LOT_CATEGORIES = [
  { value: "clothing", label: "Clothing" },
  { value: "accessories", label: "Accessories" },
  { value: "furniture", label: "Furniture" },
  { value: "curiosities", label: "Curiosities" },
  { value: "art", label: "Artworks" },
  { value: "other", label: "Other items" },
] as const;

export type LotCategory = (typeof LOT_CATEGORIES)[number]["value"];

export function isLotCategory(value: unknown): value is LotCategory {
  return LOT_CATEGORIES.some((category) => category.value === value);
}

export function getLotCategoryLabel(value: LotCategory): string {
  return LOT_CATEGORIES.find((category) => category.value === value)?.label ?? "Other items";
}
