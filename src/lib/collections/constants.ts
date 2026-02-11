import { hslColors } from "$lib/utils";

export type TextbookColor = {
  bgFrom: string;
  bgTo: string;
  spine: string;
  accent: string;
  line: string;
  id: string;
};

export const TEXTBOOK_COLORS: readonly TextbookColor[] = [
  { ...hslColors(346), id: "rose", line: "#be185d" },
  { ...hslColors(160), id: "emerald", line: "#059669" },
  { ...hslColors(239), id: "indigo", line: "#4f46e5" },
  { ...hslColors(38), id: "amber", line: "#d97706" },
  { ...hslColors(199), id: "sky", line: "#0284c7" },
  { ...hslColors(263), id: "violet", line: "#7c3aed" },
  { ...hslColors(25), id: "orange", line: "#ea580c" },
];

export function getTextbookColorById(colorId: string): TextbookColor {
  if (colorId.startsWith("custom:")) {
    const hue = parseInt(colorId.substring(7));
    return { ...hslColors(hue), id: colorId };
  }
  return TEXTBOOK_COLORS.find((c) => c.id === colorId) || TEXTBOOK_COLORS[0];
}
