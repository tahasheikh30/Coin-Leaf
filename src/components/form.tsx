import { Plus } from "lucide-react";
import { cloneElement, useId, type FormEvent, type ReactElement, type ReactNode } from "react";
import Sheet from "@/components/Sheet";
import type { Category, IncomeSource } from "@/lib/types";

// A label tied to its control, so screen readers name it and a tap on the label lands in the box.
export function Field({ label, className = "", children }: { label: string; className?: string; children: ReactElement<{ id?: string }> }) {
  const generated = useId();
  const id = children.props.id ?? generated;
  return (
    <div className={`field ${className}`.trim()}>
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id })}
    </div>
  );
}

// The options of a select, from a table of value to label.
export const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));

// A category for money going out, or a source for money coming in.
export function LinkField({ type, cats, sources, categoryId, sourceId, onChange }: { type: "income" | "expense"; cats: Category[]; sources: IncomeSource[]; categoryId: string; sourceId: string; onChange: (patch: { categoryId?: string; sourceId?: string }) => void }) {
  const expense = type === "expense";
  return (
    <Field label={expense ? "Category" : "Source"} key={type}>
      <select value={expense ? categoryId : sourceId} onChange={(e) => onChange(expense ? { categoryId: e.target.value } : { sourceId: e.target.value })}>
        <option value="">{expense ? "Uncategorized" : "Other"}</option>
        {(expense ? cats : sources).map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

// The ids to send with it. Only the one that fits the type counts.
export const linksOf = (v: { type: "income" | "expense"; categoryId: string; sourceId: string }) => ({
  category_id: v.type === "expense" && v.categoryId ? v.categoryId : null,
  income_source_id: v.type === "income" && v.sourceId ? v.sourceId : null,
});

type EditorSheetProps = {
  open: boolean;
  editing?: boolean;
  title: string;
  submit: string;
  onSubmit: () => unknown;
  onClose: () => void;
  cancellable?: boolean; // a Cancel button while editing
  accent?: boolean;
  error?: string;
  before?: ReactNode;
  after?: ReactNode;
  children: ReactNode;
};

// The form for adding and editing something, in a sheet.
export function EditorSheet({ open, editing = false, title, submit, onSubmit, onClose, cancellable = true, accent, error, before, after, children }: EditorSheetProps) {
  function send(e: FormEvent) {
    e.preventDefault();
    void onSubmit();
  }
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <form className="sheet-form" onSubmit={send}>
        {error && <div className="error">{error}</div>}
        {before}
        <div className="row">
          {children}
          <button className={`btn ${accent ? "btn-accent" : "btn-primary"}`}>{editing ? "Save" : submit}</button>
          {editing && cancellable && (
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
          )}
        </div>
        {after}
      </form>
    </Sheet>
  );
}

export function AddButton({ onClick, children = "Add" }: { onClick: () => void; children?: ReactNode }) {
  return (
    <button className="btn btn-accent" onClick={onClick}>
      <Plus size={16} aria-hidden="true" /> {children}
    </button>
  );
}

// The last cell of a table row. `first` goes before Edit, children between Edit and Delete.
export function RowActions({ onEdit, onDelete, first, children }: { onEdit?: () => void; onDelete: () => void; first?: ReactNode; children?: ReactNode }) {
  return (
    <td className="text-right nowrap cell-actions">
      {first}
      {onEdit && (
        <button className="btn btn-ghost btn-small" onClick={onEdit}>
          Edit
        </button>
      )}
      {children}
      <button className="btn btn-danger" onClick={onDelete}>
        Delete
      </button>
    </td>
  );
}

export function Stat({ label, tone = "", children }: { label: string; tone?: string; children: ReactNode }) {
  return (
    <div className="card">
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${tone}`.trim()}>{children}</div>
    </div>
  );
}
