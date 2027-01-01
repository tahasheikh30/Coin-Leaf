"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import Breakdown, { topRows } from "@/components/Breakdown";
import ComingUp from "@/components/ComingUp";
import DashboardGoals from "@/components/DashboardGoals";
import DayStrip from "@/components/DayStrip";
import MoveMoney from "@/components/MoveMoney";
import { money, monthKey, monthLabel, shortDate } from "@/lib/format";
import { useSpace } from "@/lib/space";
import type { DashboardData, Profile, Transaction } from "@/lib/types";
import { useData } from "@/lib/useData";

const NONE: Transaction[] = [];

const chartFallback = () => <div className="skeleton skeleton-chart" aria-hidden="true" />;
const MonthlyChart = dynamic(() => import("@/components/DashboardCharts").then((m) => m.MonthlyChart), { ssr: false, loading: chartFallback });
const CategoryChart = dynamic(() => import("@/components/DashboardCharts").then((m) => m.CategoryChart), { ssr: false, loading: chartFallback });

function greeting(name: string | null) {
  const h = new Date().getHours();
  const part = h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  return name ? `${part}, ${name.split(" ")[0]}` : part;
}

export default function DashboardPage() {
  const month = monthKey(new Date());
  const { data, error, reload } = useData<DashboardData>(`/dashboard?month=${month}`);
  const { data: txs = NONE } = useData<Transaction[]>(`/transactions?month=${month}`);
  const { data: profile } = useData<Profile>("/profile");
  const { isHousehold } = useSpace();
  const [moving, setMoving] = useState(false);

  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const todayN = now.getDate();
  const daysLeft = daysInMonth - todayN + 1;

  const spendByDay = useMemo(() => {
    const out = Array<number>(daysInMonth).fill(0);
    for (const t of txs) if (t.type === "expense") out[Number(t.occurred_on.slice(8, 10)) - 1] += Number(t.amount);
    return out;
  }, [txs, daysInMonth]);

  if (error) return <div className="error">{error}</div>;
  if (!data)
    return (
      <div aria-busy="true" aria-label="Loading your dashboard">
        <div className="skeleton skeleton-hero" />
        <div className="grid grid-2 mb-16">
          <div className="skeleton skeleton-chart" />
          <div className="skeleton skeleton-chart" />
        </div>
      </div>
    );

  const monthly = data.monthly.map((m) => ({ month: monthLabel(m.month), Income: m.income, Spent: m.spent }));
  const borrowed = data.borrowed ?? 0;
  const budgetable = data.income + borrowed - data.setAside - (data.taxSetAside ?? 0);
  const hasIncome = data.income + borrowed > 0;
  const plan = hasIncome && budgetable > 0 ? budgetable / daysInMonth : null;
  const categories = topRows(data.byCategory);
  const left = data.leftToSpend;
  const carried = data.carriedOver ?? 0;
  // Money carried over is something to spend even before this month's first income arrives.
  const hasMoney = hasIncome || carried > 0;
  const perDay = left > 0 ? left / daysLeft : 0;

  return (
    <>
      <div className="page-head">
        <h1>{greeting(profile?.full_name ?? null)}</h1>
        <span className="muted">{now.toLocaleDateString("en", { month: "long", year: "numeric" })}</span>
      </div>

      <section className="hero-plate hero-month" aria-label="This month">
        <div>
          {hasMoney ? (
            <>
              <p className="hero-kicker">{left >= 0 ? "Left to spend this month" : "Over this month's income by"}</p>
              <p className={`hero-figure ${left < 0 ? "over" : ""}`}>{money(Math.abs(left))}</p>
              <p className="hero-line">
                {left > 0
                  ? `That is about ${money(perDay)} a day for the ${daysLeft} day${daysLeft === 1 ? "" : "s"} left.`
                  : left === 0
                    ? "Every rupee of this month's income is spoken for."
                    : "Spending is ahead of what came in. Pause the extras until more arrives."}
              </p>
              {carried > 0 && <p className="hero-line">Includes {money(carried)} carried over from earlier months.</p>}
            </>
          ) : (
            <>
              <p className="hero-kicker">Spent so far this month</p>
              <p className="hero-figure">{money(data.spent)}</p>
              <p className="hero-line">
                No income recorded yet. <Link href="/transactions">Add what you earned</Link> to see what is left to spend.
              </p>
            </>
          )}
          {!isHousehold && (
            <button type="button" className="hero-link" onClick={() => setMoving(true)}>
              Move money to savings
            </button>
          )}
        </div>

        <div className="hero-strip">
          <DayStrip daysInMonth={daysInMonth} today={todayN} spendByDay={spendByDay} plan={plan} />
          <p className="hero-legend">
            {plan !== null && (
              <>
                <span className="lg lg-ok" /> within plan <span className="lg lg-over" /> over plan
              </>
            )}
            <span>{plan !== null ? `Dashed line is ${money(plan)} a day.` : "One bar for each day's spending."}</span>
          </p>
        </div>

        <dl className="hero-stats">
          <div>
            <dt>Earned</dt>
            <dd>{money(data.income)}</dd>
          </div>
          {borrowed > 0 && (
            <div>
              <dt>Borrowed</dt>
              <dd>{money(borrowed)}</dd>
            </div>
          )}
          <div>
            <dt>Spent</dt>
            <dd>{money(data.spent)}</dd>
          </div>
          <div>
            <dt>Set aside</dt>
            <dd>{money(data.setAside)}</dd>
          </div>
          {data.movedToSavings ? (
            <div>
              <dt>{data.movedToSavings > 0 ? "To savings" : "Back from savings"}</dt>
              <dd>{money(Math.abs(data.movedToSavings))}</dd>
            </div>
          ) : null}
          {data.taxSetAside ? (
            <div>
              <dt>For tax</dt>
              <dd>{money(data.taxSetAside)}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      <MoveMoney open={moving} onClose={() => setMoving(false)} onDone={reload} />
      <DashboardGoals />

      <div className="split">
        <section className="sec">
          <h2 className="sec-title">Earned and spent, six months</h2>
          <div className="chart-box">
            <MonthlyChart data={monthly} />
          </div>
        </section>

        <section className="sec">
          <h2 className="sec-title">Where this month went</h2>
          {data.byCategory.length === 0 ? (
            <p className="empty">Nothing spent yet this month. Press the plus button when you do.</p>
          ) : (
            <div className="where">
              <div className="chart-box chart-box-pie">
                <CategoryChart data={categories} />
              </div>
              <Breakdown rows={categories} />
            </div>
          )}
        </section>
      </div>

      <div className="split">
        <section className="sec">
          <div className="sec-head">
            <h2 className="sec-title">Latest</h2>
            <Link href="/transactions" className="sec-link">
              All transactions
            </Link>
          </div>
          {data.recent.length === 0 ? (
            <p className="empty">Your first transaction will show up here.</p>
          ) : (
            <ul className="ledger">
              {data.recent.map((t) => (
                <li key={t.id}>
                  <span className="ledger-main">
                    {t.note || (t.borrowed ? "Borrowed money" : t.type === "income" ? "Income" : "Expense")}
                    <span className="ledger-sub">{shortDate(t.occurred_on)}</span>
                  </span>
                  <span className={`ledger-amt ${t.type === "income" ? "pos" : ""}`}>
                    {t.type === "income" ? "+" : "-"}
                    {money(Number(t.amount))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div>
        <ComingUp />
        <section className="sec">
          <h2 className="sec-title">Income this month</h2>
          {data.bySource.length === 0 ? (
            <p className="empty">No income recorded yet this month.</p>
          ) : (
            <ul className="ledger">
              {data.bySource.map((s) => (
                <li key={s.name}>
                  <span className="ledger-main">{s.name}</span>
                  <span className="ledger-amt pos">{money(s.value)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        </div>
      </div>
    </>
  );
}
