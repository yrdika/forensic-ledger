# ForensicLedger

**Forensic Accounting & Financial Anomaly Workbench**

ForensicLedger is a 100% client-side audit workbench for examining general-ledger and accounts-payable extracts. It parses CSV/TSV files in the browser, runs Benford's Law tests, applies configurable forensic exception rules, scores vendor risk, and produces workpaper exports. No backend, account, or paid API is required.

**Privacy guarantee: 100% Client-Side — No Ledger Data Leaves Your Browser.**

Built for Syntax Hacks 2026 as a live, zero-cost demo for audit, ledger systems, financial risk, and supply-chain analytics.

## Why this exists

Auditors and forensic accountants often need a fast first-pass screen before a full engagement: digit conformity, split invoices under an approval limit, duplicate payments, round-number retainers, weekend postings, and unusual vendor prices. ForensicLedger puts those tests on one high-density workbench so a reviewer can load a ledger, tune thresholds, triage exceptions, and export a workpaper without sending sensitive books to a third-party service.

## Key features

- **Drag-and-drop ingestion** of CSV or TSV with automatic column mapping for Date, Amount, Vendor/Counterparty, Account/Category, Invoice/Ref ID, Description, and Approver/User, plus manual override dropdowns.
- **Three deterministic sample ledgers**, loadable in one click:
  1. *Apex Corp Q4 General Ledger* — about 1,200 postings with Benford distortion, split invoices under a $10,000 approval threshold, duplicate invoices, round-number consulting fees, weekend/after-hours postings, and vendor concentration.
  2. *Meridian Supply Chain AP Ledger* — about 800 procurement payments with supplier invoice splitting, duplicate payment attempts, and statistical price outliers.
  3. *Clean Baseline Ledger* — 1,000 Benford-compliant weekday transactions for contrast against anomalous books.
- **Benford's Law engine** for first-digit and second-digit tests, including observed vs. expected frequencies, Chi-square, MAD, and Nigrini conformity labels. Click a digit to inspect the underlying transactions.
- **Configurable exception rules** with live recomputation: threshold splitting, duplicate and near-duplicate invoices, round-number bias, weekend/after-hours postings, and account/vendor statistical outliers.
- **Vendor risk scoring** on a 0–100 scale with an interactive drill-down of triggered rules and flagged transactions.
- **Audit workpaper triage** with search, severity/rule filters, status (`Open`, `Investigating`, `Confirmed Exception`, `Cleared`), and notes persisted in `localStorage`.
- **One-click export** of a Markdown audit exception report, a print-ready summary, and a flagged-transactions CSV for Excel or workpaper import.

## Forensic methodology

All amounts are analyzed in absolute value. Zero amounts are excluded from Benford tests. Second-digit testing excludes amounts below 10 so padded single-digit values do not distort the distribution.

### Benford's Law

First-digit expected frequency for digit \(d \in \{1,\ldots,9\}\):

\[
P(d) = \log_{10}\left(1 + \frac{1}{d}\right)
\]

Second-digit expected frequency for digit \(d \in \{0,\ldots,9\}\):

\[
P(d) = \sum_{k=1}^{9} \log_{10}\left(1 + \frac{1}{10k + d}\right)
\]

Chi-square goodness of fit:

\[
\chi^2 = \sum_i \frac{(O_i - E_i)^2}{E_i}
\]

where \(E_i = n \cdot P(d_i)\). First-digit tests use 8 degrees of freedom (5% critical value 15.507). Second-digit tests use 9 degrees of freedom (5% critical value 16.919). The reported p-value is the chi-square upper tail.

Mean Absolute Deviation:

\[
\mathrm{MAD} = \frac{1}{k} \sum_{i=1}^{k} \left| \hat{p}_i - p_i \right|
\]

Nigrini conformity bands used by the workbench:

| Test | Close | Acceptable | Marginally Acceptable | Nonconforming |
| --- | --- | --- | --- | --- |
| First digit | MAD ≤ 0.006 | ≤ 0.012 | ≤ 0.015 | > 0.015 |
| Second digit | MAD ≤ 0.008 | ≤ 0.012 | ≤ 0.016 | > 0.016 |

### Threshold splitting / structuring

For each vendor, the engine collects payments whose absolute amounts fall between a configurable floor and ceiling of the approval limit (defaults: 75% to 99.9% of $10,000). Inside a rolling window (default 7 days), a cluster of two or more such payments whose sum exceeds the approval limit is flagged as possible structuring.

### Duplicate and near-duplicate invoices

A transaction is flagged when:

- its invoice / reference ID appears more than once after case-insensitive normalization, or
- the same vendor posts the same amount (to the cent) inside the duplicate window (default 14 days).

### Round-number bias

Amounts at or above a floor (default $1,000) that are exact multiples of a configured unit (default $500) are flagged. Exact thousands at or above $5,000 receive medium severity.

### Weekend and after-hours postings

Saturday and Sunday entries are flagged. If the source timestamp includes a time, entries before 08:00 or at/after the configured business-hours end (default 18:00) are also flagged.

### Statistical outliers

Within each vendor or account group that meets the minimum size (default 8), amounts are tested on a log scale so ordinary right-skewed spend does not flood the workpaper. The modified Z-score follows Iglewicz and Hoaglin:

\[
M_i = \frac{0.6745 \,(x_i - \tilde{x})}{\mathrm{MAD}}
\]

A high-side payment is flagged when \(M_i\) exceeds the sensitivity threshold (default 3.5) **and** the log amount sits above the Tukey IQR fence \(Q_3 + k \cdot \mathrm{IQR}\) (default \(k = 1.5\)).

### Vendor risk score

Each vendor receives a composite score from 0 to 100:

| Component | Weight | Scaling |
| --- | --- | --- |
| Flagged share of vendor spend | 30 | flagged exposure / vendor spend |
| Absolute flagged exposure | 15 | flagged dollars / $75,000, capped at 1 |
| Rule diversity | 25 | distinct triggered rules / 4 |
| Spend concentration | 20 | vendor spend / ledger spend, full weight at 15% |
| Exception volume | 10 | flagged transactions / 8, capped at 1 |

Bands: Low 0–24, Moderate 25–49, Elevated 50–74, High 75–100.

## Local setup

Requirements: Node.js 20+ and npm.

```bash
npm install
npm test
npm run dev
```

Then open the local Vite URL (default `http://localhost:5173`).

Production build and preview:

```bash
npm run build
npm run preview
```

The production build is a static site. Any static host can serve the `dist/` folder. Because the app is entirely client-side, judges can also open a hosted build with no server-side secrets or environment variables.

## GitHub Pages

The Vite config uses `base: './'`, so the same build works locally and under a project path such as `https://yrdika.github.io/forensic-ledger/`.

On GitHub:

1. Push this repository to `yrdika/forensic-ledger`.
2. In **Settings → Pages**, set the source to **GitHub Actions**.
3. Push to `main`, or run the **Deploy GitHub Pages** workflow manually.

The workflow in `.github/workflows/deploy-pages.yml` installs dependencies, builds `dist/`, and publishes the static site. No paid hosting or API keys are required.

## How to demo

1. Click **Apex Corp Q4 General Ledger**. Confirm first-digit MAD is Nonconforming and the KPI strip shows flagged exposure.
2. Click a Benford bar, for example digit 9, and inspect the filtered transactions.
3. Lower the approval limit or widen the splitting window and watch the exception counts recompute.
4. Open **Northbridge Advisory LLC** in the vendor table and review the drill-down.
5. In the workpaper, set a row to **Investigating**, add a note, reload the page, and confirm the triage state persists.
6. Export the Markdown report and flagged CSV.
7. Load **Clean Baseline Ledger** and confirm the contrast: Acceptable/Close conformity and no exception flags under default rules.

## Tech stack

- Vite
- React 19
- TypeScript
- Tailwind CSS
- Recharts
- Vitest

No paid APIs, analytics SDKs, or remote model calls are used.

## Project layout

```
src/
  components/     Workbench UI
  data/           Deterministic sample-ledger generators
  lib/            Parsing, Benford, rules, risk, export
  types.ts        Shared domain types
```

Unit tests live next to the forensic modules and cover Benford frequencies, MAD, Chi-square, threshold splitting, duplicates, outliers, risk scoring, CSV mapping, and the built-in samples.

## Acknowledgments & AI Disclosure

This project was built for Syntax Hacks 2026.

Open-source libraries:

- [React](https://react.dev/) and [React DOM](https://react.dev/)
- [Vite](https://vite.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Recharts](https://recharts.org/)
- [Vitest](https://vitest.dev/)

Forensic methods follow widely published audit analytics, including Benford's Law first- and second-digit tests, Nigrini's MAD conformity ranges, chi-square goodness of fit, Iglewicz–Hoaglin modified Z-scores, and Tukey IQR fences.

AI-assisted coding: the application was designed and implemented with AI assistance (Grok / Cursor) for scaffolding, algorithm implementation, tests, and documentation. All calculations run locally in the browser. Sample ledgers are synthetic and deterministic; they do not contain real client data.

## License

MIT. See [LICENSE](LICENSE).
