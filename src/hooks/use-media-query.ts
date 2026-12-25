"use client";

import { useSyncExternalStore } from "react";

const storeCache = new Map<
  string,
  {
    subscribe: (onStoreChange: () => void) => () => void;
    getSnapshot: () => boolean;
  }
>();

function getMediaStore(query: string) {
  let store = storeCache.get(query);
  if (store) return store;
  store = {
    subscribe: (onStoreChange: () => void) => {
      if (
        typeof window === "undefined" ||
        typeof window.matchMedia !== "function"
      ) {
        return () => {};
      }
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onStoreChange);
      return () => mq.removeEventListener("change", onStoreChange);
    },
    getSnapshot: () => {
      if (
        typeof window === "undefined" ||
        typeof window.matchMedia !== "function"
      ) {
        return false;
      }
      return window.matchMedia(query).matches;
    },
  };
  storeCache.set(query, store);
  return store;
}

/**
 * Hydration-safe media query hook backed by `useSyncExternalStore`.
 * Always evaluates to `false` on SSR so initial hydration matches cleanly.
 */
export function useMediaQuery(query: string): boolean {
  const store = getMediaStore(query);
  return useSyncExternalStore(store.subscribe, store.getSnapshot, () => false);
}
