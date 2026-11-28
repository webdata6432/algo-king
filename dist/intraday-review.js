function renderIntradayReview(root, data, seriesFor) {
  const dates=Object.keys(data.days).sort(), keys=Object.keys(data.sums), later=data.split;
  const partDate=s=>s.slice(8,10)+'-'+s.slice(5,7)+'-'+s.slice(0,4);
  const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  const amount=n=>n==null?'—':(n<0?'−₹':'₹')+Math.abs(n).toLocaleString('en-IN',{maximumFractionDigits:2});
  const price=n=>Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const label=k=>{const [r,s,e]=k.split('|');return r+' · '+s+' pt · '+clock(+e);};
  const table=(head,rows)=>'<div class="scroll"><table><thead><tr>'+head.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const opts=a=>a.map(v=>'<option value="'+v+'">'+label(v)+'</option>').join('');
  const rules={
    'Early call':'09:20 ATM call, every regular session.','Early put':'09:20 ATM put, every regular session.',
    'Morning call':'10:00 ATM call, every regular session.','Morning put':'10:00 ATM put, every regular session.',
    'Afternoon call':'13:00 ATM call, every regular session.',
    'Morning direction':'10:00. Sell the put if 09:59 spot close is at or above the day open, otherwise sell the call.',
    'Morning breakout':'10:00. Sell a put after two closes above the 09:15–09:34 high, or a call after two closes below its low. Otherwise skip.',
    'Afternoon breakout':'13:00. Require both previous closes above the 09:15–09:34 high and a rise from 12:29 for a put, or both below the low and a fall for a call.',
    'Failed breakout':'Mark the 09:15–09:34 SENSEX high and low. Between 09:35 and 09:57, exactly one boundary must break. The 09:58 and 09:59 closes must both finish strictly inside the range. At 10:00 sell an ATM call after an upper break or an ATM put after a lower break. Otherwise skip.',
    'Expiry afternoon call':'13:00 ATM call on expiry dates only.',
    'Expiry direction':'13:00 on expiry dates only. Sell the ATM put if the 12:59 spot close is at or above the day open, otherwise sell the call.'
  };
  root.innerHTML='<section class="panel"><div class="fields"><label>Short strategy<select data-model>'+opts([data.idea,...keys.filter(k=>k!==data.idea)])+'</select></label><label>Period<select data-period><option value="later">Later test · 01-12-2025 onward</option><option value="all">All five years</option><option value="dev">Development · through 30-11-2025</option></select></label></div><p data-rule></p><div data-summary></div></section><section class="panel"><h2>Monthly P&L</h2><div data-months></div><h3>Monthly trading pause</h3><div data-budget></div></section><section class="panel"><h2>Daily chart &amp; trade review</h2><div class="fields"><label>Session<select data-date></select></label><button type="button" data-previous>Earlier session</button><button type="button" data-next>Later session</button><button type="button" data-csv>Download daily CSV</button></div><div data-detail></div></section><details class="panel"><summary>All 44 tests and selection method</summary><div data-ranking></div></details><details class="panel"><summary>Data, fills and missing sessions</summary><p>SENSEX dates are cross-checked against Upstox daily index candles. Spot and positive-volume option minutes come from the private TradeMarkk India Index Options 1m archive (CC BY-NC 4.0), Upstox current contracts and supplementary Upstox history in rissin/nse-options-intraday. Conflicting supplementary prices were excluded. ATM uses the last completed spot close, rounded to the nearest 100, and the nearest listed expiry, including same-day expiry. Historic contract lots are 10 or 20 units. All clocks are IST.</p><p>Every trade uses one short lot, one entry, a fixed stop and a same-session time exit. ₹120 covers the sell and buyback together. Each side carries modeled slippage of the greater of ₹1 per unit or 0.10% of premium. When a minute opens above the stop the fill uses that open. Otherwise a high touching the stop triggers a fill at the stop before buy slippage. Queue depth is unavailable. A gap in the option record anywhere from planned entry through scheduled exit invalidates the session, even if an earlier stop might have filled. Known rule skips earn zero. Missing prices stay blank. Charts group observed minutes into five-minute candles.</p></details>';
  const el=key=>root.querySelector('[data-'+key+']');
  el('months').closest('section').before(el('detail').closest('section'));
  let range=[], k=data.idea;
  function drawChart(container,bars,title,mark,reference) {
    if(!bars || !bars.length){container.innerHTML='<h3>'+title+'</h3><p>No observed candles for this contract and session.</p>';return;}
    const lo=Math.min(...bars.map(b=>b[3]),reference??Infinity),hi=Math.max(...bars.map(b=>b[2]),reference??-Infinity);
    const xmin=bars[0][0],xmax=bars[bars.length-1][0]+5,L=66,R=880;
    const y=p=>10+(hi-p)/(hi-lo||1)*130,x=m=>L+(m-xmin)/(xmax-xmin)*(R-L),w=Math.max(1,(R-L)*3/(xmax-xmin));
    const ticks=[hi,(hi+lo)/2,lo].map(p=>'<path d="M'+L+' '+y(p)+'H'+R+'" stroke="#566e7d" opacity=".32"/><text x="0" y="'+(y(p)+4)+'" font-size="13" fill="currentColor">'+price(p)+'</text>').join('');
    const candles=bars.map(([m,o,h,l,c])=>{const col=c>=o?'#13bb92':'#ee647d',px=x(m+2);return '<path d="M'+px+' '+y(h)+'V'+y(l)+'" stroke="'+col+'"/><rect x="'+(px-w/2)+'" width="'+w+'" y="'+Math.min(y(c),y(o))+'" height="'+Math.max(1,Math.abs(y(c)-y(o)))+'" fill="'+col+'"/>';}).join('');
    const vertical=(mark||[]).filter(([m])=>m>=xmin&&m<=xmax).map(([m,name])=>'<line x1="'+x(m)+'" x2="'+x(m)+'" y1="8" y2="144" stroke="#a0aaba" stroke-dasharray="3 4"/><title>'+name+' '+clock(m)+'</title>').join('');
    const stop=reference==null?'':'<path d="M'+L+' '+y(reference)+' H'+R+'" stroke="#f0ae56" stroke-dasharray="6 3"/>';
    container.innerHTML='<h3>'+title+'</h3><svg width="100%" viewBox="0 0 905 165" tabindex="0" aria-label="'+title+' five-minute candlesticks. Use left and right arrows." style="touch-action:pan-y;max-height:230px">'+ticks+candles+vertical+stop+'<line data-cross y1="8" y2="144" stroke="#d4e5ec"/><text x="'+L+'" y="162" fill="currentColor" font-size="12">'+clock(xmin)+'</text><text x="'+(R-35)+'" y="162" fill="currentColor" font-size="12">'+clock(xmax-1)+'</text></svg><output></output>';
    const svg=container.querySelector('svg'),cross=container.querySelector('[data-cross]'),out=container.querySelector('output');
    let at=0;
    function inspect(i){at=Math.max(0,Math.min(bars.length-1,i));const [m,o,h,l,c,n]=bars[at];cross.setAttribute('x1',x(m+2));cross.setAttribute('x2',x(m+2));out.textContent=clock(m)+' IST · Open '+price(o)+' · High '+price(h)+' · Low '+price(l)+' · Close '+price(c)+' · '+n+'/5 minutes observed';}
    function move(e){const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const xx=p.matrixTransform(svg.getScreenCTM().inverse()).x,minute=xmin+(xx-L)*(xmax-xmin)/(R-L);let i=0;for(let j=1;j<bars.length;j++)if(Math.abs(bars[j][0]+2-minute)<Math.abs(bars[i][0]+2-minute))i=j;inspect(i);}
    svg.onpointermove=move;svg.onpointerdown=move;svg.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();inspect(at+(e.key==='ArrowRight'?1:-1));}};inspect(0);
  }
  function outcome(r){return r[0]==='Trade'?amount(r[10])+' · '+r[7]+' '+clock(r[6]):r[0];}
  let chartRequest=0;
  async function inspectDay(){
    const d=el('date').value, item=data.days[d];if(!item)return;
    const r=item.marks[k],lev=item.levels,i=range.indexOf(d);
    el('previous').disabled=i===0;el('next').disabled=i===range.length-1;
    const tr=r[0]==='Trade', use=k.split('|')[0]==='Failed breakout';
    let text='<h3>'+partDate(d)+' · '+outcome(r)+'</h3>';
    if(tr)text+=table(['Contract','Expiry','Sell IST','Sell premium','Buy IST','Buy premium','Stop level','Gross','Charges','Slippage','Net'],[[r[3]+' '+r[2]+' × '+r[4],partDate(r[1]),clock(r[5]),price(r[8]),clock(r[6]),price(r[9]),price(r[13]),amount(r[11]),'₹120',amount(r[12]),amount(r[10])]]);
    if(use && lev)text+='<p>Opening range '+price(lev[1])+'–'+price(lev[0])+'. Between 09:35 and 09:57 the low was '+price(lev[3])+' and the high was '+price(lev[2])+'. The 09:58 and 09:59 closes were '+price(lev[4])+' and '+price(lev[5])+'.</p>';
    const [rule,stop]=k.split('|'), other=rule+'|'+stop+'|'+(k.endsWith('|840')?'915':'840');
    text+=table(['Same date comparison','Result'],[[label(other),outcome(item.marks[other])],[label(data.reference),outcome(item.marks[data.reference])],['Prior overnight ATM CE · 45 pt',item.old?amount(item.old[16])+' · '+item.old[12]+' · '+partDate(item.old[10]):item.oldstatus]]);
    el('detail').innerHTML=text+'<div data-spotplot></div><div data-optplot></div>';
    const current=++chartRequest;
    el('spotplot').textContent='Loading candles…';
    try {
      const [spot,options]=await seriesFor(d);
      if(!root.isConnected || current!==chartRequest)return;
      drawChart(el('spotplot'),spot,'SENSEX spot',tr?[[r[5],'Sell'],[r[6],'Buyback']]:[]);
      if(tr || r.length>=4)drawChart(el('optplot'),options[r[2]+'-'+r[3]],r[3]+' '+r[2]+' premium',tr?[[r[5],'Sell'],[r[6],'Buyback']]:[],tr?r[13]:null);
      else el('optplot').textContent='No contract was selected for this rule on this session.';
    } catch(error) {if(root.isConnected && current===chartRequest)el('spotplot').textContent='Could not load the candles. Select the date again to retry.';}
  }
  function refresh(){
    const prev=el('date').value;k=el('model').value;const p=el('period').value,s=data.sums[k][p];
    range=dates.filter(d=>p==='all'||(p==='later'?d>=later:d<later));
    el('rule').textContent=rules[k.split('|')[0]]+' Stop '+k.split('|')[1]+' premium points. Exit by '+clock(+k.split('|')[2])+' IST.';
    const tableVals=[['Net P&L',amount(s.net)],['Trades',s.n],['Profitable / active months',s.active[0]+' / '+s.active[1]],['Profitable / complete active months',s.fully[0]+' / '+s.fully[1]],['Drawdown on priced days',amount(s.dd)],['SL exits',s.stops]];
    el('summary').innerHTML='<div class="metrics">'+tableVals.map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join('')+'</div><p>'+s.skip+' rule skips · '+s.miss+' dates with missing data or unknown signals · '+s.special+' special sessions. Charges '+amount(s.fees)+', modeled slippage '+amount(s.slip)+'. Doubling slippage gives '+amount(s.stress)+'.</p>';
    const ms=[...new Set(range.map(d=>d.slice(0,7)))].reverse();
    el('months').innerHTML=table(['Month','Net on priced days','Trades','Unknown','Coverage'],ms.map(m=>{const v=data.models[k][m];return ['<button type="button" data-month="'+m+'">'+m.slice(5)+'-'+m.slice(0,4)+'</button>',amount(v.net),v.n,v.miss,v.complete?'Complete':v.n?'Partial':v.miss?'Unpriced':'No trade'];}));
    const closed=ms.filter(m=>data.models[k][m].complete);
    const policies=['Keep trading','Pause at +2R','Pause at +2R or −3R'];
    const budgets=policies.map((name,variant)=>{
      let good=0,total=0,worst=null,orders=0;
      for(const month of closed){
        let earned=0,riskUnits=0,paused=false;
        for(const date of range){
          if(!date.startsWith(month))continue;
          const t=data.days[date].marks[k];if(t[0]!=='Trade'||paused)continue;
          earned+=t[10];riskUnits+=t[10]/(+k.split('|')[1]*t[4]+120);orders++;
          paused=variant>0&&(riskUnits>=2||(variant===2&&riskUnits<=-3));
        }
        total+=earned;good+=earned>0;worst=worst==null?earned:Math.min(worst,earned);
      }
      return [name,good+' / '+closed.length,orders,amount(closed.length?total:null),amount(worst)];
    });
    el('budget').innerHTML=table(['Policy','Green / complete active months','Trades','Net P&L','Worst month'],budgets)+'<p>Exploratory monthly rules use fully covered, closed months. Each closed trade contributes its net divided by its stop points × lot size plus ₹120. Once the threshold is reached, skip new trades until the next calendar month. Intraday fills and stop rules are identical.</p>';
    el('date').innerHTML=range.slice().reverse().map(d=>'<option value="'+d+'">'+partDate(d)+' · '+outcome(data.days[d].marks[k])+'</option>').join('');
    el('date').value=range.includes(prev)?prev:(range.filter(d=>data.days[d].marks[k][0]==='Trade').at(-1)||range.at(-1));
    for(const b of el('months').querySelectorAll('[data-month]'))b.onclick=()=>{const md=range.filter(d=>d.startsWith(b.dataset.month));el('date').value=md.filter(d=>data.days[d].marks[k][0]==='Trade').at(-1)||md.at(-1);inspectDay();el('date').scrollIntoView({block:'center'});};
    el('ranking').innerHTML='<p>Rules and stops were fixed before the comparison. Selection used dates through 30-11-2025, at least 100 trades and 12 closed months with four trades and 90% signal coverage. Positive development net was required when available. Rules were ordered by share of profitable qualifying months, then worst month and net. Development selected <strong>'+label(data.choice)+'</strong>. The displayed failed-breakout idea was highlighted after comparing later results. It needs fresh forward testing.</p>'+table(['Test','Trades','Net','Positive / active months','Worst priced month'],keys.map(x=>{const a=data.sums[x][p];return [label(x),a.n,amount(a.net),a.active[0]+' / '+a.active[1],amount(a.active[2])];}));
    inspectDay();
  }
  el('model').onchange=el('period').onchange=refresh;el('date').onchange=inspectDay;
  for(const [key,diff] of [['previous',-1],['next',1]])el(key).onclick=()=>{const i=range.indexOf(el('date').value)+diff;if(i>=0 && i<range.length){el('date').value=range[i];inspectDay();}};
  el('csv').onclick=()=>{
    const rows=[['Date','Rule','Status','Expiry','Option','Strike','Units','Sell time','Buyback time','Exit','Sell premium','Buy premium','Gross INR','Fees INR','Slippage INR','Net INR','Stop level','2x slippage net INR']];
    for(const d of range){const r=data.days[d].marks[k],tr=r[0]==='Trade';rows.push([partDate(d),label(k),r[0],r[1]?partDate(r[1]):'',r[2],r[3],...(tr?[r[4],clock(r[5]),clock(r[6]),r[7],r[8],r[9],r[11],120,r[12],r[10],r[13],r[14]]:Array(12).fill(''))]);}
    const text=rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='SENSEX-'+k.replaceAll('|','-')+'-'+el('period').value+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };refresh();
}

async function sensexIntradayReviewPage() {
  const app=$('app');
  app.innerHTML=heading('Historical Backtest','SENSEX intraday loss review','Compare monthly results and inspect the spot and option candles behind each trading day.','<a href="#historical">All strategies</a>')+'<div id="dayReview" aria-live="polite">Loading study…</div>';
  const root=$('dayReview');
  try {const data=await privateArchiveJSON('research/sensex-audit-study-ed6c18432633b2e65019.gz');if(root.isConnected)renderIntradayReview(root,data,async d=>(await privateArchiveJSON(data.chartFiles[d.slice(0,4)]))[d]);}
  catch(error){if(root.isConnected)root.textContent='Could not load the private study. '+error.message;}
}
