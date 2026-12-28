"use client";

import { useState } from "react";
import { leafPath } from "@/lib/leaf";
import { money } from "@/lib/format";

const CORE = 66; // radius of the empty middle
const REACH = 118; // the longest a leaf can be
const BUD = 9;

// A middle vein, with side veins once the leaf is big enough to carry them.
function veins(length: number, width: number) {
  let d = `M0 -5V${-Math.round(length * 0.86)}`;
  if (length > 44)
    for (const at of [0.26, 0.4, 0.54, 0.68]) {
      const y = -Math.round(length * at);
      const x = Math.round(width * (0.62 - Math.abs(at - 0.42) * 0.7) * 10) / 10;
      d += `M${-x} ${y - 7}L0 ${y}L${x} ${y - 7}`;
    }
  return d;
}

const dayName = (year: number, month: number, day: number) => new Date(year, month, day).toLocaleDateString("en", { day: "numeric", month: "long" });

// The month as a coin made of leaves: one leaf a day, clockwise from the top, longer the more was spent that day.
// The dashed ring is what the month can afford per day, and leaves that grow past it turn tomato.
// Pointing at a leaf, or tapping it, puts that day in the middle.
export default function MonthCoin({ date, today, spendByDay, plan, currency }: { date: Date; today: number; spendByDay: number[]; plan: number | null; currency?: string }) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const days = new Date(year, month + 1, 0).getDate();
  const [picked, setPicked] = useState<number | null>(null);
  const most = Math.max(plan ?? 0, ...spendByDay, 1);
  // Square root, so that one day of rent does not shrink every other day to a speck. More money is still always longer.
  const lengthOf = (v: number) => (v > 0 ? Math.max(BUD + 9, Math.sqrt(v / most) * REACH) : BUD);
  const turn = 360 / days;
  const day = picked ?? today;
  const amount = spendByDay[day - 1] ?? 0;
  const over = plan === null ? 0 : spendByDay.slice(0, today).filter((v) => v > plan).length;

  return (
    <svg
      className="coin"
      viewBox="-190 -190 380 380"
      role="img"
      aria-label={`Spending for each day of ${date.toLocaleDateString("en", { month: "long" })} so far${plan !== null ? `. ${over} of ${today} days went over the plan of ${money(plan, currency)} a day` : ""}`}
      onPointerLeave={() => setPicked(null)}
    >
      <circle className="coin-core" r={CORE - 8} />
      {plan !== null && <circle className="coin-plan" r={CORE + lengthOf(plan)} />}
      {Array.from({ length: days }, (_, i) => {
        const n = i + 1;
        const spent = spendByDay[i] ?? 0;
        const later = n > today;
        const len = later ? BUD : lengthOf(spent);
        const wide = later || spent <= 0 ? 3.2 : 6.5 + (len / REACH) * 8.5;
        const kind = later ? "later" : spent <= 0 ? "quiet" : plan !== null && spent > plan ? "over" : "ok";
        return (
          <g key={n} transform={`rotate(${Math.round(i * turn * 100) / 100}) translate(0 ${-CORE})`} className={`coin-day coin-${kind}${n === picked ? " on" : ""}`} onPointerEnter={() => !later && setPicked(n)} onPointerDown={() => !later && setPicked(n)}>
            <g className="coin-grow">
              <path className="coin-leaf" d={leafPath(len, wide)} />
              {!later && len > 24 && <path className="coin-vein" d={veins(len, wide)} />}
            </g>
            <path className="coin-hit" d={`M-6 4L-17 ${-REACH - 4}H17L6 4Z`} />
          </g>
        );
      })}
      <text className="coin-amount" y={2} textAnchor="middle">{amount > 0 ? money(amount, currency) : "Nothing"}</text>
      <text className="coin-date" y={22} textAnchor="middle">{picked === null ? "spent today" : dayName(year, month, day)}</text>
    </svg>
  );
}
