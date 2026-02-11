import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type WithoutChild<T> = T extends { child?: unknown }
  ? Omit<T, "child">
  : T;
export type WithoutChildren<T> = T extends { children?: unknown }
  ? Omit<T, "children">
  : T;
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & {
  ref?: U | null;
};

// Convert HSL to hex color
function hslToHex(h: number, s: number, l: number): string {
  l /= 100;
  const a = (s * Math.min(l, 1 - l)) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function hslColors(hue: number) {
  return {
    bgFrom: hslToHex(hue, 75, 20),
    bgTo: hslToHex(hue, 80, 15),
    spine: hslToHex(hue, 70, 25),
    accent: hslToHex(hue, 60, 75),
    line: hslToHex(hue, 70, 50),
  };
}

export type TextbookColor = {
  /** Gradient start hex */
  bgFrom: string;
  /** Gradient end hex */
  bgTo: string;
  /** Spine background hex */
  spine: string;
  /** Text/accent hex */
  accent: string;
  /** Header line hex */
  line: string;
  /** Color ID stored in DB */
  id: string;
};

// Textbook color palette - persistent colors for collections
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
