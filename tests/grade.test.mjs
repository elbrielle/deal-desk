// Run: node tests/grade.test.mjs
// Locks the GRADING engine to expected bad/okay/good/excellent outcomes.
// The functions below MIRROR the engine in index.html — keep them in sync.
// (index.html is the single source of truth; this asserts its intended behavior.)

const CONFIG = {
  aprTiers: { new:{superPrime:4.66,prime:6.27,nearPrime:9.57,subprime:13.17}, used:{superPrime:7.70,prime:9.98,nearPrime:14.49,subprime:19.42} },
  promoAprMax:2.9, aprOkayDelta:0.5, aprBadDelta:2.0, term:{warn:72,cap:84},
  price:{excellentPct:0.08,goodPct:0.03,okayPct:0.02,vsMktExcellent:0.97,vsMktOkay:1.03,vsMktStop:1.10},
  fees:{docGreat:150,docReasonable:225,docHigh:400,docEgregious:800},
  addons:{gapFair:500,gapOkay:700,gapRipoff:800,vscFair:2500,vscOkay:3000,vscRipoff:4000,otherFair:300,otherHigh:1000},
  trade:{fairPct:0.95,lowballPct:0.90}, tax:{defaultRate:0.0625},
  weights:{price:38,apr:24,addons:16,fees:10,trade:12}, bands:{excellent:85,good:70,okay:50}
};
const num = v => { const n = parseFloat(String(v).replace(/[^0-9.\-]/g,"")); return isNaN(n)?0:n; };
const LRANK = {bad:1,okay:2,good:3,excellent:4};
const scoreToLevel = s => s>=CONFIG.bands.excellent?"excellent":s>=CONFIG.bands.good?"good":s>=CONFIG.bands.okay?"okay":"bad";
const marketApr = d => { const c=d.condition==="used"?"used":"new"; const t=CONFIG.aprTiers[c]; return t[d.creditTier||"prime"]??t.prime; };

function gradePrice(d){
  const selling=num(d.selling),msrp=num(d.msrp),market=num(d.market),inc=Math.max(0,num(d.incentives));
  if(selling<=0||(!msrp&&!market)) return {key:"price",level:"na",score:null};
  if(msrp&&selling>msrp) return {key:"price",level:"bad",score:5,stop:true};
  const eff=Math.max(0,selling-inc); let score;
  if(market){ const r=eff/market; if(r>CONFIG.price.vsMktStop) return {key:"price",level:"bad",score:8,stop:true};
    score=r<=CONFIG.price.vsMktExcellent?95:r<=1.0?80:r<=CONFIG.price.vsMktOkay?56:30; }
  else { const disc=(msrp-eff)/msrp; score=disc>=CONFIG.price.excellentPct?95:disc>=CONFIG.price.goodPct?80:disc>=CONFIG.price.okayPct?58:disc>0?45:35; }
  return {key:"price",level:scoreToLevel(score),score};
}
function gradeApr(d){
  const apr=num(d.apr),term=num(d.term),mkt=marketApr(d); let score,stop=false,cap=null;
  if(apr<=CONFIG.promoAprMax){ score=apr===0?100:95; }
  else { const delta=apr-mkt; score=delta<=0?86:delta<=CONFIG.aprOkayDelta?72:delta<=CONFIG.aprBadDelta?52:22; }
  if(term>CONFIG.term.cap){ stop=true; cap="bad"; score=Math.min(score,20); }
  else if(term>=CONFIG.term.cap){ cap="okay"; score=Math.min(score,52); }
  else if(term>CONFIG.term.warn){ score=Math.min(score,62); }
  return {key:"apr",level:stop?"bad":scoreToLevel(score),score,stop,cap};
}
function gradeAddons(d){
  const vsc=num(d.vsc),gap=num(d.gap),other=num(d.other),sum=vsc+gap+other;
  if(sum===0) return {key:"addons",level:"na",score:null};
  let score=100,stop=false,cap=null;
  if(gap>CONFIG.addons.gapRipoff){score-=65;cap="okay";} else if(gap>CONFIG.addons.gapOkay)score-=55; else if(gap>CONFIG.addons.gapFair)score-=35;
  if(vsc>CONFIG.addons.vscRipoff){score-=65;cap="okay";} else if(vsc>CONFIG.addons.vscOkay)score-=55; else if(vsc>CONFIG.addons.vscFair)score-=35;
  if(other>0&&!d.otherItem){ score-=50; stop=true; }
  else if(other>CONFIG.addons.otherHigh){ score-=55; cap="okay"; }
  else if(other>CONFIG.addons.otherFair){ score-=30; }
  else if(other>0){ score-=10; }
  score=Math.max(score,0);
  return {key:"addons",level:stop?"bad":scoreToLevel(score),score,stop,cap};
}
function gradeFees(d){
  const doc=num(d.doc); let score;
  if(doc<=CONFIG.fees.docGreat)score=100; else if(doc<=CONFIG.fees.docReasonable)score=86;
  else if(doc<=CONFIG.fees.docHigh)score=58; else if(doc<=CONFIG.fees.docEgregious)score=32; else score=12;
  return {key:"fees",level:scoreToLevel(score),score};
}
function gradeTrade(d){
  if(d.hasTrade!==true) return {key:"trade",level:"na",score:null};
  const allow=num(d.tradeAllow),acv=num(d.tradeAcv);
  if(allow<=0||acv<=0) return {key:"trade",level:"na",score:null};
  const r=allow/acv; let score;
  if(r>=1.0)score=95; else if(r>=CONFIG.trade.fairPct)score=80; else if(r>=CONFIG.trade.lowballPct)score=55; else score=28;
  return {key:"trade",level:scoreToLevel(score),score};
}
function gradeDeal(d){
  const dims=[gradePrice(d),gradeApr(d),gradeAddons(d),gradeFees(d),gradeTrade(d)];
  if(num(d.selling)<=0) return {level:"na",score:null,dims};
  const W=CONFIG.weights; let wsum=0,ssum=0;
  dims.forEach(x=>{ if(x.score!=null){ const w=W[x.key]||0; wsum+=w; ssum+=w*x.score; } });
  let score=wsum?ssum/wsum:null;
  let level=score==null?"na":scoreToLevel(score);
  if(dims.some(x=>x.stop)) level="bad";
  const caps=dims.map(x=>x.cap).filter(Boolean);
  if(caps.includes("bad")) level="bad";
  else if(caps.includes("okay") && level!=="na" && LRANK[level]>LRANK.okay) level="okay";
  const priceNa=dims.find(x=>x.key==="price").level==="na";
  if(priceNa && level!=="na" && LRANK[level]>LRANK.good) level="good";
  return {level,score,dims};
}

// base = a clean prime new-car deal with full benchmarks, no trade
const base = { condition:"new", creditTier:"prime", selling:30000, msrp:32000, market:0, incentives:0,
  doc:150, gov:200, taxAuto:true, taxRate:6.25, tradeTaxCredit:true, hasTrade:false, tradeAllow:0, payoff:0, tradeAcv:0,
  vsc:0, gap:0, other:0, otherItem:true, apr:0, term:60, cashDown:0, target:0 };

let pass=0, fail=0;
function expect(label, got, want){ const ok=got===want; console.log(`${ok?"PASS":"FAIL"}  ${label}: ${got} (want ${want})`); ok?pass++:fail++; }
const dim=(g,k)=>g.dims.find(x=>x.key===k).level;

// 1. 0% APR + 8% off MSRP, clean → excellent
expect("clean 0% + big discount = excellent", gradeDeal({...base, selling:29000, msrp:32000}).level, "excellent");
// 2. APR marked up 3 pts over prime market (6.27) → APR dimension bad
expect("apr +3pts over market = bad APR", dim(gradeDeal({...base, apr:9.5}), "apr"), "bad");
// 3. selling above MSRP → price hard-stop bad → whole deal bad
expect("over MSRP = price bad", dim(gradeDeal({...base, selling:33000, msrp:32000}), "price"), "bad");
expect("over MSRP = deal bad", gradeDeal({...base, selling:33000, msrp:32000}).level, "bad");
// 3b. selling >10% over a market price (no MSRP) → price hard-stop bad
expect("over market >10% = price bad", dim(gradeDeal({...base, msrp:0, market:20000, selling:23000}), "price"), "bad");
// 4. GAP $1200 (rip-off) drags add-ons to bad AND caps the deal at okay
expect("GAP $1200 = add-ons bad", dim(gradeDeal({...base, gap:1200}), "addons"), "bad");
expect("rip-off add-on caps strong deal at okay", gradeDeal({...base, selling:29000, msrp:32000, apr:0, vsc:9999}).level, "okay");
// 4b. big itemized 'other' (junk bundle) caps the deal at okay
expect("$15k itemized other caps at okay", gradeDeal({...base, selling:29000, msrp:32000, apr:0, other:15000, otherItem:true}).level, "okay");
// 5. doc fee bands
expect("doc $700 = fees bad", dim(gradeDeal({...base, doc:700}), "fees"), "bad");
expect("doc $200 = fees good+", ["good","excellent"].includes(dim(gradeDeal({...base, doc:200}), "fees")), true);
// 6. term 84 mo (0% otherwise-strong) caps deal at okay; 96mo is a hard stop
expect("84mo term caps deal at okay", gradeDeal({...base, selling:29000, msrp:32000, apr:0, term:84}).level, "okay");
expect("96mo term = deal bad", gradeDeal({...base, apr:0, term:96}).level, "bad");
// 7. trade grading
expect("lowball trade = trade bad", dim(gradeDeal({...base, hasTrade:true, tradeAllow:8000, tradeAcv:12000}), "trade"), "bad");
expect("over-allowance trade = trade excellent", dim(gradeDeal({...base, hasTrade:true, tradeAllow:13000, tradeAcv:12000}), "trade"), "excellent");
expect("trade ignored when hasTrade off", dim(gradeDeal({...base, hasTrade:false, tradeAllow:8000, tradeAcv:12000}), "trade"), "na");
// 8. no benchmarks → price na, and a clean 0% deal is capped at good (never excellent without price)
expect("no MSRP = price na", dim(gradeDeal({...base, msrp:0, market:0}), "price"), "na");
expect("0% clean but no MSRP = capped at good", gradeDeal({...base, msrp:0, market:0, apr:0, doc:150}).level, "good");
// 9. empty shell (no selling price) is ungraded, not excellent
expect("empty deal = na", gradeDeal({...base, selling:0}).level, "na");
// 10. at-MSRP + market APR ≠ excellent
expect("at MSRP + market APR ≠ excellent", gradeDeal({...base, selling:32000, msrp:32000, apr:6.27}).level !== "excellent", true);
// 11. subprime used buyer at 8% beats their 19.42% market → APR excellent
expect("subprime 8% vs 19% market = APR excellent", dim(gradeDeal({...base, condition:"used", creditTier:"subprime", apr:8, msrp:0, market:25000, selling:24000}), "apr"), "excellent");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
