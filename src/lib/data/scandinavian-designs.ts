import records from "./scandinavian-designs.json";

interface ScandinavianDesign {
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
