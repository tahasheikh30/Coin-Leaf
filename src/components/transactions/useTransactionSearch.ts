"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { isFiltering, searchPath, type Filters } from "@/lib/txFilters";
import type { Transaction } from "@/lib/types";

const TYPING_PAUSE_MS = 300;

type Found = { items: Transaction[]; total: number };

// Finds transactions on the server, so a search covers every month. Only the answer to the latest search counts.
export function useTransactionSearch(filters: Filters, month: string, pageSize: number) {
  const active = isFiltering(filters);
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState("");
  const latest = useRef(0);

  const search = useCallback(
    async (offset = 0) => {
      const turn = ++latest.current;
      try {
        const page = await api<Found>(searchPath(filters, month, offset, pageSize));
        if (turn !== latest.current) return;
        setFound((before) => (offset && before ? { items: [...before.items, ...page.items], total: page.total } : page));
        setError("");
      } catch (e) {
        if (turn === latest.current) setError((e as Error).message);
      }
    },
    [filters, month, pageSize]
  );

  useEffect(() => {
    if (!active) {
      latest.current++;
      setFound(null);
      setError("");
      return;
    }
    // Wait a moment after typing.
    const timer = setTimeout(() => void search(), filters.q ? TYPING_PAUSE_MS : 0);
    return () => clearTimeout(timer);
  }, [active, search, filters.q]);

  return { active, found, error, search };
}
