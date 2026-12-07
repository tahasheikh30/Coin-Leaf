"use client";

import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, peek } from "@/lib/api";
import { money } from "@/lib/format";
import type { MetalRate, Rates } from "@/lib/types";

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" });

function RateCard({ title, note, rate }: { title: string; note: string; rate: MetalRate | null }) {
  return (
    <div className="card rate-card" data-testid={`rate-${title.toLowerCase()}`}>
      <div className="stat-label">{title} <span className="muted">({note})</span></div>
      {rate ? (
        <>
          <div className="stat-value">{money(rate.perTola)}</div>
          <p className="report-vs">per tola</p>
          <p className="report-vs">{money(rate.perGram)} per gram</p>
          <p className="report-vs">
            {rate.stale ? "Last known price from " : "Updated "}
            {timeOf(rate.fetchedAt)}
          </p>
        </>
      ) : (
        <p className="muted mt-0">The {title.toLowerCase()} price is not available right now. Try again in a few minutes.</p>
      )}
    </div>
  );
}

export default function RatesPage() {
  const [rates, setRates] = useState<Rates | null>(() => peek<Rates>("/rates") ?? null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [tola, setTola] = useState("1");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRates(await api<Rates>("/rates"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const qty = Math.max(0, Number(tola) || 0);

  return (
    <>
      <div className="page-head">
        <h1>Gold and silver</h1>
        <button type="button" className="btn btn-ghost btn-small" onClick={load} disabled={loading} aria-label="Refresh rates">
          <RefreshCw size={15} aria-hidden="true" /> {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {!rates && !error && <p className="muted">Loading...</p>}

      {rates && (
        <>
          <div className="grid grid-2 mb-16">
            <RateCard title="Gold" note="24 karat" rate={rates.gold} />
            <RateCard title="Silver" note="pure" rate={rates.silver} />
          </div>

          <section className="sec">
            <h2 className="sec-title">Value of your weight</h2>
            <div className="card">
              <div className="field">
                <label htmlFor="rates-tola">Weight in tola</label>
                <input id="rates-tola" type="number" min="0" step="any" inputMode="decimal" value={tola} onChange={(e) => setTola(e.target.value)} />
              </div>
              <p className="report-vs">That is {(qty * rates.gramsPerTola).toFixed(2)} grams.</p>
              <ul className="ledger">
                <li>
                  <span className="ledger-main">Gold, 24 karat</span>
                  <span className="ledger-amt" data-testid="rates-gold-value">{rates.gold ? money(qty * rates.gold.perTola) : "Not available"}</span>
                </li>
                <li>
                  <span className="ledger-main">Silver</span>
                  <span className="ledger-amt" data-testid="rates-silver-value">{rates.silver ? money(qty * rates.silver.perTola) : "Not available"}</span>
                </li>
              </ul>
            </div>
          </section>

          <p className="muted fs-sm">
            One tola is {rates.gramsPerTola.toFixed(3)} grams. These are international market prices converted to rupees. Jewellers and bullion dealers in Pakistan usually charge more, so treat this as a guide.
          </p>
        </>
      )}
    </>
  );
}
