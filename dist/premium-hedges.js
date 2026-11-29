function showPremiumStudy(root,data) {
  const el=id=>root.querySelector('[data-'+id+']');
  const num=n=>n==null?'—':Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
  const money=n=>n==null?'—':(n<0?'−₹':'₹')+num(Math.abs(n));
  const date=d=>d?d.split('-').reverse().join('-'):'—';
  const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  const options=a=>a.map(([v,s])=>'<option value="'+v+'">'+s+'</option>').join('');
  const field=(id,title,choices)=>'<label>'+title+'<select data-'+id+'>'+options(choices)+'</select></label>';
  const table=(heads,rows)=>'<div class="scroll"><table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const titles=['Short rule','Entry','SL points','Hedge width'];
  const ruleChoices=data.rules.map((x,i)=>[i,i>=3?'₹'+x:x]);
  const specs=[field('rule',titles[0],ruleChoices),field('entry',titles[1],data.entries.map((x,i)=>[i,x])),field('sl',titles[2],[[35,35],[45,45]]),field('width',titles[3],[100,200,300,500].map(x=>[x,x+' points']))];
  root.innerHTML='<section class="panel"><div class="fields">'+specs.join('')+field('expiry','Expiry distance',[['all','All expiries'],['near','0–1 trading day'],['expiry','Expiry day'],['one','1 trading day'],['far','2+ trading days']])+field('period','Period',[['all','Full five-year window'],['early','Through 30-11-2025'],['later','From 01-12-2025']])+field('lot','Quantity',[['norm','20 units throughout'],['actual','Only historical 20-unit lots']])+field('charge','Charges per spread',[[480,'₹480 · ₹120 each order'],[240,'₹240 · ₹120 each round trip'],[120,'₹120 · whole spread']])+'</div><p data-ruletext></p><div data-metrics></div></section><section class="panel"><h2>Which premium fell more?</h2><p>Same spot signal and option side. Each row uses the same dates across all four premium bands. From 10:00 to 14:00, without a stop or hedge. Positive points mean the premium fell.</p><div data-decay></div></section><section class="panel"><h2>Hedge width and net P&amp;L</h2><div data-widths></div></section><section class="panel"><h2>Trade detail</h2><div class="fields"><label>Session<select data-day></select></label><button type="button" data-csv>Download daily CSV</button></div><div data-detail></div></section><details class="panel"><summary>All 128 backtests</summary><div data-rank></div></details><details class="panel"><summary>Data coverage, pricing and margin</summary><div data-audit></div><p>The short and hedge have the same expiry, type and quantity. The hedge buys first and the short sells one minute later. Fees cover four fills. Modeled adverse slippage on each fill is the greater of ₹1 per unit or 0.10% of the premium. An opening price above the short stop triggers buyback at the open. For an intrabar stop, the short buys at the stop before slippage and the hedge sells at the following minute open. At the time exit or a stop at the open both legs use that open, with short buyback first. Tick-by-tick execution order and broker margin history are unavailable.</p><p>Premium selection uses positive-volume 09:59 closes for strikes within 1,500 points of rounded ATM. A missing quote can change the nearest eligible strike. No eligible quote means no qualifying strike among those observed. Both contracts must have complete one-minute candles from their entries through 14:00, even after an early stop. Unknown days stay blank. Unverified expiry distances are omitted from the distance filters.</p><p>Data sources include the private TradeMarkk India Index Options 1m archive (CC BY-NC 4.0), FYERS expiry calendar and rissin/nse-options-intraday’s Upstox minute prices. The spot session list matches Upstox daily index candles. When both minute sources disagreed materially on a contract-day, only the primary archive was used. The supplementary SENSEX files ended in July 2026. <a href="https://support.zerodha.com/category/trading-and-markets/margins/margin-leverage-and-product-and-order-types/articles/hedged-position-margins">Broker guidance on hedge order sequence</a></p></details>';
  [el('rule').value,el('entry').value,el('sl').value,el('width').value]=data.keys.full.split('|');
  const median=a=>{if(!a.length)return null;const z=[...a].sort((x,y)=>x-y);return (z[(z.length-1)>>1]+z[z.length>>1])/2;};
  const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
  function title(k){const [r,m,s,w]=k.split('|');return [data.rules[r],data.entries[m],s,w];}
  const row=(k,i)=>{const j=data.ix[k][i];return j<0?[data.status[j]]:data.trades[j];};
  let current,indices,fee;
  function summary(k) {
    const fills=indices.map(i=>row(k,i)).filter(r=>r[0]==='Trade');
    let net=0,peak=0,dd=0,win=0;
    for(const r of fills){net+=r[18]-fee;peak=Math.max(peak,net);dd=Math.max(dd,peak-net);win+=r[18]>fee;}
    const sum=j=>fills.reduce((v,t)=>v+t[j],0);return {n:fills.length,net:fills.length?net:null,win,dd:fills.length?dd:null,gross:sum(16),short:sum(14),long:sum(15),slip:sum(17),pre:sum(18),risk:median(fills.map(x=>x[23])),hedge:median(fills.map(x=>x[24]))};
  }
  function detail() {
    const i=Number(el('day').value);if(!indices.includes(i)){el('detail').textContent='No sessions in these filters.';return;}
    const r=row(current,i),d=data.dates[i],meta=data.meta[i];
    let html='<h3>'+date(d)+' · '+(r[0]==='Trade'?money(r[18]-fee):r[0])+'</h3>';
    if(r[0]==='Trade'){
      const cp=r[27],fill=(p,buy)=>buy?p+Math.max(1,.001*p):Math.max(.05,p-Math.max(1,.001*p));
      html+='<p>SENSEX '+num(meta[3])+' at selection · '+date(r[26])+' expiry · '+r[28]+' trading days to expiry · 20 units per leg. 09:59 short premium '+money(r[7])+'.</p>'+table(['Order','Contract','Time IST','Raw premium','Modeled fill'],[
       ['Buy hedge',r[2]+' '+cp,clock(r[3]),money(r[9]),money(fill(r[9],true))],['Sell short',r[1]+' '+cp,clock(r[4]),money(r[8]),money(fill(r[8],false))],['Buy back short',r[1]+' '+cp,clock(r[5]),money(r[10]),money(fill(r[10],true))],['Sell hedge',r[2]+' '+cp,clock(r[6]),money(r[11]),money(fill(r[11],false))]])+'<p>'+r[13]+' · Short stop '+money(r[12])+' · Short gross '+money(r[14])+' · Hedge gross '+money(r[15])+' · Slippage '+money(r[17])+' · Charges '+money(fee)+'.</p><p>Entry credit after slippage '+num(r[22])+' points. Theoretical expiry max loss before fees '+money(r[23])+'. Hedge purchase cost '+money(r[24])+'. Both estimates are separate from the broker’s required margin.</p>';
    } else if(meta[2]==='CE'||meta[2]==='PE') html+='<p>'+meta[2]+' spot signal · '+meta[4]+' observed option quotes in the selection range.</p>';
    el('detail').innerHTML=html;
  }
  function refresh(){
    const previous=el('day').value,rule=+el('rule').value,mode=+el('entry').value,period=el('period').value,scope=el('expiry').value;
    fee=+el('charge').value;current=[rule,mode,el('sl').value,el('width').value].join('|');
    indices=data.dates.map((_,i)=>i).filter(i=>{
      const [exp,n,cp,p,count,lot]=data.meta[i],d=data.dates[i];
      return (period==='all'||(period==='early'?d<'2025-12-01':d>='2025-12-01'))&&(el('lot').value!=='actual'||lot===20)&&(scope==='all'||(n!=null&&(scope==='near'?n<=1:scope==='expiry'?n===0:scope==='one'?n===1:n>=2)));
    });
    const s=summary(current),width=el('width').value;
    const sel=rule===0?'Round spot to the nearest 100.':rule===1||rule===2?'Use the '+(rule===1?'first':'second')+' 100-point strike strictly inside spot on the ITM side.':'Use the 09:59 premium nearest ₹'+([150,250,350,450,250][rule-3])+' in this band (upper bound excluded)'+(rule===7?', requiring an ITM strike.':'.')+' Break ties by nearest spot, then lower strike.';
    el('ruletext').textContent='Mark the 09:15–09:34 SENSEX range. Exactly one boundary must break between 09:35 and 09:57. Both 09:58 and 09:59 closes must be strictly back inside. Upper break selects CE, lower break selects PE. Fix the front expiry and strike after 09:59. '+sel+' '+(mode?'Wait for the first 10:00–10:14 close below the short option’s 09:55–09:59 low. For premium rules it must still be inside the band. Buy the hedge at the next minute open, sell short one minute later.':'Buy the hedge at 10:00 and sell the short at 10:01 IST.')+' Buy the CE '+width+' points above the short, or the PE '+width+' points below. Short premium SL '+el('sl').value+' points over the sale fill. Exit both by 14:00. One spread a day.';
    el('metrics').innerHTML='<div class="metrics">'+[['Net P&L',money(s.net)],['Spreads / wins',s.n+' / '+s.win],['Drawdown on fills',money(s.dd)],['Short leg gross',money(s.short)],['Hedge leg gross',money(s.long)],['Fees paid',money(s.n*fee)]].map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div><p>Spread gross '+money(s.gross)+' · Slippage '+money(s.slip)+' · Break-even fee per completed spread '+money(s.n?s.pre/s.n:null)+'.</p>';
    const bandIds=[3,4,5,6],common=indices.filter(i=>bandIds.every(j=>data.decay[j][i]));
    el('decay').innerHTML=table(['09:59 band','Matched sessions','Avg premium fall · pts','Avg time-value fall · pts','ITM at selection'],bandIds.map(j=>{const a=common.map(i=>data.decay[j][i]);return ['₹'+data.rules[j],a.length,num(mean(a.map(x=>x[2]))),num(mean(a.map(x=>x[3]))),a.filter(x=>x[4]).length];}))+'<p>Time value is premium minus intrinsic value at the observed spot. Its change also reflects volatility. Pure theta is not independently observed. ITM means CE strike below spot or PE strike above spot.</p>';
    el('widths').innerHTML=table(['Width · pts','Trades','Net · selected fee','Net · ₹240 fees','Net · ₹480 fees','Median hedge debit','Median expiry risk¹'],[100,200,300,500].map(w=>{const a=summary([rule,mode,el('sl').value,w].join('|'));return [w,a.n,money(a.net),money(a.n?a.pre-a.n*240:null),money(a.n?a.pre-a.n*480:null),money(a.hedge),money(a.risk)];}))+'<p>¹ Width minus modeled entry credit, times 20, before charges. Broker margin depends on the live basket and order sequence.</p>';
    el('day').innerHTML=options([...indices].reverse().map(i=>{const r=row(current,i);return [i,date(data.dates[i])+' · '+(r[0]==='Trade'?money(r[18]-fee):r[0])];}));const priced=indices.filter(i=>row(current,i)[0]==='Trade');
    el('day').value=(previous!==''&&indices.includes(+previous))?previous:(priced.at(-1)??indices.at(-1)??'');detail();
    const comp=Object.keys(data.ix).map(k=>[k,summary(k)]).sort((a,b)=>(b[1].net??-Infinity)-(a[1].net??-Infinity));
    el('rank').innerHTML=table([...['Short rule','Entry','SL','Width'],'Trades','Net P&L','Drawdown'],comp.map(([k,v])=>[...title(k),v.n,money(v.net),money(v.dd)]))+'<p>Full-window leaders use hindsight. The earlier-data selection maximized net at ₹480 total fees through 30-11-2025, with at least 50 fills spanning three half-years. Its rule was '+title(data.keys.dev).join(' · ')+'.</p>';
    const counts=new Map();for(const i of indices){const status=row(current,i)[0];counts.set(status,1+(counts.get(status)||0));}const sc=data.sourceCheck[current];
    el('audit').innerHTML=table(['Session outcome','Count'],[...counts])+'<p>Full-window source comparison for this setting, on '+sc[0]+' dates priced by both feeds at ₹480 charges. Merged archive '+money(sc[1])+', Upstox mirror alone '+money(sc[2])+'. The selected strike pair matched on '+sc[3]+' dates.</p><p>The full-window quantity is standardized at 20. The historical-lot filter limits results to contracts where one lot was actually 20.</p>';
  }
  el('day').onchange=detail;
  el('csv').onclick=()=>{
    const rows=[['Date',...data.cols,'Net at selected fee INR'],...indices.map(i=>{const r=[...row(current,i)];if(r[0]==='Trade'){for(let k=3;k<=6;k++)r[k]=clock(r[k]);r[26]=date(r[26]);return [date(data.dates[i]),...r,r[18]-fee];}return [date(data.dates[i]),r[0],...Array(data.cols.length).fill('')];})];
    const txt=rows.map(r=>r.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',')).join('\r\n');const u=URL.createObjectURL(new Blob(['\ufeff',txt],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='SENSEX-hedge-'+current.replaceAll('|','-')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
  };
  ['rule','entry','sl','width','expiry','period','lot','charge'].forEach(k=>el(k).onchange=refresh);refresh();
}

async function sensexPremiumHedgePage(){
  const app=$('app');
  app.innerHTML=heading('Historical Backtest','SENSEX premiums &amp; hedges','Compare short strikes, premium decay and the cost of protection for 20 units.','<a href="#historical">All strategies</a>')+'<div id="premiumHedgeStudy" aria-live="polite">Opening results…</div>';
  const root=$('premiumHedgeStudy');
  try{const data=await privateArchiveJSON('research/sensex-premium-hedges-3395ab8dd1ad718ffd58.gz');if(root.isConnected)showPremiumStudy(root,data);}
  catch(err){if(root.isConnected)root.textContent='Could not open the private research. '+err.message;}
}
