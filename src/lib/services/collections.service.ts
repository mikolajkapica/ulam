import {
  createCollection as createCollectionCommand,
  updateCollection as updateCollectionCommand,
  deleteCollection as deleteCollectionCommand,
} from "$lib/remote/collections.remote";
import { TEXTBOOK_COLORS } from "$lib/utils/colors";

export type CollectionData = {
  id: string;
  name: string;
  color: string;
  createdAt: number;
};

export class CollectionService {
  static async create(name: string): Promise<void> {
    if (!name.trim()) return;

    try {
      const randomColor =
        TEXTBOOK_COLORS[Math.floor(Math.random() * TEXTBOOK_COLORS.length)];

      await createCollectionCommand({
        id: crypto.randomUUID(),
        name: name.trim(),
        color: randomColor.id,
        createdAt: Date.now(),
      });
    } catch (error) {
      console.error("Error creating collection:", error);
      alert("Failed to create collection");
      throw error;
    }
  }

  static async rename(id: string, name: string): Promise<void> {
    try {
      await updateCollectionCommand({ id, name });
    } catch (error) {
      console.error("Error renaming collection:", error);
      alert("Failed to rename collection");
      throw error;
    }
  }

  static async delete(id: string): Promise<void> {
    try {
      await deleteCollectionCommand({ id });
    } catch (error) {
      console.error("Error deleting collection:", error);
      alert("Failed to delete collection");
      throw error;
    }
  }

  static async changeColor(id: string, hue: number): Promise<void> {
    try {
      const colorToUse = `custom:${hue}`;
      await updateCollectionCommand({
        id,
        color: colorToUse,
      });
    } catch (error) {
      console.error("Error changing collection color:", error);
      alert("Failed to change collection color");
      throw error;
    }
  }

  static parseCustomColor(color: string): number {
    if (color.startsWith("custom:")) {
      return parseInt(color.substring(7));
    }
    return 210;
  }
}
