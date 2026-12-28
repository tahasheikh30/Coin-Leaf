"use client";

import { Field, options, RowActions } from "@/components/form";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import { KIND_LABEL, type IncomeSource } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useData } from "@/lib/useData";
import { useEditor } from "@/lib/useEditor";

export default function IncomePage() {
  const { data: items = [], error, reload } = useData<IncomeSource[]>("/income-sources");
  const { run } = useAction(reload);
  const form = useEditor(() => ({ name: "", kind: "job" as IncomeSource["kind"], amount: "" }));

  function startEdit(i: IncomeSource) {
    form.edit(i.id, { name: i.name, kind: i.kind, amount: String(i.expected_monthly) });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { name, kind, amount } = form.values;
    const editing = form.id;
    const saved = await run(
      () => api(editing ? `/income-sources/${editing}` : "/income-sources", { method: editing ? "PATCH" : "POST", body: { name, kind, expected_monthly: Number(amount || 0) } }),
      editing ? "Income source updated" : "Income source added"
    );
    if (saved) form.close();
  }

  function remove(id: string) {
    if (confirm("Delete this income source? Past transactions stay, just unlinked.")) void run(() => api(`/income-sources/${id}`, { method: "DELETE" }), "Income source deleted");
  }

  return (
    <>
      <div className="page-head">
        <h1>Income sources</h1>
        <span className="muted">Expected monthly total: {money(items.reduce((a, i) => a + Number(i.expected_monthly), 0))}</span>
      </div>

      <form className="card mb-16" onSubmit={save}>
        <h2>{form.id ? "Edit source" : "Add a source"}</h2>
        {error && <div className="error">{error}</div>}
        <div className="row">
          <Field label="Name">
            <input required {...form.bind("name")} placeholder="e.g. Salary" />
          </Field>
          <Field label="Type">
            <select {...form.bind("kind")}>{options(KIND_LABEL)}</select>
          </Field>
          <Field label="Expected monthly">
            <input type="number" min="0" step="0.01" {...form.bind("amount")} />
          </Field>
          <button className="btn btn-primary">{form.id ? "Save" : "Add"}</button>
          {form.id && (
            <button type="button" className="btn btn-ghost" onClick={form.close}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="card table-wrap">
        {items.length === 0 ? (
          <p className="muted">No income sources yet. Use Add for your job or side hustle.</p>
        ) : (
          <table className="table table-stack">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th className="text-right">Expected monthly</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td data-label="Name">{i.name}</td>
                  <td data-label="Type">
                    <span className="badge">{KIND_LABEL[i.kind]}</span>
                  </td>
                  <td data-label="Expected monthly" className="text-right">{money(Number(i.expected_monthly))}</td>
                  <RowActions onEdit={() => startEdit(i)} onDelete={() => remove(i.id)} />
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
