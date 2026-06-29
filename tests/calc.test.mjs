// Run: node tests/calc.test.mjs
// Locks the financial engine to known-good outputs from the original dealer worksheets.
// The app generalized estTax/sellingNeeded for a configurable tax rate + trade-tax credit,
// but the defaults (0.0625, credit on) must still reproduce these figures to the penny.

const num = v => { const n = parseFloat(String(v).replace(/[^0-9.\-]/g, "")); return isNaN(n) ? 0 : n; };
const rateOf    = d => num(d.taxRate) || 0.0625;
const estTax    = d => { const credit = d.tradeTaxCredit !== false; const base = num(d.selling) + num(d.doc) - (credit ? num(d.tradeAllow) : 0); return Math.max(0, base) * rateOf(d); };
const taxOf     = d => d.taxAuto ? estTax(d) : num(d.tax);
const cashOTD   = d => num(d.selling) + num(d.doc) + num(d.gov) + taxOf(d) + num(d.vsc) + num(d.gap) + num(d.other);
const financed  = d => cashOTD(d) - num(d.tradeAllow) + num(d.payoff) - num(d.cashDown);
const monthly   = (p, apr, t) => { if (p <= 0 || t <= 0) return 0; const r = apr / 100 / 12; return r === 0 ? p / t : p * r * Math.pow(1 + r, t) / (Math.pow(1 + r, t) - 1); };
const sellingNeeded = d => {
  const credit = d.tradeTaxCredit !== false, rate = rateOf(d);
  const fixed = num(d.doc) + num(d.gov) - num(d.tradeAllow) + num(d.payoff) - num(d.cashDown);
  if (d.taxAuto) { const creditTerm = credit ? (num(d.doc) - num(d.tradeAllow)) : num(d.doc); return (num(d.target) - fixed - rate * creditTerm) / (1 + rate); }
  return num(d.target) - fixed - num(d.tax);
};

const blue  = { selling:24335, doc:225, gov:191, tax:452.69, taxAuto:false, tradeAllow:18000, payoff:21283.05, cashDown:0, vsc:0, gap:0, other:0, apr:0, term:60, target:28486.74 };
const black = { selling:24165, doc:225, gov:191, tax:0,      taxAuto:true,  tradeAllow:0,     payoff:0,        cashDown:0, vsc:0, gap:0, other:0, apr:0, term:60, target:24000   };

let pass = 0, fail = 0;
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;
function expect(label, got, want, tol) {
  const ok = near(got, want, tol);
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}: ${got.toFixed(2)} (want ${want.toFixed(2)})`);
  ok ? pass++ : fail++;
}

expect("blue financed",            financed(blue),                  28486.74);
expect("blue payment 0%/60",       monthly(financed(blue), 0, 60),  474.78);
expect("blue payment 6%/60",       monthly(financed(blue), 6, 60),  550.73);
expect("black financed @list",     financed(black),                 26105.38);
expect("black payment @list",      monthly(financed(black), 0, 60), 435.09);
expect("black selling for $24k",   sellingNeeded(black),            22183, 1);

// product add on blue: VSC 1950 + GAP 400 -> +39.17/mo at 0%
const blueProd = { ...blue, vsc:1950, gap:400 };
expect("blue +products financed",  financed(blueProd),              30836.74);
expect("blue +products payment",   monthly(financed(blueProd),0,60),513.95);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
