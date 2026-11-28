function renderSensexEntryExit(root, data) {
  const get = name => root.querySelector('[data-'+name+']');
  const number = n => Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
  const cash = n => n==null?'—':(n<0?'−₹':'₹')+number(Math.abs(n));
  const day = d => d.split('-').reverse().join('-');
  const time = m => String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  const name = k => {const [e,s,m]=k.split('|');return data.entries[e]+' · '+s+' pts · '+data.exits[m];};
  const table = (head,rows) => '<div class="scroll"><table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const options = items => items.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('');
  const plans=Object.keys(data.rows);
  root.innerHTML='<section class="panel"><div class="fields"><label>Entry<select data-entry>'+options(data.entries.map((x,i)=>[i,x]))+'</select></label><label>Stop in premium points<select data-sl>'+options([[35,35],[45,45]])+'</select></label><label>Exit<select data-exit>'+options(data.exits.map((x,i)=>[i,x]))+'</select></label><label>Period<select data-period>'+options([['later','Later test · from 01-12-2025'],['early','Development · to 30-11-2025'],['all','Full five-year window']])+'</select></label></div><p data-rule></p><div data-summary></div></section><section class="panel"><h2>Daily trade review</h2><div class="fields"><label>Trading date<select data-day></select></label><button data-download>Download daily CSV</button></div><div data-trade></div></section><details class="panel" open><summary>Monthly net P&amp;L</summary><div data-months></div></details><details class="panel"><summary>All 36 settings</summary><div data-settings></div></details><details class="panel"><summary>Earlier-data selection and six-month forward tests</summary><div data-forward></div></details><details class="panel"><summary>Data and execution assumptions</summary><p>Spot and front-expiry SENSEX option minutes came from the Algo King archive (TradeMarkk India Index Options 1m, CC BY-NC 4.0), Upstox records and rissin/nse-options-intraday. The date list matches the index daily candles. Incomplete option histories and special sessions appear separately. Positive-volume candles must cover the whole planned holding window. A stop can fill above its trigger at the next candle open. If stop and target touch in one candle, the stop takes priority unless the opening price already triggers the target. A favorable opening gap is capped at the target for a target exit.</p><p>One historical lot per trade, ₹120 per round trip. Adverse slippage on each side is the greater of ₹1 per unit or 0.10% of the premium. Stops and targets use the modeled sale fill. At the scheduled exit only the minute open is used. No averaging or re-entry. Drawdown uses closed-trade net P&amp;L. Only priced sessions contribute to returns. Flat rule skips are distinct from missing prices.</p></details>';
  let selected,range;
  const index=new Map(data.dates.map((d,i)=>[d,i]));
  const config=data.peak.split('|');['entry','sl','exit'].forEach((k,i)=>get(k).value=config[i]);
  const ruleText=[
    'Sell at 10:00 once the spot setup is confirmed.',
    'Also require both spot closes to be at least 25% of the opening-range width back inside the breached edge. Sell at 10:00.',
    'On that fixed contract, mark the lowest option low from 09:55 to 09:59. Wait for the first one-minute close strictly below it between 10:00 and 10:14. Sell at the following minute open. If the premium never confirms, skip.'
  ];
  const exitText=['Buy back by 12:00.','Buy back by 14:00.','Buy back by 15:15.','Buy back after a 2R premium decline or by 14:00.','Buy back after a 3R premium decline or by 14:00.','After a 2R premium decline, lock 1R from the next minute. Advance the stop by 1R per additional R and exit by 14:00.'];
  function drawChart(bars,r,floor,showFloor){
    const el=get('chart');
    if(!bars?.length){el.textContent='No verified premium candles for this setup.';return;}
    const levels=r[0]==='Trade'?[r[8],r[13]]:[];if(showFloor&&floor!=null)levels.push(floor);
    const min=Math.min(...bars.map(b=>b[3]),...levels),max=Math.max(...bars.map(b=>b[2]),...levels);
    const x=t=>63+(t-595)/320*820,y=v=>12+(max-v)/(max-min||1)*150;
    const ticks=[max,(min+max)/2,min].map(v=>'<path d="M63 '+y(v)+'H884" stroke="#657784" opacity=".35"/><text x="1" y="'+(y(v)+4)+'" font-size="14" fill="currentColor">'+number(v)+'</text>').join('');
    const candles=bars.map(([t,o,h,l,c])=>'<path stroke="'+(c>=o?'#12b793':'#e55b72')+'" d="M'+x(t)+' '+y(h)+'V'+y(l)+' M'+(x(t)-.9)+' '+y(o)+'H'+x(t)+'V'+y(c)+'h.9"/>').join('');
    const hline=(v,color)=>'<path d="M63 '+y(v)+'H884" stroke="'+color+'" stroke-dasharray="4 4"/>';
    const marks=r[0]==='Trade'?[r[5],r[6]].map(t=>'<path d="M'+x(t)+' 8V164" stroke="#afc7d6" stroke-dasharray="4 3"/>').join('')+hline(r[13],'#ea889a'):'';
    el.innerHTML='<svg width="100%" viewBox="0 0 900 185" role="img" tabindex="0" aria-label="One-minute contract premiums. Left and right arrows select a candle." style="touch-action:pan-y;max-height:235px">'+ticks+candles+marks+(showFloor&&floor!=null?hline(floor,'#e6b147'):'')+'<line data-cursor y1="8" y2="162" stroke="#d7e6eb"/><text x="63" y="180" fill="currentColor" font-size="13">09:55</text><text x="848" y="180" fill="currentColor" font-size="13">15:15</text></svg><output></output><small style="display:block">Vertical markers show entry and exit. Pink is the initial stop.'+(showFloor?' Amber is the premium confirmation level.':'')+'</small>';
    const svg=el.querySelector('svg'),line=el.querySelector('[data-cursor]');let i=0;
    function show(j){i=Math.max(0,Math.min(bars.length-1,j));const [t,o,h,l,c]=bars[i];line.setAttribute('x1',x(t));line.setAttribute('x2',x(t));el.querySelector('output').textContent=time(t)+' IST · O '+number(o)+' · H '+number(h)+' · L '+number(l)+' · C '+number(c);}
    function move(e){const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const t=595+(p.matrixTransform(svg.getScreenCTM().inverse()).x-63)*320/820;let n=0;for(let j=1;j<bars.length;j++)if(Math.abs(bars[j][0]-t)<Math.abs(bars[n][0]-t))n=j;show(n);}
    svg.onpointermove=svg.onpointerdown=move;svg.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show(i+(e.key==='ArrowRight'?1:-1));}};const sell=bars.findIndex(b=>b[0]===r[5]);show(Math.max(0,sell));
  }
  function inspect(){
    const d=get('day').value,i=index.get(d),f=data.facts[d],r=data.rows[selected][i],tr=r[0]==='Trade';
    let text='<h3>'+day(d)+' · '+(tr?cash(r[10]):r[0])+'</h3>';
    if(f){text+='<p>SENSEX opening range '+number(f[0][1])+'–'+number(f[0][0])+'. Spot closed at '+number(f[0][4])+' and '+number(f[0][5])+' at 09:58 and 09:59. Selected '+number(f[2])+' '+f[1]+'.'+(f[4]!=null?' Option confirmation level '+number(f[4])+'.':'')+(f[5]!=null?' The '+time(f[5]-1)+' candle closed at '+number(f[6])+', allowing an entry at '+time(f[5])+'.':'')+'</p>';}
    if(tr)text+=table(['Expiry','Units','Sell IST','Sell premium','Buy IST','Buy premium','Exit','Gross','Charges','Slippage','Net'],[[day(r[1]),r[4],time(r[5]),number(r[8]),time(r[6]),number(r[9]),r[7],cash(r[11]),'₹120',cash(r[12]),cash(r[10])]]);
    const re=selected.split('|'),otherSL=re[1]==='45'?'35':'45';const peers=[...new Set([data.baseline,'0|'+re[1]+'|'+re[2],re[0]+'|'+otherSL+'|'+re[2],data.peak,selected])];
    text+=table(['Same date and one lot','Entry','Exit','Net'],peers.map(k=>{const z=data.rows[k][i];return [name(k),z[0]==='Trade'?time(z[5]):'—',z[0]==='Trade'?time(z[6])+' · '+z[7]:z[0],z[0]==='Trade'?cash(z[10]):'—'];}));
    get('trade').innerHTML=text+'<div data-chart></div>';drawChart(f?.[7],r,f?.[4],re[0]==='2');
  }
  function render(){
    const prior=get('day').value,p=get('period').value;selected=[get('entry').value,get('sl').value,get('exit').value].join('|');
    const s=data.sums[selected][p];range=data.dates.filter(d=>p==='all'||(p==='later'?d>='2025-12-01':d<'2025-12-01'));
    get('rule').textContent='Mark the 09:15–09:34 spot high and low. Exactly one edge must break during 09:35–09:57. Both 09:58 and 09:59 closes must return strictly inside. Upper break selects a call, lower break a put. Fix the nearest-expiry ATM at the 09:59 close, including expiry day. '+ruleText[+get('entry').value]+' Stop '+get('sl').value+' premium points. '+exitText[+get('exit').value];
    const tiles=[['Net P&L',cash(s.net)],['Trades / wins',s.trades+' / '+s.wins],['Realized drawdown',cash(s.dd)],['Green / active months',s.green.join(' / ')],['Green / complete active months',s.complete.join(' / ')],['Net without best two wins',cash(s.minus2)]];
    get('summary').innerHTML='<div class="metrics">'+tiles.map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join('')+'</div><p>'+s.skips+' no-signal days · '+s.missing+' unknown · '+s.special+' outside hours. Charges '+cash(s.fees)+' · Slippage '+cash(s.slip)+' · Net with double slippage '+cash(s.stress)+'.</p>';
    get('day').innerHTML=options(range.slice().reverse().map(d=>{const z=data.rows[selected][index.get(d)];return [d,day(d)+' · '+(z[0]==='Trade'?cash(z[10]):z[0])];}));
    const priced=range.filter(d=>data.rows[selected][index.get(d)][0]==='Trade');
    get('day').value=range.includes(prior)?prior:(range.includes('2026-04-01')?'2026-04-01':priced.at(-1)||range.at(-1));inspect();
    get('months').innerHTML=table(['Month','Trades','Net','Rule skips','Missing','Session hours excluded'],Object.entries(s.months).reverse().map(([m,v])=>[m.slice(5)+'-'+m.slice(0,4),v[0],cash(v[1]),v[2],v[3],v[4]]))+'<p>Blank net means there is no priced trade for the month. The two window-end months are partial.</p>';
    get('settings').innerHTML=table(['Setting','Trades','Net P&L','Drawdown','Green / active months'],plans.slice().sort((a,b)=>data.sums[b][p].net-data.sums[a][p].net).map(k=>{const z=data.sums[k][p];return [name(k),z.trades,cash(z.net),cash(z.dd),z.green.join(' / ')];}));
    get('forward').innerHTML='<p>Highest net across the entire window: '+name(data.peak)+'. Using only dates through 30-11-2025 selected '+name(data.choice)+', which returned '+cash(data.sums[data.choice].later.net)+' on the later sample. This study revisits dates analyzed previously. Each six-month test below uses only earlier dates to choose its rule, requiring 60 trades over at least three half-years.</p>'+table(['From','Earlier-data selection','Trades','Net on next period','Unknown'],data.wf.map(([lo,hi,k,z])=>[day(lo),k?name(k):'No eligible model',z.trades,cash(z.net),z.missing]));
  }
  get('download').onclick=()=>{
    const head=['Date','Rule','Status','Expiry','Side','Strike','Qty','Entry IST','Exit IST','Exit reason','Sell premium','Buy premium','Net INR','Gross INR','Slippage INR','Charges INR','Initial stop','Stop at exit','Double-slippage net INR'];
    const rows=range.map(d=>{const z=data.rows[selected][index.get(d)];return [day(d),name(selected),z[0],...(z[0]==='Trade'?[day(z[1]),z[2],z[3],z[4],time(z[5]),time(z[6]),z[7],z[8],z[9],z[10],z[11],z[12],120,z[13],z[14],z[15]]:Array(16).fill(''))];});
    const csv=[head,...rows].map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n');const a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='SENSEX-entry-exit-'+selected.replaceAll('|','-')+'-'+get('period').value+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  for(const id of ['entry','sl','exit','period'])get(id).onchange=render;get('day').onchange=inspect;render();
}

async function sensexEntryExitPage(){
  const app=$('app');
  app.innerHTML=heading('Historical Backtest','SENSEX entry &amp; exit study','Compare entry confirmation, profit-taking and fixed stops on the same trading days.','<a href="#sensex-intraday-review">Daily review</a>')+'<div id="entryExitStudy" aria-live="polite">Loading verified results…</div>';
  const root=$('entryExitStudy');
  try{const data=await privateArchiveJSON('research/sensex-entry-exit-9ca4eecbe343d22bb8fb.gz');if(root.isConnected)renderSensexEntryExit(root,data);}
  catch(error){if(root.isConnected)root.textContent='Could not load the private study. '+error.message;}
}
