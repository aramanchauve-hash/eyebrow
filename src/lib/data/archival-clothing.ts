import { createConsignmentCall } from "./consignment-call";
import records from "./archival-clothing.json";

export const archivalClothingDesigns = records.map((design) => ({
  ...design,
  sourceName: "Victoria and Albert Museum",
}));

export const ARCHIVAL_CLOTHING_CALLS = archivalClothingDesigns.map((design) =>
  createConsignmentCall(design, {
    category: "clothing",
    schoolMovement: "Collector fashion",
    yearCreated: design.period,
    dimensions: "Measurements requested from the owner",
    imageUrls: [],
  })
);
