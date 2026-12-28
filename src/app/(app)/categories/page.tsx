"use client";

import { AddButton, EditorSheet, Field, RowActions } from "@/components/form";
import { api } from "@/lib/api";
import type { Category } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useData } from "@/lib/useData";
import { useEditor } from "@/lib/useEditor";

const DEFAULT_COLOR = "#8fa98a";

function Swatch({ color }: { color: string }) {
  // An SVG fill attribute is allowed by the Content Security Policy, a style attribute is not.
  return (
    <svg className="swatch" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill={color} />
    </svg>
  );
}

export default function CategoriesPage() {
  const { data: items = [], error, reload } = useData<Category[]>("/categories");
  const { run } = useAction(reload);
  const form = useEditor(() => ({ name: "", color: DEFAULT_COLOR }));

  async function save() {
    const editing = form.id;
    const saved = await run(
      () => api(editing ? `/categories/${editing}` : "/categories", { method: editing ? "PATCH" : "POST", body: form.values }),
      editing ? "Category updated" : "Category added"
    );
    if (saved) form.close();
  }

  function remove(id: string) {
    if (confirm("Delete this category? Past expenses stay, shown as Uncategorized.")) void run(() => api(`/categories/${id}`, { method: "DELETE" }), "Category deleted");
  }

  return (
    <>
      <div className="page-head">
        <h1>Categories</h1>
        <AddButton onClick={() => form.add()} />
        <span className="muted">{items.length} categories</span>
      </div>

      <EditorSheet open={form.open} editing={!!form.id} title={form.id ? "Edit category" : "Add a category"} submit="Add" onSubmit={save} onClose={form.close} error={error}>
        <Field label="Name">
          <input required maxLength={40} {...form.bind("name")} placeholder="e.g. Groceries" />
        </Field>
        <Field label="Colour" className="field-narrow">
          <input type="color" {...form.bind("color")} className="color-input" />
        </Field>
      </EditorSheet>

      <div className="card table-wrap">
        {items.length === 0 ? (
          <p className="muted">No categories yet.</p>
        ) : (
          <table className="table table-stack">
            <thead>
              <tr>
                <th>Category</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <td data-label="Category">
                    <span className="flex-center-gap">
                      <Swatch color={c.color} />
                      {c.name}
                    </span>
                  </td>
                  <RowActions onEdit={() => form.edit(c.id, { name: c.name, color: c.color })} onDelete={() => remove(c.id)} />
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
