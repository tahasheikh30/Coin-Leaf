"use client";

import dynamic from "next/dynamic";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { ShareList } from "@/components/Breakdown";
import { api, peek } from "@/lib/api";
import { money, monthLabel } from "@/lib/format";
import type { YearlyReport } from "@/lib/types";

const MonthlyChart = dynamic(() => import("@/components/DashboardCharts").then((m) => m.MonthlyChart), { ssr: false, loading: () => <div className="skeleton skeleton-chart" aria-hidden="true" /> });
const longMonth = (key: string) => new Date(`${key}-01T00:00:00`).toLocaleDateString("en", { month: "long" });
const FIRST_YEAR = 2020;

// The whole year at a glance: every month, the best and worst of them, and where the money went.
export default function YearReport() {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const path = `/reports/yearly?year=${year}`;
  const [report, setReport] = useState<YearlyReport | null>(() => peek<YearlyReport>(path) ?? null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    setError("");
    api<YearlyReport>(path)
      .then((r) => live && setReport(r))
      .catch((e) => {
        if (!live) return;
        setReport(null);
        setError((e as Error).message);
      });
    return () => {
      live = false;
    };
  }, [path]);

  const t = report?.totals;
  return (
    <>
      <div className="report-toolbar">
        <div className="report-nav">
          <button type="button" className="report-step" onClick={() => setYear(year - 1)} disabled={year <= FIRST_YEAR} aria-label="Previous year">
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <strong className="report-month" aria-live="polite">{year}</strong>
          <button type="button" className="report-step" onClick={() => setYear(year + 1)} disabled={year >= thisYear} aria-label="Next year">
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!report && !error && <p className="muted">Loading...</p>}

      {report && t && (
        <>
          <div className="grid grid-3 mb-16">
            <div className="card">
              <div className="stat-label">Earned</div>
              <div className="stat-value pos">{money(t.income)}</div>
              {t.previousIncome > 0 && <p className="report-vs">{Number(report.year) - 1}: {money(t.previousIncome)}</p>}
            </div>
            <div className="card">
              <div className="stat-label">Spent</div>
              <div className="stat-value">{money(t.spent)}</div>
              <p className="report-vs">{money(t.averageSpent)} in an average month</p>
              {t.previousSpent > 0 && <p className="report-vs">{Number(report.year) - 1}: {money(t.previousSpent)}</p>}
            </div>
            <div className="card">
              <div className="stat-label">{t.net < 0 ? "Overspent" : "Left over"}</div>
              <div className={`stat-value ${t.net < 0 ? "neg" : "pos"}`}>{money(Math.abs(t.net))}</div>
              <p className="report-vs">{t.savingsRate !== null && t.net >= 0 ? `${t.savingsRate}% of what you earned` : t.savingsRate === null ? "No income recorded" : "More went out than came in"}</p>
            </div>
          </div>

          {t.income === 0 && t.spent === 0 ? (
            <p className="empty">Nothing was recorded in {report.year}.</p>
          ) : (
            <>
              <section className="sec">
                <h2 className="sec-title">Month by month</h2>
                <div className="chart-box">
                  <MonthlyChart data={report.months.map((m) => ({ month: monthLabel(m.month).slice(0, 3), Income: m.income, Spent: m.spent }))} />
                </div>
                {report.best && report.worst && (
                  <p className="year-note">
                    {longMonth(report.best.month)} was the best month, with {money(report.best.net)} {report.best.net < 0 ? "short" : "left over"}. {longMonth(report.worst.month)} was the tightest, at {money(report.worst.net)}.
                  </p>
                )}
              </section>
              <div className="split">
                <section className="sec">
                  <h2 className="sec-title">Where it went</h2>
                  {report.categories.length === 0 ? <p className="empty">No spending recorded.</p> : (
                    <ShareList label="Spending by category" rows={report.categories.map((c) => ({ ...c, note: c.previous > 0 ? `${money(c.previous)} the year before` : undefined }))} />
                  )}
                </section>
                <section className="sec">
                  <h2 className="sec-title">Where it came from</h2>
                  {report.sources.length === 0 ? <p className="empty">No income recorded.</p> : <ShareList label="Income by source" rows={report.sources} />}
                </section>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
