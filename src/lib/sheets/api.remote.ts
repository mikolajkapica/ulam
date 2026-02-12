import * as v from "valibot";
import { query } from "$app/server";

export const getSheetsByCollectionId = query(
  v.nullable(v.string()),
  async () => {
    return [
      {
        id: "sheet-1",
        name: "Sample Sheet",
        slug: "sample-sheet",
        collectionId: null,
        createdAt: Date.now(),
      },
      {
        id: "sheet-2",
        name: "Another Sheet",
        slug: "another-sheet",
        collectionId: null,
        createdAt: Date.now() - 1000,
      },
    ];
  },
);

export const getSheetBySlug = query(
  v.object({ collectionId: v.nullable(v.string()), sheetSlug: v.string() }),
  async () => {
    return {
      id: "sheet-2",
      name: "Another Sheet",
      slug: "another-sheet",
      collectionId: null,
      createdAt: Date.now() - 1000,
    };
  },
);
