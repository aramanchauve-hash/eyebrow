import { createConsignmentCall } from "./consignment-call";
import designs from "./designer-bags.json";

export const DESIGNER_BAG_CALLS = designs.map((design) =>
  createConsignmentCall(design, {
    category: "accessories",
    schoolMovement: "Designer handbags",
    yearCreated: design.period,
    dimensions: "Measurements requested from the owner",
    imageUrls: [],
  })
);
