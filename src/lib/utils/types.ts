type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, Extract<K, keyof T>>
  : never;

export type WithoutChild<T> = DistributiveOmit<T, "child">;
export type WithoutChildren<T> = DistributiveOmit<T, "children">;
export type WithoutChildrenOrChild<T> = DistributiveOmit<
  T,
  "child" | "children"
>;
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & {
  ref?: U | null;
};
