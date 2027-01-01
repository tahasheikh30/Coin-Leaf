"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import Tabs from "@/components/Tabs";
import { money, shortDate } from "@/lib/format";
import { useSpace } from "@/lib/space";
import { FREQUENCY_LABEL, type Forecast, type UpcomingItem } from "@/lib/types";
import { useData } from "@/lib/useData";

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

// The two figures people mean by "what I have now": what this month leaves to spend, and the cash in the bank.
function WhatYouHave({ leftToSpend, cash }: { leftToSpend: number; cash: number | null }) {
  return (
    <dl className="hero-stats" aria-label="What you have now">
      <div>
        <dt>{leftToSpend >= 0 ? "Left to spend this month" : "Over this month's income by"}</dt>
        <dd>{money(Math.abs(leftToSpend))}</dd>
      </div>
      {cash !== null && (
        <div>
          <dt>Cash in the bank</dt>
          <dd>{money(cash)}</dd>
        </div>
      )}
    </dl>
  );
}

export default function UpcomingPage() {
  const { isHousehold } = useSpace();
  const [range, setRange] = useState<Range>("30");
  const { data, error } = useData<Forecast>(`/forecast?days=${range}`);

  const short = !!data?.lowest && data.lowest.balance < 0;
  const days = Number(range);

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
          {data.items.length === 0 ? (
            // Without any repeating bills or income there is nothing to forecast, and a cash figure built only
            // from past spending would mislead, so ask for the real inputs instead.
            <section className="hero-plate" aria-label="Nothing due">
              <p className="hero-kicker">Nothing repeating is due in the next {range} days</p>
              <p className="hero-line">
                Add rent, salary and subscriptions as repeating items, and this page will list what is due and show whether your cash will last.
              </p>
              <p className="hero-line">
                <Link href="/recurring">Add rent, salary or a subscription</Link>
              </p>
              <WhatYouHave leftToSpend={data.leftToSpend} cash={data.startingCash} />
            </section>
          ) : (
            <>
              <section className="hero-plate" aria-label="Bills and income due">
                <p className="hero-kicker">Bills due in the next {range} days</p>
                <p className="hero-figure hero-figure-sm">{money(data.bills)}</p>
                <p className="hero-line">
                  {data.income > 0 ? `${money(data.income)} is coming in over the same period.` : "No repeating income is due in this period."}
                </p>
                <WhatYouHave leftToSpend={data.leftToSpend} cash={data.startingCash} />
              </section>

              {byMonth(data.items).map(([month, items]) => (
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
              ))}

              <section className="sec" aria-label="Cash outlook">
                <h2 className="sec-title">Cash outlook</h2>
                {data.startingCash !== null && data.lowest ? (
                  <>
                    <p className="outlook-kicker">{short ? "You could run short by" : "Lowest your cash is likely to go"}</p>
                    <p className={`outlook-figure ${short ? "over" : ""}`}>{money(Math.abs(data.lowest.balance))}</p>
                    <p className="muted">Around {shortDate(data.lowest.date)}.</p>
                    <p className="muted fs-sm">
                      How this is worked out: {money(data.startingCash)} in cash today
                      {data.everydaySpend !== null ? `, minus your usual ${money(data.everydaySpend)} a day on everything that does not repeat (${money(data.everydaySpend * days)} over ${days} days)` : ""}
                      , plus the income and minus the bills listed above. Savings goals are left out. "Left to spend this month" is a separate figure from your income, so it is not added on top.
                      {data.everydaySpend === null && " Everyday spending is not counted yet, because there are not two weeks of it to go by."}
                    </p>
                    {data.income === 0 && (
                      <p className="muted fs-sm">
                        No repeating income is counted, so no pay is added. <Link href="/recurring" className="link">Add your salary as a repeating item</Link> to include it.
                      </p>
                    )}
                    {data.balance.length > 0 && (
                      <div className="chart-box">
                        <BalanceChart data={data.balance.map((b) => ({ label: shortDate(b.date), value: b.balance }))} name="Cash" />
                      </div>
                    )}
                  </>
                ) : (
                  <p className="muted">
                    {isHousehold ? (
                      "A household has no cash balance of its own, so this page shows what is due and when."
                    ) : (
                      <>
                        <Link href="/net-worth" className="link">Add your cash in Net worth</Link> to see whether it will last.
                      </>
                    )}
                  </p>
                )}
              </section>
            </>
          )}
        </>
      )}
    </>
  );
}
