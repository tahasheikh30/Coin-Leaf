import { Camera, Pencil, Trash2 } from "lucide-react";
import { memo } from "react";
import { longDate, money } from "@/lib/format";
import type { Transaction } from "@/lib/types";

export type RowHandlers = { onPick: (id: string) => void; onView: (t: Transaction) => void; onEdit: (t: Transaction) => void; onDelete: (t: Transaction) => void };
type RowProps = RowHandlers & { t: Transaction; label: string; picking: boolean; picked: boolean };

// Rows only draw again when their own transaction changes, so ticking one of a hundred stays instant.
const Row = memo(function Row({ t, label, picking, picked, onPick, onView, onEdit, onDelete }: RowProps) {
  const income = t.type === "income";
  const amount = money(Number(t.amount));
  return (
    <tr className={picked ? "tx-picked" : undefined}>
      <td data-label="Date">
        {picking && <input type="checkbox" className="tx-pick" checked={picked} onChange={() => onPick(t.id)} aria-label={`Select ${label}, ${amount}, ${longDate(t.occurred_on)}`} />}
        {longDate(t.occurred_on)}
      </td>
      <td data-label="Details">
        <div className="cell-main">
          {label}
          {t.note && <div className="muted fs-sm">{t.note}</div>}
          {!!t.tags?.length && (
            <div className="tag-row">
              {t.tags.map((g) => (
                <span className="tag-chip tag-chip-static" key={g}>{g}</span>
              ))}
            </div>
          )}
          {t.recurring_id && <div className="muted fs-sm">Repeats automatically</div>}
        </div>
      </td>
      <td data-label="Type">
        <span className={`badge ${income ? "" : "badge-expense"}`}>{t.borrowed ? "borrowed" : t.type}</span>
      </td>
      <td data-label="Amount" className={`text-right ${income ? "pos" : "neg"}`}>
        {income ? "+" : "-"}
        {amount}
      </td>
      <td className="text-right nowrap cell-actions">
        {t.receipt_path && (
          <button className="btn btn-ghost btn-small photo-btn" aria-label={`View photo for ${label}`} onClick={() => onView(t)}>
            <Camera size={14} aria-hidden="true" /> <span className="btn-word">Photo</span>
          </button>
        )}
        <button className="btn btn-ghost btn-small" onClick={() => onEdit(t)}>
          <Pencil className="only-phone" size={16} aria-hidden="true" />
          <span className="btn-word">Edit</span>
        </button>
        <button className="btn btn-danger" onClick={() => onDelete(t)}>
          <Trash2 className="only-phone" size={16} aria-hidden="true" />
          <span className="btn-word">Delete</span>
        </button>
      </td>
    </tr>
  );
});

export default function TransactionTable({ items, names, picked, ...handlers }: RowHandlers & { items: Transaction[]; names: Map<string, string>; picked: Set<string> | null }) {
  const labelOf = (t: Transaction) => {
    if (t.type === "expense") return names.get(t.category_id ?? "") ?? "Uncategorized";
    return t.borrowed ? "Borrowed" : (names.get(t.income_source_id ?? "") ?? "Other");
  };
  return (
    <table className="table table-stack tx-table">
      <thead>
        <tr>
          <th>Date</th>
          <th>Details</th>
          <th>Type</th>
          <th className="text-right">Amount</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {items.map((t) => (
          <Row key={t.id} t={t} label={labelOf(t)} picking={!!picked} picked={!!picked?.has(t.id)} {...handlers} />
        ))}
      </tbody>
    </table>
  );
}
