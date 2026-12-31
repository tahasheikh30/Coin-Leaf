"use client";

import Link from "next/link";
import { money, shortDate } from "@/lib/format";
import type { Forecast } from "@/lib/types";
import { useData } from "@/lib/useData";

// The next few bills and paydays on the dashboard.
export default function ComingUp() {
  const { data } = useData<Forecast>("/forecast?days=30");
  const items = data?.items ?? [];
  return (
    <section className="sec">
      <div className="sec-head">
        <h2 className="sec-title">Coming up</h2>
        <Link href="/upcoming" className="sec-link">
          Next 60 days
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="empty empty-wide">
          Nothing due in the next 30 days. <Link href="/recurring" className="link">Add a bill that repeats</Link>
        </p>
      ) : (
        <ul className="ledger">
          {items.slice(0, 4).map((i) => (
            <li key={`${i.id}-${i.date}`}>
              <span className="ledger-main">
                {i.note || (i.type === "income" ? "Income" : "Bill")}
                <span className="ledger-sub">{shortDate(i.date)}</span>
              </span>
              <span className={`ledger-amt ${i.type === "income" ? "pos" : ""}`}>
                {i.type === "income" ? "+" : "-"}
                {money(i.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
