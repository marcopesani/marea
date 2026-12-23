import { useSyncExternalStore } from "react";

const KEY = "marea-model-favourites";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The favourite versions of this browser, saved as "round model". */
export function useFavourites() {
  const saved = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY) ?? "[]",
    () => "[]",
  );
  const all: string[] = JSON.parse(saved);
  const totals = new Map<string, number>();
  for (const one of all) {
    const model = one.split(" ")[1];
    totals.set(model, (totals.get(model) ?? 0) + 1);
  }
  return {
    has: (round: string, model: string) => all.includes(`${round} ${model}`),
    toggle(round: string, model: string) {
      const one = `${round} ${model}`;
      const next = all.includes(one) ? all.filter((other) => other !== one) : [...all, one];
      localStorage.setItem(KEY, JSON.stringify(next));
      listeners.forEach((listener) => listener());
    },
    totals: [...totals].sort((a, b) => b[1] - a[1]),
  };
}
