"use client";

import { useState } from "react";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

// The state behind a form that both adds and edits. `blank` gives the values of an empty form.
export function useEditor<V extends object>(blank: () => V) {
  const [state, setState] = useState(() => ({ open: false, id: null as string | null, values: blank() }));
  const set = (patch: Partial<V>) => setState((s) => ({ ...s, values: { ...s.values, ...patch } }));
  return {
    open: state.open,
    id: state.id, // what is being edited, or null when adding
    values: state.values,
    set,
    // Connects a control to one value: <input {...form.bind("name")} />
    bind: <K extends keyof V>(key: K) => ({
      value: state.values[key] as string,
      onChange: (e: React.ChangeEvent<Control>) => set({ [key]: e.target.value } as unknown as Partial<V>),
    }),
    add: (values: Partial<V> = {}) => setState({ open: true, id: null, values: { ...blank(), ...values } }),
    edit: (id: string, values: V) => setState({ open: true, id, values }),
    close: () => setState({ open: false, id: null, values: blank() }),
  };
}
export type Editor<V extends object> = ReturnType<typeof useEditor<V>>;

// Optional numbers in a form are text: empty means "not given".
export const optionalNumber = (text: string) => (text ? Number(text) : null);
export const textOf = (value: number | string | null | undefined) => (value == null ? "" : String(value));
