import { useCallback, useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";

/**
 * useState backed by localStorage. Only values set through the returned
 * setter are saved, so an unchosen default can change later.
 */
export function usePersistent<T>(
  key: string,
  initial: () => T,
  isValid: (value: unknown) => value is T = (value): value is T =>
    typeof value === typeof initial(),
) {
  const read = (fallback: () => T) => {
    try {
      const stored = localStorage.getItem(key);
      if (stored !== null) {
        const parsed: unknown = JSON.parse(stored);
        if (isValid(parsed)) return parsed;
      }
    } catch {}
    return fallback();
  };
  const [value, setValue] = useState<T>(() => read(initial));

  // Follow changes made in other tabs and pages (the about page, the anatomy
  // figure), so every open page shows the same theme and settings. Read what is
  // stored now, not the event's value, which may already be out of date; and
  // never write it back, or two tabs can keep undoing each other.
  const onStorage = useEffectEvent((event: StorageEvent) => {
    if (event.key === key) setValue(read(() => value));
  });
  useEffect(() => {
    const listener = (event: StorageEvent) => onStorage(event);
    addEventListener("storage", listener);
    return () => removeEventListener("storage", listener);
  }, []);

  const choose = useCallback(
    (next: T) => {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {}
      setValue(() => next);
    },
    [key],
  );

  return [value, choose] as const;
}

export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}
