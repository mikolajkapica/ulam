export function createMediaQuery(query: string) {
  let mediaQuery: MediaQueryList;
  let matches = false;
  const subscribers: Set<(matches: boolean) => void> = new Set();

  if (typeof window !== "undefined") {
    mediaQuery = window.matchMedia(query);
    matches = mediaQuery.matches;

    const handler = (e: MediaQueryListEvent) => {
      matches = e.matches;
      subscribers.forEach((subscriber) => subscriber(matches));
    };

    mediaQuery.addEventListener("change", handler);

    return {
      subscribe: (subscriber: (matches: boolean) => void) => {
        subscribers.add(subscriber);
        subscriber(matches);
        return () => subscribers.delete(subscriber);
      },
      get matches() {
        return matches;
      },
      destroy: () => {
        mediaQuery.removeEventListener("change", handler);
        subscribers.clear();
      },
    };
  }

  return {
    subscribe: (subscriber: (matches: boolean) => void) => {
      subscriber(matches);
      return () => {};
    },
    get matches() {
      return matches;
    },
    destroy: () => {},
  };
}
