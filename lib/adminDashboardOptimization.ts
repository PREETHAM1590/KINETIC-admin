import { useCallback, useMemo, useRef, useState } from "react";

export interface AdminDashboardState<TMember = unknown, TBooking = unknown, TGymStats = unknown> {
  members: TMember[];
  bookings: TBooking[];
  gymStats: TGymStats | null;
  pagination: { page: number; pageSize: number };
}

export function buildVirtualWindow<T>(items: T[], page: number, pageSize: number): T[] {
  const safePage = Math.max(1, page);
  const safePageSize = Math.max(1, pageSize);
  const start = (safePage - 1) * safePageSize;
  return items.slice(start, start + safePageSize);
}

export function useDebouncedSearch<T>(
  searchFn: (query: string) => Promise<T[]>,
  initialDelay = 300,
) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<T[]>([]);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerSearch = useCallback((nextQuery: string) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(async () => {
      if (!nextQuery.trim()) {
        setResults([]);
        return;
      }

      try {
        const data = await searchFn(nextQuery);
        setResults(data);
      } catch {
        setResults([]);
      }
    }, initialDelay);
  }, [initialDelay, searchFn]);

  const setDebouncedQuery = useCallback((nextQuery: string) => {
    setQuery(nextQuery);
    triggerSearch(nextQuery);
  }, [triggerSearch]);

  const state = useMemo(() => ({ query, results, setQuery: setDebouncedQuery }), [query, results, setDebouncedQuery]);
  return state;
}
