import { createConsignmentCall } from "./consignment-call";
import records from "./scandinavian-designs.json";

export type { EditorialConsignmentCall } from "./consignment-call";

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

export const SCANDINAVIAN_CONSIGNMENT_CALLS = scandinavianDesigns.map((design) =>
  createConsignmentCall(design, {
    category: "furniture",
    schoolMovement: "Scandinavian design",
    yearCreated: `Model year ${design.designYear}`,
    dimensions: design.dimensions,
    imageUrls: design.imageUrls,
  })
);
