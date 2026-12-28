"use client";

import { useCallback, useRef, useState } from "react";
import { useToast } from "@/components/Toast";
import type { NoteCategory } from "@/lib/preferences";

// Does something for the person: says so when it worked, or says why it did not. The result is null after a failure.
// `after` starts once it worked, usually to load the page's data again. Nobody waits for it, so a form closes at once.
export function useAction(after?: () => unknown, category?: NoteCategory) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const latest = useRef(after);
  latest.current = after;

  const run = useCallback(
    async <T>(job: () => Promise<T>, done?: string): Promise<{ value: T } | null> => {
      setBusy(true);
      try {
        const value = await job();
        if (done) toast.success(done, category ? { category } : undefined);
        void latest.current?.();
        return { value };
      } catch (e) {
        toast.error((e as Error).message);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [toast, category]
  );
  return { run, busy };
}
