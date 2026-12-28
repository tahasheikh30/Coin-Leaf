import { money } from "@/lib/format";

const W = 14; // the room one day gets
const H = 100;
const BAR = 5;
const GAP = (W - BAR) / 2;

// The month as a row of days: one bar per day, tall when you spent a lot.
// Days still to come are dots, and a dashed line marks the daily amount the month can afford.
export default function DayStrip({ daysInMonth, today, spendByDay, plan }: { daysInMonth: number; today: number; spendByDay: number[]; plan: number | null }) {
  const max = Math.max(plan ?? 0, ...spendByDay, 1) * 1.15;
  const planY = plan !== null ? H - (plan / max) * H : null;
  const width = daysInMonth * W;
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const labelled = new Set([1, 8, 15, 22, daysInMonth]);

  return (
    <div role="img" aria-label={`Spending for each day of the month so far${plan !== null ? `, with ${money(plan)} a day as the plan` : ""}`}>
      <svg className="daystrip" viewBox={`0 0 ${width} ${H + 2}`} preserveAspectRatio="none" aria-hidden="true">
        {days.map((day) => {
          const x = (day - 1) * W + GAP;
          const spent = spendByDay[day - 1] ?? 0;
          if (day > today || spent <= 0) return <path key={day} className={day > today ? "ds-dot ds-future" : "ds-dot ds-none"} d={`M${x + BAR / 2} ${H - 4}h0.01`} />;
          const h = Math.max((spent / max) * H, 3);
          return (
            <rect key={day} className={plan !== null && spent > plan ? "ds-over" : "ds-ok"} x={x} y={H - h} width={BAR} height={h} rx="1.5">
              <title>{`Day ${day}: ${money(spent)}`}</title>
            </rect>
          );
        })}
        {planY !== null && <line className="ds-plan" x1="0" x2={width} y1={planY} y2={planY} />}
        <line className="ds-base" x1="0" x2={width} y1={H + 1} y2={H + 1} />
      </svg>
      {/* Outside the drawing, which stretches to fit, so the numbers keep their shape. */}
      <div className="ds-labels" aria-hidden="true">
        {days.map((day) => (
          <span key={day}>
            {labelled.has(day) && day}
          </span>
        ))}
      </div>
    </div>
  );
}
