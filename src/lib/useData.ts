"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, peek } from "@/lib/api";

const known = <T>(path: string | null) => (path ? peek<T>(path) : undefined);

// What a page shows from one address of the API (null for nothing). The last known answer is there straight away
// while a fresh copy loads. If the address changes (another month, say), the old answer stays until the new one is
// in, and a late answer for the old address is ignored.
export function useData<T>(path: string | null) {
  const [data, setData] = useState<T | undefined>(() => known<T>(path));
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(path !== null);
  const latest = useRef(0);
  const shownPath = useRef(path);

  const reload = useCallback(async () => {
    if (!path) return;
    const turn = ++latest.current;
    const current = () => turn === latest.current;
    setLoading(true);
    try {
      const answer = await api<T>(path);
      if (!current()) return;
      shownPath.current = path;
      setData(answer);
      setError("");
    } catch (e) {
      if (!current()) return;
      setError((e as Error).message);
      // Never leave another address's answer under this one's error.
      if (shownPath.current !== path) setData(undefined);
    } finally {
      if (current()) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    if (shownPath.current !== path) {
      setError("");
      const cached = known<T>(path);
      if (cached !== undefined) {
        shownPath.current = path;
        setData(cached);
      }
    }
    void reload();
    return () => {
      latest.current++;
    };
  }, [path, reload]);

  return { data, error, loading, loaded: data !== undefined || !loading, reload };
}
