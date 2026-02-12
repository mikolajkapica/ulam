import * as v from "valibot";
import { query } from "$app/server";

export const getCollections = query(async () => {
  return [
    {
      id: "1",
      name: "Mathematics",
      slug: "mathematics",
      colorHue: 240,
      createdAt: Date.now() - 86400000,
      sheetCount: 5,
      problemCount: 42,
    },
    {
      id: "2",
      name: "Physics",
      slug: "physics",
      colorHue: 120,
      createdAt: Date.now() - 172800000,
      sheetCount: 3,
      problemCount: 28,
    },
  ];
});

export const getCollectionBySlug = query(v.string(), async () => {
  return {
    id: "2",
    name: "Physics",
    slug: "physics",
    colorHue: 120,
    createdAt: Date.now() - 172800000,
    sheetCount: 3,
    problemCount: 28,
  };
});
