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
    bg: "from-stone-800 to-stone-900",
    spine: "bg-stone-700",
    accent: "text-stone-300",
    line: "#78716c", // stone-600
    id: "stone",
  },
  {
    bg: "from-teal-900 to-teal-950",
    spine: "bg-teal-800",
    accent: "text-teal-200",
    line: "#0d9488", // teal-600
    id: "teal",
  },
];

export function getTextbookColorById(colorId: string) {
  return TEXTBOOK_COLORS.find((c) => c.id === colorId) || TEXTBOOK_COLORS[0];
}

export function getTextbookColorByIndex(index: number) {
  return TEXTBOOK_COLORS[index % TEXTBOOK_COLORS.length];
}
