import Meter from "@/components/Meter";
import { money } from "@/lib/format";

type Row = { name: string; color: string; value: number };

// Where the money went, biggest first, with amounts you can read without hovering over a chart.
export default function Breakdown({ data, limit = 7 }: { data: Row[]; limit?: number }) {
  const total = data.reduce((a, d) => a + Number(d.value), 0);
  const sorted = [...data].sort((a, b) => b.value - a.value);
  const shown = sorted.length > limit ? sorted.slice(0, limit - 1) : sorted;
  const rest = sorted.slice(shown.length);
  const rows = rest.length ? [...shown, { name: `${rest.length} smaller ones`, color: "#a7b5a3", value: rest.reduce((a, d) => a + Number(d.value), 0) }] : shown;
  let x = 0;
  return (
    <div className="breakdown">
      <svg className="bd-bar" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
        {rows.map((r) => {
          const w = total > 0 ? (r.value / total) * 100 : 0;
          const rect = <rect key={r.name} x={x} width={Math.max(0, w - 0.4)} height="4" fill={r.color} />;
          x += w;
          return rect;
        })}
      </svg>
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
    </div>
  );
}

// The same idea with a bar per row, for longer lists.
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
