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

// Textbook color palette - persistent colors for collections
export const TEXTBOOK_COLORS = [
  {
    bg: "from-rose-900 to-rose-950",
    spine: "bg-rose-800",
    accent: "text-rose-200",
    line: "#be185d", // rose-600
    id: "rose",
  },
  {
    bg: "from-emerald-900 to-emerald-950",
    spine: "bg-emerald-800",
    accent: "text-emerald-200",
    line: "#059669", // emerald-600
    id: "emerald",
  },
  {
    bg: "from-indigo-900 to-indigo-950",
    spine: "bg-indigo-800",
    accent: "text-indigo-200",
    line: "#4f46e5", // indigo-600
    id: "indigo",
  },
  {
    bg: "from-amber-900 to-amber-950",
    spine: "bg-amber-800",
    accent: "text-amber-200",
    line: "#d97706", // amber-600
    id: "amber",
  },
  {
    bg: "from-sky-900 to-sky-950",
    spine: "bg-sky-800",
    accent: "text-sky-200",
    line: "#0284c7", // sky-600
    id: "sky",
  },
  {
    bg: "from-violet-900 to-violet-950",
    spine: "bg-violet-800",
    accent: "text-violet-200",
    line: "#7c3aed", // violet-600
    id: "violet",
  },
  {
    bg: "from-orange-900 to-orange-950",
    spine: "bg-orange-800",
    accent: "text-orange-200",
    line: "#ea580c", // orange-600
    id: "orange",
  },
];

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

export type TextbookColor = {
  bg: string;
  spine: string;
  accent: string;
  line: string;
  id: string;
  isCustom?: boolean;
};

export function getTextbookColorById(colorId: string): TextbookColor {
  // Handle custom hue colors stored as "custom:240" (hue value 0-360)
  if (colorId.startsWith("custom:")) {
    const hue = parseInt(colorId.substring(7));

    // Generate colors with consistent saturation and lightness
    const mainColor = hslToHex(hue, 70, 50); // Main color
    const darkColor1 = hslToHex(hue, 75, 20); // Gradient start (darker)
    const darkColor2 = hslToHex(hue, 80, 15); // Gradient end (darkest)
    const spineColor = hslToHex(hue, 70, 25); // Spine color
    const accentColor = hslToHex(hue, 60, 75); // Accent/text color (lighter)

    return {
      bg: `${darkColor1},${darkColor2}`, // Gradient colors as comma-separated
      spine: spineColor,
      accent: accentColor,
      line: mainColor,
      id: colorId,
      isCustom: true, // Flag to indicate this is a custom color
    };
  }
  return TEXTBOOK_COLORS.find((c) => c.id === colorId) || TEXTBOOK_COLORS[0];
}

export function getTextbookColorByIndex(index: number) {
  return TEXTBOOK_COLORS[index % TEXTBOOK_COLORS.length];
}
