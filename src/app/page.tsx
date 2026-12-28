import Link from "next/link";
import AppFooter from "@/components/AppFooter";
import LandingHeader from "@/components/LandingHeader";
import MonthCoin from "@/components/MonthCoin";
import WarmUp from "@/components/WarmUp";
import { money } from "@/lib/format";
import "./landing.css";

// A made-up month for the drawing at the top.
const SAMPLE = [2100, 900, 0, 3400, 1500, 6800, 2600, 1200, 0, 8900, 2300, 1700, 3100, 9800, 1400, 2700, 0, 4100, 1900, 3600, 7900, 2200, 1300, 4050];
const PLAN = 6000;
const MONTH = new Date(2026, 10, 15, 12);

const rs = (n: number) => money(n, "PKR");

const MADE_FOR = [
  { title: "Shares on the PSX", text: "Add what you hold and see live prices, your gain or loss, dividends after tax, and an alert when a share reaches your price.", sample: "MEBL, 800 shares", figure: 214720 },
  { title: "Gold by the tola", text: "Today's rate for 24, 22, 21 and 18 karat, counted into what you are worth. Use your jeweller's rate if you prefer it.", sample: "3 tola, 22 karat", figure: 1133000 },
  { title: "Zakat", text: "Works out what is due from the cash, gold and investments you already track, and shows how it got there.", sample: "Due this year", figure: 31250 },
  { title: "Borrowed money", text: "Mark it as borrowed when it arrives. You can spend it, but it never counts as income or inflates your savings.", sample: "From Ali, 5 November", figure: 40000 },
];

export default function Landing() {
  return (
    <div className="lp" id="top">
      <WarmUp />
      <LandingHeader />

      <main>
        <section className="lp-hero">
          <div className="lp-wrap lp-hero-in">
            <div>
              <h1>See what is left, every day of the month.</h1>
              <p className="lp-hero-copy">CoinLeaf adds up what you earn, holds back what you meant to save, and tells you what today can take. In rupees, on your phone and your laptop.</p>
              <div className="lp-cta-row">
                <Link href="/signup" className="lp-btn lp-btn-tomato">Create your free account</Link>
                <Link href="/login" className="lp-btn lp-btn-line">Log in</Link>
              </div>
            </div>
            <figure className="lp-coin">
              <MonthCoin date={MONTH} today={SAMPLE.length} spendByDay={SAMPLE} plan={PLAN} currency="PKR" />
              <figcaption>Each leaf is a day in a sample November. The longer it is, the more was spent. Past the dashed ring, it turns red. Touch one.</figcaption>
            </figure>
          </div>
        </section>

        <section id="how" className="lp-wrap lp-sum">
          <h2>One number, and how it got there</h2>
          <dl>
            <div><dt>Salary and side work</dt><dd>{rs(225000)}</dd></div>
            <div><dt>Saved first, because you said 20 percent</dt><dd>&minus; {rs(45000)}</dd></div>
            <div><dt>Spent so far</dt><dd>&minus; {rs(73450)}</dd></div>
            <div className="lp-total"><dt>Left to spend</dt><dd>{rs(106550)}</dd></div>
          </dl>
          <p>Seven days to go, so about {rs(15221)} a day. Buy a coffee and it moves. Rent, salary and subscriptions add themselves on the day they are due.</p>
        </section>

        <section id="app" className="lp-app">
          <div className="lp-wrap">
            <h2>Open it and you are already looking at the answer</h2>
          </div>
          <div className="lp-shots">
            <img className="lp-shot-wide" src="/shots/dashboard.webp" width={1440} height={960} alt="The CoinLeaf dashboard, showing what is left to spend, a bar for each day of the month, goals, and charts of earning and spending" />
            <img className="lp-shot-phone" src="/shots/phone.webp" width={780} height={1560} alt="CoinLeaf on a phone, showing upcoming bills and the lowest your cash is likely to go" />
          </div>
          <div className="lp-wrap lp-app-notes">
            <p><strong>Start with your bank statement.</strong> Drop in the CSV. CoinLeaf reads the columns, skips what is already there, and lets you undo it.</p>
            <p><strong>Know before the money runs out.</strong> See the lowest your cash will go in the next 90 days, with every bill on the way.</p>
            <p><strong>Share a budget, not a login.</strong> Family can add to a household. Your own records stay your own.</p>
          </div>
        </section>

        <section id="pakistan" className="lp-wrap lp-local">
          <h2>Made for money in Pakistan</h2>
          <ul>
            {MADE_FOR.map((m) => (
              <li key={m.title}>
                <h3>{m.title}</h3>
                <p>{m.text}</p>
                <div className="lp-sample">
                  <strong>{rs(m.figure)}</strong>
                  <span>{m.sample}</span>
                </div>
              </li>
            ))}
          </ul>
          <p className="lp-fine">Sample figures. Prices come from public market data and may be delayed. Nothing here is financial advice.</p>
        </section>

        <section id="privacy" className="lp-privacy">
          <div className="lp-wrap lp-privacy-in">
            <h2>Your numbers are nobody else&apos;s business</h2>
            <div>
              <p>Every request is checked against your account, and you can add a code from your phone at sign-in and a PIN on each device.</p>
              <p>AI is off until you switch it on. Download everything you have recorded whenever you like, or delete your account and all of it in one step.</p>
              <Link href="/privacy">Read the privacy policy</Link>
            </div>
          </div>
        </section>

        <section className="lp-wrap lp-close">
          <h2>How much is left today?</h2>
          <Link href="/signup" className="lp-btn lp-btn-tomato">Create your free account</Link>
        </section>
      </main>

      <AppFooter />
    </div>
  );
}
