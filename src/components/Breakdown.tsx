import Meter from "@/components/Meter";
import { money } from "@/lib/format";

type Row = { name: string; color: string; value: number };

// The biggest first, with the small ones added together.
export function topRows(data: Row[], limit = 7): Row[] {
  const sorted = data.map((d) => ({ ...d, value: Number(d.value) })).sort((a, b) => b.value - a.value);
  if (sorted.length <= limit) return sorted;
  const rest = sorted.slice(limit - 1);
  return [...sorted.slice(0, limit - 1), { name: `${rest.length} smaller ones`, color: "#a7b5a3", value: rest.reduce((a, d) => a + d.value, 0) }];
}

// Where the money went, with amounts you can read without hovering over a chart.
export default function Breakdown({ rows }: { rows: Row[] }) {
  const total = rows.reduce((a, r) => a + r.value, 0);
  return (
    <ul className="bd-list">
      {rows.map((r) => (
        <li key={r.name}>
          <svg className="bd-dot" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <rect width="10" height="10" rx="3" fill={r.color} />
          </svg>
          <span className="bd-name">{r.name}</span>
          <span className="bd-pct">{total > 0 ? Math.round((r.value / total) * 100) : 0}%</span>
          <span className="bd-amt">{money(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

// A list with a bar per row, for longer lists.
export function ShareList({ rows, label }: { rows: { name: string; total: number; share: number; note?: string }[]; label: string }) {
  const top = Math.max(1, ...rows.map((r) => r.total));
  return (
    <ul className="share-list" aria-label={label}>
      {rows.map((r) => (
        <li key={r.name}>
          <span className="share-top">
            <strong>{r.name}</strong>
            <span>{money(r.total)}</span>
          </span>
          <Meter value={(r.total / top) * 100} label={`${r.name}, compared with the biggest`} />
          <span className="muted fs-sm">
            {r.share}% of the total{r.note ? `. ${r.note}` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}
