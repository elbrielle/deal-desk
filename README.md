# Deal Desk — car-deal grader

A phone-first calculator for the dealership desk. Plug in the dealer's live numbers and each
deal gets graded **bad · okay · good · excellent** across price, rate, fees, add-ons, and
trade — benchmarked to mid-2026 market data. One or many deals at once. Built to read in seconds
while you're in the room.

## Use it

Open `index.html` in any browser. No build, no install, no internet required (Google Fonts is the
only external request, and it degrades to system fonts offline). Your numbers save to **this device
only** (localStorage) — nothing is uploaded anywhere.

In the room:

1. Set your **credit tier** and **New/Used** per deal (drives the APR grade).
2. Type the dealer's **selling price**, then the **MSRP** (and a fair/market price if you researched
   one). Price is 38% of the grade — until you enter MSRP the deal is capped at "good" with a prompt.
3. Fill **fees, tax, trade, products, financing** as the dealer quotes them.
4. Watch each card flip. **Green/cyan = winning. Amber = fixable. Red = a real problem — see the flag.**
5. The **dimension chips** (Price · APR · Add-ons · Fees · Trade) show *where* a deal wins or loses.
6. Add more deals with **+ Add a deal**; the sticky topbar shows your weakest grade and combined totals.

## How the grade works

| Dimension | Weight | Graded against |
|---|---:|---|
| **Price** | 38% | Discount off MSRP (or vs a market price). Below invoice / ≥8% off → excellent; **above MSRP (ADM) → hard-stop bad** |
| **APR** | 24% | Avg rate for your credit tier + new/used (Experian, Jun 2026). ≤2.9% promo → excellent; >market+2 pts → bad. Term ≥84 mo caps the deal at okay |
| **Add-ons** | 16% | Fair ceilings: GAP ≤ $500, VSC ≤ $2,500. Un-itemized add-on → hard stop |
| **Fees** | 10% | Texas $225 presumed-reasonable doc-fee cap; junk-fee awareness |
| **Trade** | 12% | Allowance vs the ACV you enter (KBB/Carvana). Surfaces the trade **sales-tax savings** |

Weighted score → **Excellent ≥85 · Good ≥70 · Okay ≥50 · Bad <50**. Hard stops (markup over MSRP,
un-itemized junk, negative equity on a clean deal, a >84-month term) force **bad** regardless of the rest.
Dimensions you leave blank are excluded, except **price** — without it the tool won't claim "excellent."

All thresholds and the market rates live in the **"Today's market rates"** panel and the `CONFIG` block
at the top of the `<script>` — fully editable. Benchmarks: Experian/Edmunds/Bankrate (APR), FTC CARS
Rule + Texas Comptroller/OCCC (fees, tax), CarEdge (add-ons), as of June 2026.

> Estimates only, not financial advice. Tax is a clean-rate model — type the buyer's-order figure via
> the **auto/manual** toggle on the tax field for the exact amount.

## Deploy to GitHub Pages

```
# from this folder
git init && git add -A && git commit -m "Deal Desk"
gh repo create deal-desk --private --source=. --push     # private keeps your numbers off the public web
```

Then in the repo: **Settings → Pages → Deploy from a branch → `main` / `/ (root)`**. Live in ~1 min at
`https://<you>.github.io/deal-desk/`.

**Privacy:** the seed defaults contain your real payoff, trade, and VINs (your call, for the 24-hour
window). Keep the repo **private**, or click **"Scrub personal data"** in the app and commit before
making it public. No name/address/phone is ever in the code.

## Test

```
node tests/calc.test.mjs    # locks the money math to the worksheet (8 passing)
node tests/grade.test.mjs   # locks the grading engine (20 passing)
```

The grading functions in `tests/grade.test.mjs` mirror those in `index.html` — keep them in sync if you
tune the engine.
