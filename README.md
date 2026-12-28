# CoinLeaf (frontend)

Next.js 16 web app for the CoinLeaf personal finance tracker. It shows the screens and handles login through Supabase Auth.
All data comes from the backend API in its own repo (`spend-tracker-backend`). This app never talks to the database.

## Run locally
```
cp .env.example .env.local    # fill in the values
npm install
npm run dev                   # http://localhost:3000
```
Start the backend first (`http://localhost:4000` by default).

## How the code is organised
| Folder | What it holds |
| --- | --- |
| `src/app/` | The pages. A page loads its data, holds its actions and lays out the parts |
| `src/components/` | Parts used by the pages, grouped where there are many (`transactions/`, `stocks/`, `settings/`) |
| `src/components/form.tsx` | Labelled fields, the add and edit sheet, row buttons |
| `src/lib/` | Everything without a look: calculations, the API client, sessions, offline entries |

Four pieces do the repeating work, so a page should not do it by hand:
- `useData(path)` loads something and keeps it fresh, and ignores answers that arrive too late.
- `useAction(after)` runs a change, says whether it worked, then calls `after`, usually the `reload` of `useData`.
- `useEditor(blank)` is the state of a form that both adds and edits.
- `useEntry()` is one transaction being typed in, shared by the quick add sheet and the full form.

## Environment variables
These are public. Anyone using the site can see them, so never put a secret here.

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xvisnggmgcdctkibrmzl.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The publishable key (starts with `sb_publishable_`). Supabase > Project Settings > API Keys. |
| `NEXT_PUBLIC_API_URL` | The Render backend address, no trailing slash. Locally `http://localhost:4000`. |

`NEXT_PUBLIC_` values are baked in when the app is built, and they also set the Content Security Policy.
After changing one on Vercel, redeploy.

## Deploy to Vercel (do the backend first)
1. Deploy the backend to Render and copy its URL.
2. Push this repo to GitHub, then Vercel > Add New > Project > pick the repo. Framework is detected as Next.js.
3. Add the three environment variables above. Set `NEXT_PUBLIC_API_URL` to the Render URL.
4. Deploy and copy your Vercel address (for example `https://your-app.vercel.app`).
5. In Render, set `FRONTEND_URL` to that exact address and redeploy the backend. Without this the browser blocks every API call (CORS).
6. In Supabase > Authentication > URL Configuration:
   - Site URL: your Vercel address
   - Redirect URLs: add `https://your-app.vercel.app/auth/callback`
   Password reset and email confirmation links fail without this.

If you add a custom domain later, repeat steps 5 and 6 with the new address. Vercel preview deployments use different
addresses and will be blocked by CORS unless you add them to `FRONTEND_URL` (comma separated).

## Deploy to AWS Amplify
`amplify.jsonc` holds the build settings, so Amplify needs no other build setup.
1. In the Amplify console create an app from this GitHub repo, with `main` as the production branch.
2. Add the three environment variables above to the production environment **before the first build**. They are built into the site, so redeploy after changing one.
3. In Render, add the Amplify address to `FRONTEND_URL` (comma separated, no trailing slash).
4. In Supabase > Authentication > URL Configuration, add `https://<your-app>.amplify.app/auth/callback` to the Redirect URLs.

## What is in the app
- Sign up, log in, forgot and reset password
- Dashboard with earned vs spent for 6 months, spending by category and income by source
- Income sources, categories, transactions, budget rules (percent or fixed), PSX stock holdings. Everything can be edited, not just added and deleted
- Recurring bills and income (weekly, monthly, yearly) that are added automatically when due, with pause and resume
- Import a bank statement or another app's CSV: the columns are recognised, repeats are found, and an import can be undone. The file is read in the browser (`src/lib/statement.ts`)
- Upcoming: bills and paydays for the next 30 to 90 days, and the lowest your cash is likely to go
- Month and year reports, and suggestions for payments that look monthly but are still typed in by hand
- Search box (Ctrl+K or Cmd+K) for pages, adding an entry and past transactions. Select several transactions to move or delete them together
- Export transactions to CSV or everything to JSON, change time zone, delete the account (asks for the password again)
- Net worth in one number: cash, PSX stocks, gold (live rate with your own override), savings certificates, minus debts, with a daily trend
- PSX dividends (expected and received, tax withheld, yield) and price alerts in the app and by email
- Freelancer mode: average income, safe monthly budget, cash runway and a tax jar with payments
- Households: share transactions, categories, income sources, budgets and recurring items, with a personal/household switch
- Optional AI (OpenRouter): suggested categories you approve, and plain-English questions about your money
- Light and dark theme (saved in a cookie, so there is no flash), compact or comfortable density, and an animations switch
- Notifications: a bell with a list of what happened this session, plus pop-ups you can turn off per category
- Settings: account and password, notifications, display, features (freelancer, tax %, smooth budget, AI) and data and security. Display and notification choices are saved to the account (the `profiles.preferences` column) and cached on the device
- Installable on a phone (Add to Home Screen): bottom tab bar, app icon, offline notice. The service worker caches no pages or data

## Tests

```bash
npm test                # unit and component tests (Vitest, jsdom), about 1,000 tests
npm run test:coverage   # the same, with a coverage report (about 99% of lines)
npm run test:e2e        # browser tests with Playwright, desktop (1440 wide) and phone (390 wide)
```

- **Unit and component tests** live in `test/unit`. They cover the formatting and API helpers, the space and preference providers, every page and shared component (loading, empty, error and populated states, forms, payloads sent to the API, household versus personal behaviour), the sign-in pages and the request proxy (redirects and the nonce based CSP).
- **Browser tests** live in `e2e`. `e2e/mock-api.mjs` is a small in-memory stand-in for the Supabase auth server and the CoinLeaf API, so no real backend or database is needed. `npm run test:e2e` builds the app against it, starts both servers and walks through every page and the main flows. Set `CHROME_PATH` to use an installed Chrome instead of the Playwright download.
- GitHub Actions runs type checking, the unit tests with coverage and the browser tests on every pull request.

## Security notes
- A Content Security Policy with a fresh nonce per request is set in `src/proxy.ts`: no inline scripts or styles are allowed,
  and the browser may only contact this site, the API and Supabase. Because of the nonce every page renders on request
  (nothing is pre-built), which is slightly slower than static pages. Do not add inline `style={{...}}` props or
  `dangerouslySetInnerHTML`, because the policy will block them. Use CSS classes. `identity.css` is loaded last and holds the colours, type and shapes for both themes.
- Signing out clears messages, saved lists and the last user from the device (`src/lib/traces.ts`). Entries waiting to sync are kept for their owner.
- Changing or resetting a password signs out every other device. Settings also has a button for that.
- The service worker (`public/sw.js`) caches only the offline page and icon, never pages or API data. `worker-src` and `manifest-src` are limited to this site in the policy.
- Other headers (HSTS, frame blocking, nosniff, referrer and permissions policies) are in `next.config.mjs`.
- The browser holds only the Supabase login session and sends its token to the API with each request.
- `security/` has the OWASP ZAP plan and the scan results.
