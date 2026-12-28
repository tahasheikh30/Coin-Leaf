"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import Tabs from "@/components/Tabs";
import { api, peek } from "@/lib/api";
import { money, shortDate } from "@/lib/format";
import { useSpace } from "@/lib/space";
import { FREQUENCY_LABEL, type Forecast, type UpcomingItem } from "@/lib/types";

const BalanceChart = dynamic(() => import("@/components/DashboardCharts").then((m) => m.TrendChart), { ssr: false, loading: () => <div className="skeleton skeleton-chart" aria-hidden="true" /> });

type Range = "30" | "60" | "90";
const RANGES: { id: Range; label: string }[] = [
  { id: "30", label: "30 days" },
  { id: "60", label: "60 days" },
  { id: "90", label: "90 days" },
];

const monthTitle = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en", { month: "long", year: "numeric" });
const weekday = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en", { weekday: "long" });

function byMonth(items: UpcomingItem[]) {
  const out = new Map<string, UpcomingItem[]>();
  for (const i of items) out.set(i.date.slice(0, 7), [...(out.get(i.date.slice(0, 7)) ?? []), i]);
  return [...out.entries()];
}

export default function UpcomingPage() {
  const { isHousehold } = useSpace();
  const [range, setRange] = useState<Range>("60");
  const path = `/forecast?days=${range}`;
  const [data, setData] = useState<Forecast | null>(() => peek<Forecast>(path) ?? null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    setError("");
    api<Forecast>(path)
      .then((d) => live && setData(d))
      .catch((e) => live && setError((e as Error).message));
    return () => {
      live = false;
    };
  }, [path]);

  const short = !!data?.lowest && data.lowest.balance < 0;

  return (
    <>
      <div className="page-head">
        <h1>Upcoming</h1>
        <Tabs tabs={RANGES} value={range} onChange={setRange} label="How far ahead" />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <div className="skeleton skeleton-hero" aria-busy="true" aria-label="Loading what is coming up" />}

      {data && (
        <>
          <section className="hero-plate" aria-label="Forecast">
            {data.startingCash !== null && data.lowest ? (
              <>
                <p className="hero-kicker">{short ? "You could run short by" : "Lowest your cash is likely to go"}</p>
                <p className={`hero-figure hero-figure-sm ${short ? "over" : ""}`}>{money(Math.abs(data.lowest.balance))}</p>
                <p className="hero-line">
                  Around {shortDate(data.lowest.date)}, starting from {money(data.startingCash)} in cash today.
                  {data.everydaySpend !== null ? ` This counts your usual ${money(data.everydaySpend)} a day on top of the bills below.` : " Everyday spending is not counted yet, because there are not two weeks of it to go by."}
                </p>
              </>
            ) : (
              <>
                <p className="hero-kicker">Bills in the next {range} days</p>
                <p className="hero-figure hero-figure-sm">{money(data.bills)}</p>
                <p className="hero-line">
                  {isHousehold ? (
                    "A household has no cash balance of its own, so this shows what is due and when."
                  ) : (
                    <>
                      <Link href="/net-worth">Add your cash in Net worth</Link> to see whether it will last.
                    </>
                  )}
                </p>
              </>
            )}
            <dl className="hero-stats">
              <div>
                <dt>Coming in</dt>
                <dd>{money(data.income)}</dd>
              </div>
              <div>
                <dt>Bills</dt>
                <dd>{money(data.bills)}</dd>
              </div>
            </dl>
          </section>

          {data.balance.length > 0 && (
            <section className="sec">
              <h2 className="sec-title">Cash, day by day</h2>
              <div className="chart-box">
                <BalanceChart data={data.balance.map((b) => ({ label: shortDate(b.date), value: b.balance }))} name="Cash" />
              </div>
              <p className="muted fs-sm">An estimate from your repeating items and your cash in Net worth. Savings goals are left out.</p>
            </section>
          )}

          {data.items.length === 0 ? (
            <p className="empty">
              Nothing repeating is due in this period. <Link href="/recurring" className="link">Add rent, salary or a subscription</Link>
            </p>
          ) : (
            byMonth(data.items).map(([month, items]) => (
              <section className="sec" key={month}>
                <h2 className="sec-title">{monthTitle(items[0].date)}</h2>
                <ul className="ledger">
                  {items.map((i) => (
                    <li key={`${i.id}-${i.date}`}>
                      <span className="ledger-main">
                        {i.note || (i.type === "income" ? "Income" : "Bill")}
                        <span className="ledger-sub">
                          {weekday(i.date)}, {shortDate(i.date)}. {FREQUENCY_LABEL[i.frequency]}
                        </span>
                      </span>
                      <span className={`ledger-amt ${i.type === "income" ? "pos" : ""}`}>
                        {i.type === "income" ? "+" : "-"}
                        {money(i.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </>
  );
}
