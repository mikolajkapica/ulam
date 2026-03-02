export function pickDefined<T extends Record<string, unknown>>(
  input: T,
): Partial<T> {
  const patch: Partial<T> = {};

  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) {
      patch[key as keyof T] = value as T[keyof T];
    }
  }

  return patch;
}

export function hasChanges(patch: Record<string, unknown>): boolean {
  return Object.keys(patch).length > 0;
}
