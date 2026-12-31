'use strict';
const $=id=>document.getElementById(id);
const ns='http://www.w3.org/2000/svg';
const palette={teal:'#116e73',blue:'#3d69ae',orange:'#d48c42',green:'#347b54',red:'#d54858',muted:'#62747f',terrain:'#9c8867'};
const state={flights:new Map(),reports:new Map(),selected:null,demo:false,book:new Map(),analyses:new Map(),training:'',coaching:'',hotspots:[]};
const val=x=>x===null||x===undefined||x===''?null:Number.isFinite(Number(x))?Number(x):null;
const fmt=(x,d=0)=>val(x)===null?'–':new Intl.NumberFormat('de-CH',{maximumFractionDigits:d,minimumFractionDigits:d}).format(Number(x));
const dur=x=>val(x)===null?'–':Math.floor(Math.round(x)/60)+':'+String(Math.round(x)%60).padStart(2,'0');
const htime=x=>val(x)===null?'–':Math.floor(x/3600)+' h '+String(Math.floor(x%3600/60)).padStart(2,'0')+' min';
const escDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)?x:null;
function el(tag,txt,cls){const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e}
function svgEl(tag,attrs={},txt){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(txt!==undefined)e.textContent=txt;return e}
function svg(container,label,w=600,h=260){container.replaceChildren();const s=svgEl('svg',{viewBox:`0 0 ${w} ${h}`,role:'img','aria-label':label});container.append(s);return s}
function blank(container,msg){container.replaceChildren(el('div',msg,'empty'))}
function line(s,x1,y1,x2,y2,cls='axis',extra={}){s.append(svgEl('line',{x1,y1,x2,y2,class:cls,...extra}))}
function txt(s,x,y,t,extra={}){s.append(svgEl('text',{x,y,...extra},t))}
function domain(a,zero=false){const z=a.filter(Number.isFinite);if(!z.length)return [0,1];let l=z.reduce((a,b)=>Math.min(a,b),Infinity),h=z.reduce((a,b)=>Math.max(a,b),-Infinity);if(zero)l=Math.min(l,0);let p=Math.max((h-l)*.08,1);return [zero?l:l-p,h+p]}
function scale(a,b,c,d){return v=>c+(v-a)/(b-a||1)*(d-c)}
function axes(s,xd,yd,opts={}){
 const W=600,H=260,l=57,r=18,t=16,b=44;const x=scale(...xd,l,W-r),y=scale(...yd,H-b,t);
 for(let k=0;k<=4;k++){let a=yd[0]+k*(yd[1]-yd[0])/4;line(s,l,y(a),W-r,y(a),'gridline');txt(s,l-8,y(a)+4,fmt(a,opts.dec??0),{'text-anchor':'end'});}
 line(s,l,t,l,H-b);line(s,l,H-b,W-r,H-b);
 for(let k=0;k<=4;k++){let a=xd[0]+k*(xd[1]-xd[0])/4;txt(s,x(a),H-b+17,opts.xformat?opts.xformat(a):fmt(a,0),{'text-anchor':'middle'});}
 if(opts.xlabel)txt(s,(l+W-r)/2,H-3,opts.xlabel,{'text-anchor':'middle'});
 return {x,y,l,r,t,b,W,H};
}
function activate(node,fn){node.setAttribute('tabindex','0');node.setAttribute('role','button');node.style.cursor='pointer';node.addEventListener('click',fn);node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn()}})}
function chartPoint(s,x,y,r,color,label,fn){const p=svgEl('circle',{cx:x,cy:y,r,fill:color,stroke:'#fff','stroke-width':1,'aria-label':label});p.append(svgEl('title',{},label));if(fn)activate(p,fn);s.append(p);return p}
const fields=['duration_s','path_km','gps_max_m','gps_recovery_m','first_5min_pressure_m','pressure_best_5min_m','qualified_blocks','qualified_circles','qualified_gain_m','best_block_rate_m_s'];
function validateSummary(row){
 const n=val(row.flight),date=escDate(row.date);if(n===null||!Number.isInteger(n)||n<1||n>9999||!date)throw Error('Ungültige Flugnummer oder Datum');
 if(row.metrics_version!=='1.0.0')throw Error('Nicht unterstützte Basis-Metrikversion');
 if(!/^[0-9a-f]{40}$/.test(row.blob||''))throw Error('Git-Blob fehlt');
 const out={flight:n,date,blob:row.blob,metrics_version:row.metrics_version};
 for(const k of fields)out[k]=val(row[k]);
 return out;
}
function csvRows(data){
 // RFC4180-style quoting; handles embedded separators/newlines.
 const rows=[];let row=[],cell='',quote=false;
 for(let i=0;i<data.length;i++){const c=data[i];if(c==='"'){if(quote&&data[i+1]==='"'){cell+='"';i++}else quote=!quote}
 else if(c===','&&!quote){row.push(cell);cell=''}
 else if((c==='\n'||c==='\r')&&!quote){if(c==='\r'&&data[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x!==''))rows.push(row);row=[];cell=''}
 else cell+=c;}
 if(quote)throw Error('Unvollständige CSV-Quotes');row.push(cell);if(row.some(x=>x!==''))rows.push(row);
 if(rows.length<2)throw Error('Keine CSV-Daten');const headers=rows.shift().map(x=>x.replace(/^\ufeff/,''));
 return rows.map(r=>Object.fromEntries(headers.map((k,i)=>[k,r[i]??''])));
}
function reportSummary(r){
 if(r.schema!=='paragliding-report/1'||r.base_metrics_version!=='1.0.0'||r.diagnostic_version!=='2.0.0'||!Array.isArray(r.segments)||!r.segments.length)throw Error('Ungültiger/inkompatibler Messbericht');
 if(!Number.isInteger(r.flight_number)||r.flight_number<1||r.flight_number>9999||!escDate(r.igc_date)||!/^[0-9a-f]{40}$/.test(r.git_blob_sha1||''))throw Error('Bericht ohne verifizierte Flugnummer oder Quelle: mit --repo und --flight-number exportieren');
 // Multiple disconnected sections have no one-flight aggregate; display individual sections only.
 const a=r.segments[0].base;if(!a||!Number.isFinite(a.duration_s)||!Array.isArray(a.circle_blocks))throw Error('Abschnitt ungültig');
 for(const seg of r.segments){if(!seg.base||!Number.isFinite(seg.base.duration_s)||seg.base.duration_s<=0||!Array.isArray(seg.base.circle_blocks)||!seg.diagnostics)throw Error('Abschnitt ungültig');const t=seg.timeline;if(!t||!Array.isArray(t.columns)||!Array.isArray(t.rows)||t.rows.length<2||t.rows.length>20000)throw Error('Timeline fehlt oder ungültig');if(!['t_s','east_m','north_m','gps_m','pressure_m'].every(x=>t.columns.includes(x)))throw Error('Timeline-Spalten fehlen');let prev=-1;const it=t.columns.indexOf('t_s');for(const row of t.rows){if(!Array.isArray(row)||row.length!==t.columns.length||typeof row[it]!=='number'||!Number.isFinite(row[it])||row[it]<=prev)throw Error('Timeline-Zeiten ungültig');prev=row[it];}if(t.rows[0][it]!==0||prev!==seg.base.duration_s)throw Error('Timeline-Bewegungsgrenzen ungültig');}
 let row={flight:r.flight_number,date:r.igc_date,blob:r.git_blob_sha1,metrics_version:r.base_metrics_version};
 if(r.segments.length===1&&a.flight_window_method!=="manual UTC seconds"){const q=a.circle_blocks.filter(b=>b.qualified);
 Object.assign(row,{duration_s:a.duration_s,path_km:a.track_length_km,gps_max_m:a.altitude_gps?.max_m,gps_recovery_m:a.altitude_gps?.max_recovery_m,qualified_blocks:q.length,qualified_circles:q.reduce((s,b)=>s+b.circles,0),qualified_gain_m:q.reduce((s,b)=>s+b.net_m,0),best_block_rate_m_s:q.length?Math.max(...q.map(b=>b.rate_m_s)):null,first_5min_pressure_m:a.pressure_first_minutes_net_m?.['300'],pressure_best_5min_m:a.altitude_pressure?.best_5min_net_m});}
 return validateSummary(row)
}
function merge(row,report=null){
 const existing=state.flights.get(row.flight);if((existing&&(existing.blob&&existing.blob!==row.blob||existing.date!==row.date))||(state.book.has(row.flight)&&state.book.get(row.flight).date!==row.date))throw Error('Flug '+row.flight+': abweichende Quelle; alte Daten zuerst entfernen');
 state.flights.set(row.flight,{...existing,...Object.fromEntries(Object.entries(row).filter(([,v])=>v!==null))});if(report)state.reports.set(row.flight,report);
}
let importing=false;
async function importFiles(files){
 if(!files.length||importing)return;importing=true;$('files').disabled=true;$('clear').disabled=true;$('demo').disabled=true;$('load-archive').disabled=true;stopPlayback();
 if(state.demo){resetPrivate();state.demo=false;state.selected=null}
 let success=0,errors=[];
 for(const f of files){const snapshot={flights:new Map(state.flights),reports:new Map(state.reports),book:new Map(state.book),analyses:new Map(state.analyses),training:state.training,coaching:state.coaching,hotspots:[...state.hotspots]};const previousSuccess=success;try{
   if(f.size>40*1024*1024)throw Error('Datei >40 MB; kleinere Exporte wählen');
   let text;
   if(f.name.toLowerCase().endsWith('.gz')){
     if(typeof DecompressionStream==='undefined')throw Error('Gzip wird von diesem Browser nicht unterstützt; zuerst lokal entpacken');
     const reader=f.stream().pipeThrough(new DecompressionStream('gzip')).getReader();const decoder=new TextDecoder();let bytes=0;let parts=[];
     try{while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>40*1024*1024){await reader.cancel();throw Error('Entpackte Datei >40 MB')}parts.push(decoder.decode(value,{stream:true}))}parts.push(decoder.decode());text=parts.join('')}finally{reader.releaseLock()}
   }else text=await f.text();
   if(f.name.toLowerCase().endsWith('.csv')){const rows=csvRows(text);if('flug_nr' in rows[0]){mergeBook(rows);success+=rows.length}else for(const r of rows.map(validateSummary)){merge(r);success++}}
   else if(f.name.toLowerCase().endsWith('.gpx')){success+=importHotspots(text,true)}else {const j=JSON.parse(text);if(j.type==='FeatureCollection'){success+=importHotspots(j,false)}else{const reports=['paragliding-dashboard/1','paragliding-dashboard/2'].includes(j.schema)?j.reports:[j];if(!Array.isArray(reports)||reports.length>500)throw Error('Ungültiger Sammel-Export');if(j.schema==='paragliding-dashboard/2')importExtras(j);for(const r of reports){validateGeo(r);merge(reportSummary(r),r);success++}}}
 }catch(e){Object.assign(state,snapshot);success=previousSuccess;errors.push(f.name+': '+e.message)}}
 $('import-status').textContent=success+' Einträge verarbeitet.'+(errors.length?' '+errors.join(' · '):'');renderOverview();show('overview');importing=false;$('files').disabled=false;$('clear').disabled=false;$('demo').disabled=false;$('load-archive').disabled=false;
}
function demo(){
 resetPrivate();state.selected=null;state.demo=true;
 for(let i=0;i<12;i++){const n=i+1;state.flights.set(n,{flight:n,date:`2026-${String(3+Math.floor(i/2)).padStart(2,'0')}-${i%2?'21':'07'}`,duration_s:600+((i*727)%3900),gps_max_m:1250+((i*187)%950),gps_recovery_m:100+((i*97)%600),qualified_blocks:i%4,qualified_circles:i%4*5,qualified_gain_m:i%4*120+((i*21)%60),metrics_version:'1.0.0',blob:'DEMO'})}
 const demoRows=Array.from({length:121},(_,i)=>{const t=i*5,a=i/9;return [t,i*13+60*Math.sin(a),i*9+60*Math.cos(a),1000+i*2+35*Math.sin(a),980+i*2+35*Math.sin(a),i<3?null:Math.cos(a),25+4*Math.sin(a)]});
 const demoSegment={base:{duration_s:600,altitude_gps:{max_m:Math.max(...demoRows.map(r=>r[3]))},circle_blocks:[],circles:[]},diagnostics:{circle_block_detail:[],rising_episodes:[]},timeline:{columns:['t_s','east_m','north_m','gps_m','pressure_m','rate_30s_m_s','ground_speed_kmh'],rows:demoRows}};
 state.reports.set(1,{segments:[demoSegment],warnings:['Synthetische Demo, keine geografische Position und keine tatsächlichen Flugmesswerte.']});
 $('import-status').textContent='12 künstliche Beispieldatensätze, davon ein interaktiver Beispieltrack – keine persönlichen Messwerte.';renderOverview();show('overview')
}
function show(view){
 if(view!=='detail'){$('online').checked=false;$('basemap').disabled=true;$('flight-map').replaceChildren();$('tile-status').textContent='';}
 document.querySelectorAll('.view').forEach(x=>x.classList.toggle('hidden',x.id!==view));document.querySelectorAll('.nav').forEach(x=>{const active=x.dataset.view===view;x.classList.toggle('active',active);x.setAttribute('aria-current',active?'page':'false')});
 if(typeof stopPlayback==='function')stopPlayback();if(view==='detail')renderDetail();if(view==='compare')renderCompareOptions();if(view==='progress')renderProgress();
}
function rows(){const y=$('year').value,q=$('search').value.toLowerCase().trim();return allFlights().filter(x=>(!y||x.date.startsWith(y))&&(!q||String(x.flight).includes(q)||x.date.includes(q)||((x.start||'')+' '+(x.landing||'')).toLowerCase().includes(q)));}
function renderOverview(){
 const prev=$('year').value;const years=[...new Set(allFlights().map(r=>r.date.slice(0,4)))].sort().reverse();
 $('year').replaceChildren(el('option','Alle Jahre'));$('year').options[0].value='';for(const y of years){const o=el('option',y);o.value=y;$('year').append(o)}if(years.includes(prev))$('year').value=prev;
 const all=rows(),good=all.filter(x=>Number.isFinite(x.duration_s));
 $('data-notice').textContent=state.demo?'Demo mit künstlichen Beispieldaten – keine persönlichen Flüge geladen.':allFlights().length?`${allFlights().length} Flugakten · ${state.book.size} Logbucheinträge · ${state.reports.size} Detailberichte. Zusätzlich importierte Dateien bleiben lokal.`:'Öffne die Vergleichs-CSV oder einen JSON-Bericht, um deine persönlichen Daten zu sehen.';
 $('count').textContent=all.length||'—';$('hours').textContent=good.length?htime(good.reduce((s,x)=>s+x.duration_s,0)):'—';
 const alts=all.map(x=>x.gps_max_m).filter(Number.isFinite);$('maxalt').textContent=alts.length?fmt(Math.max(...alts))+' m':'—';
 const bs=all.map(x=>x.qualified_blocks).filter(Number.isFinite);$('blocks').textContent=bs.length?fmt(bs.reduce((a,b)=>a+b,0)):'—';
 trend(all);scatter(all);
 const sort=$('sort').value;all.sort((a,b)=>sort==='date'?b.date.localeCompare(a.date)||b.flight-a.flight:(b[sort]??-Infinity)-(a[sort]??-Infinity));
 const tb=$('flights');tb.replaceChildren();
 if(!all.length){const tr=el('tr'),td=el('td','Noch keine passenden Flüge.','empty-row');td.colSpan=7;tr.append(td);tb.append(tr);return}
 for(const r of all){const tr=el('tr'),td=el('td'),btn=el('button','#'+String(r.flight).padStart(4,'0'),'flight-link');btn.addEventListener('click',()=>selectFlight(r.flight));td.append(btn);tr.append(td);
 for(const v of [r.date+(r.start?' · '+r.start:''),(r.logMinutes==null?'–':fmt(r.logMinutes)+' min')+' / '+dur(r.duration_s),fmt(r.gps_max_m)+' m',fmt(r.qualified_gain_m)+' m',fmt(r.qualified_circles)])tr.append(el('td',v.replace('– m','–')));
 const status=el('td');status.append(el('span',state.reports.has(r.flight)?'Detail':r.blob?'Kennzahlen':'Ohne IGC-Bericht','tag'+(state.reports.has(r.flight)?' ready':'')));tr.append(status);tb.append(tr);}
}
function trend(rows){
 const id=$('metric').value,rs=rows.filter(r=>Number.isFinite(r[id])).sort((a,b)=>a.date.localeCompare(b.date)||a.flight-b.flight);if(!rs.length){blank($('trend'),'Keine Messwerte für diese Auswahl.');return}
 const vs=rs.map(r=>id==='duration_s'?r[id]/60:r[id]);const s=svg($('trend'),'Zeitlicher Flugvergleich'),g=axes(s,[0,Math.max(rs.length-1,1)],domain(vs,true),{xlabel:'Chronologische Flüge',xformat:x=>String(Math.min(rs.length,Math.round(x)+1))});
 const points=vs.map((v,i)=>[g.x(i),g.y(v)]);
 if(points.length>1)s.append(svgEl('polyline',{points:points.map(p=>p.join(',')).join(' '),fill:'none',stroke:palette.teal,'stroke-width':2.2}));
 points.forEach(([x,y],i)=>chartPoint(s,x,y,4,palette.teal,'Flug '+rs[i].flight+' · '+fmt(vs[i],1),()=>selectFlight(rs[i].flight)));
}
function scatter(rows){
 const rs=rows.filter(r=>Number.isFinite(r.duration_s)&&Number.isFinite(r.qualified_gain_m));if(!rs.length){blank($('scatter'),'Keine vergleichbaren Werte.');return}
 const s=svg($('scatter'),'Blockgewinn nach Flugzeit'),g=axes(s,domain(rs.map(r=>r.duration_s/60),true),domain(rs.map(r=>r.qualified_gain_m),true),{xlabel:'Flugzeit (min)'});
 for(const r of rs)chartPoint(s,g.x(r.duration_s/60),g.y(r.qualified_gain_m),5,palette.teal,`Flug ${r.flight}: ${dur(r.duration_s)} min, ${fmt(r.qualified_gain_m)} m`,()=>selectFlight(r.flight));
 txt(s,61,14,'Blockgewinn (m)',{'font-size':10});
}
function selectFlight(n){$('online').checked=false;$('basemap').disabled=true;state.selected=n;show('detail')}
function current(){const r=state.reports.get(state.selected);return r?.segments[Number($('segment').value)||0]}
function metricCards(items){$('detail-metrics').replaceChildren();for(const [name,value,note] of items){const a=el('article',undefined,'metric');a.append(el('p',name),el('strong',value),el('small',note));$('detail-metrics').append(a)}}
function renderDetail(){
 const row=allFlights().find(x=>x.flight===state.selected);const r=state.reports.get(state.selected);
 $('flight-title').textContent=row?'Flug #'+String(row.flight).padStart(4,'0'):'Flugdetail';
 $('flight-meta').textContent=row?row.date+(row.start?' · '+row.start+' → '+row.landing:'')+' · '+(state.demo?'Künstliche Beispieldaten':row.metrics_version?'Basis v'+row.metrics_version:'Flugbuch'):'Wähle einen Flug in der Übersicht.';
 $('detail-empty').classList.toggle('hidden',!!r);$('detail-body').classList.toggle('hidden',!r);$('segment').classList.toggle('hidden',!r);
 $('analysis-text').textContent=state.analyses.get(state.selected)||'Keine schriftliche Analyse importiert.';if(!r){$('detail-empty').textContent=row?`Flugzeit: ${dur(row.duration_s)} min · GPS max.: ${fmt(row.gps_max_m)} m · Blockgewinn: ${fmt(row.qualified_gain_m)} m. Importiere report.json für die interaktiven Profile.`:'Wähle einen Flug in der Übersicht.';if(row?.note)$('detail-empty').append(el('p',row.note));if(state.analyses.has(state.selected))$('detail-empty').append(el('pre',state.analyses.get(state.selected),'private-text'));return}
 $('segment').replaceChildren();r.segments.forEach((s,i)=>{const o=el('option','Abschnitt '+(i+1)+' · '+dur(s.base.duration_s));o.value=i;$('segment').append(o)});$('segment').value='0';renderSegment();
}
function renderSegment(){
 const s=current();if(!s)return;if(typeof resetMap==='function'){stopPlayback();$('online').checked=false;$('basemap').disabled=true;resetMap();renderThermal(s)}const b=s.base,d=s.diagnostics,q=b.circle_blocks.filter(z=>z.qualified);
 metricCards([['Flugzeit',dur(b.duration_s)+' min','Bewegungsabschnitt'],['GPS-Maximum',fmt(b.altitude_gps?.max_m)+' m','Absolute Höhe'],['Kreisfolgen',String(q.length),'Qualifiziert'],['Kandidaten Steigen',String(d.rising_episodes?.length??'–'),'Netto-Steigepisoden']]);
 $('time').max=b.duration_s;$('time').value=0;renderTime();renderPhases(d,b);renderContext(s);
 $('warnings').replaceChildren();const r=state.reports.get(state.selected);for(const w of [...(r.warnings||[]),...(r.limitations||[]),...(s.terrain?.limits||[])])$('warnings').append(el('li',String(w)));
}
function indexed(t,k){const i=t.columns.indexOf(k);return i<0?[]:t.rows.map(r=>val(r[i]))}
function pathSegments(xs,ys,px,py){let parts=[],part=[];for(let i=0;i<xs.length;i++){if(!Number.isFinite(xs[i])||!Number.isFinite(ys[i])){if(part.length)parts.push(part);part=[];continue}part.push([px(xs[i]),py(ys[i])])}if(part.length)parts.push(part);return parts}
function renderTime(){
 const s=current();if(!s)return;const t=s.timeline,ts=indexed(t,'t_s'),time=Number($('time').value);const i=ts.reduce((best,x,j)=>Math.abs(x-time)<Math.abs(ts[best]-time)?j:best,0);
 $('clock').textContent=dur(ts[i]);const values=[['GPS','gps_m','m'],['Druck','pressure_m','m'],['Netto 30 s','rate_30s_m_s','m/s'],['Bodengeschw.','ground_speed_kmh','km/h']].map(([name,k,u])=>name+' '+fmt(indexed(t,k)[i],k==='rate_30s_m_s'?2:0)+' '+u);
 const dtm=indexed(t,'dtm')[i];if(Number.isFinite(dtm)&&Number.isFinite(indexed(t,'gps_m')[i]))values.push('GPS–DTM '+fmt(indexed(t,'gps_m')[i]-dtm)+' m (Modellwert)');
 $('point-info').textContent=values.join(' · ');renderAltitude(s,i);renderPath(s,i);if(typeof renderFlightMap==='function'){renderFlightMap(s,i);renderRate(s,i)}
}
function renderAltitude(s,idx){
 const t=s.timeline,ts=indexed(t,'t_s'),sets=[['gps_m',palette.teal],['pressure_m',palette.blue],['dtm',palette.terrain],['dsm','#8a618f']];
 const all=sets.flatMap(([k])=>indexed(t,k));if(!all.some(Number.isFinite)){blank($('altchart'),'Keine Höhenwerte');return}
 const svg0=svg($('altchart'),'Höhenprofil'),g=axes(svg0,[0,Math.max(ts.at(-1),1)],domain(all),{xlabel:'Zeit ab Bewegung (min:s)',xformat:dur});
 for(const b of s.base.circle_blocks.filter(x=>x.qualified))svg0.append(svgEl('rect',{x:g.x(b.start_s),y:g.t,width:Math.max(1,g.x(b.end_s)-g.x(b.start_s)),height:g.H-g.b-g.t,fill:'#e7b477','fill-opacity':.23}));
 for(const [k,color] of sets)for(const p of pathSegments(ts,indexed(t,k),g.x,g.y))svg0.append(svgEl('polyline',{points:p.map(z=>z.join(',')).join(' '),stroke:color,'stroke-width':1.8,fill:'none'}));
 line(svg0,g.x(ts[idx]),g.t,g.x(ts[idx]),g.H-g.b,'axis',{stroke:palette.red,'stroke-width':1.7});const gy=indexed(t,'gps_m')[idx];if(Number.isFinite(gy))chartPoint(svg0,g.x(ts[idx]),g.y(gy),4,palette.red,'GPS '+fmt(gy)+' m');
 // Click to scrub within plotting rectangle (CSS-scaled SVG coordinates).
 svg0.addEventListener('pointerdown',e=>{const pt=svg0.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const px=pt.matrixTransform(svg0.getScreenCTM().inverse()).x;const v=Math.max(0,Math.min(ts.at(-1),(px-g.l)/(g.W-g.r-g.l)*ts.at(-1)));$('time').value=Math.round(v);renderTime()});
}
function renderPath(s,idx){
 const t=s.timeline,xs=indexed(t,'east_m'),ys=indexed(t,'north_m'),ts=indexed(t,'t_s');const svg0=svg($('pathchart'),'Relative GPS-Bahn');
 const xd=domain(xs),yd=domain(ys),l=45,r=20,top=17,bottom=33,w=600-l-r,h=260-top-bottom;
 const factor=Math.min(w/(xd[1]-xd[0]),h/(yd[1]-yd[0]));const cx=(xd[0]+xd[1])/2,cy=(yd[0]+yd[1])/2;
 const X=x=>l+w/2+(x-cx)*factor,Y=y=>top+h/2-(y-cy)*factor;
 for(let k=0;k<5;k++){const x=xd[0]+(xd[1]-xd[0])*k/4;line(svg0,X(x),top,X(x),260-bottom,'gridline');txt(svg0,X(x),253,fmt(x),{'text-anchor':'middle'})}
 for(let k=0;k<5;k++){const y=yd[0]+(yd[1]-yd[0])*k/4;line(svg0,l,Y(y),600-r,Y(y),'gridline');txt(svg0,l-6,Y(y)+3,fmt(y),{'text-anchor':'end'})}
 for(const p of pathSegments(xs,ys,X,Y))svg0.append(svgEl('polyline',{points:p.map(z=>z.join(',')).join(' '),fill:'none',stroke:palette.teal,'stroke-width':1.5,'stroke-opacity':.8}));
 for(const b of s.base.circle_blocks.filter(x=>x.qualified)){const p=ts.map((v,i)=>v>=b.start_s&&v<=b.end_s&&xs[i]!=null&&ys[i]!=null?[X(xs[i]),Y(ys[i])]:null).filter(Boolean);if(p.length>1)svg0.append(svgEl('polyline',{points:p.map(z=>z.join(',')).join(' '),fill:'none',stroke:palette.orange,'stroke-width':2.6}))}
 if(Number.isFinite(xs[idx])&&Number.isFinite(ys[idx]))chartPoint(svg0,X(xs[idx]),Y(ys[idx]),5,palette.red,'Zeit '+dur(ts[idx]));
 txt(svg0,600-r,13,'N ↑',{'text-anchor':'end'});
}
function renderPhases(d,b){
 const out=$('phasechart');out.replaceChildren();const lab={circle_rise:'Kreis · steigend',circle_hold:'Kreis · haltend',circle_sink:'Kreis · sinkend',other_rise:'Andere · steigend',other_hold:'Andere · haltend',other_sink:'Andere · sinkend',edge_unknown:'Rand ohne Rate'};
 for(const [k,v] of Object.entries(d.phase_accounting||{})){const row=el('div',undefined,'phase-row'),track=el('div',undefined,'phase-track'),fill=el('div',undefined,'phase-fill');fill.style.width=Math.max(0,Math.min(100,v.duration_s/b.duration_s*100))+'%';fill.style.background=k.includes('rise')?palette.green:k.includes('sink')?palette.orange:palette.blue;track.append(fill);row.append(el('span',lab[k]||k),track,el('strong',dur(v.duration_s)),el('strong',fmt(v.net_pressure_m)+' m'));out.append(row)}
 if(!out.children.length)out.append(el('p','Druckhöhe nicht verfügbar.','foot'));
 const blocks=d.circle_block_detail||[];const holder=$('blockchart');$('block-detail').textContent='';
 if(!blocks.length){blank(holder,'Keine geschlossenen GPS-Kreisfolgen erkannt.');return}
 const svg0=svg(holder,'Netto-Höhengewinn der Kreisfolgen'),yd=domain(blocks.map(x=>x.net_m),true),g=axes(svg0,[0,Math.max(blocks.length-1,1)],yd,{xlabel:'Kreisblock',xformat:x=>String(Math.min(blocks.length,Math.round(x)+1))});
 const width=Math.min(26,380/blocks.length);blocks.forEach((x,i)=>{const rect=svgEl('rect',{x:g.x(i)-width/2,y:Math.min(g.y(x.net_m),g.y(0)),width,height:Math.max(2,Math.abs(g.y(x.net_m)-g.y(0))),rx:2,fill:x.qualified?palette.teal:'#a6b4bc','aria-label':'Block '+(i+1)});rect.append(svgEl('title',{},fmt(x.net_m)+' m / '+x.circle_count+' Kreise'));activate(rect,()=>{$('time').value=x.start_s;renderTime();$('block-detail').textContent='Block '+(i+1)+' · '+dur(x.start_s)+' · '+x.circle_count+' Kreise · '+fmt(x.positive_fraction*100)+' % positiv · erste/beste/letzte Zweierfolge: '+[x.first_two_m_s,x.best_two_m_s,x.last_two_m_s].map(z=>fmt(z,2)).join(' / ')+' m/s'});svg0.append(rect)});
}
function renderContext(s){
 const root=$('context-detail');root.replaceChildren();const grid=el('div',undefined,'context-grid');
 const a=el('div');a.append(el('h3','Geländemodelle'));if(s.terrain){const d=s.terrain.dtm;a.append(el('p','DTM-Abdeckung '+fmt(d.center_coverage*100,1)+' % · 9-Punkt-Abdeckung '+fmt(d.complete_9point_coverage*100,1)+' %. GPS–DTM Median im Kernflug: '+fmt(d.core_center_gps_difference_m.median,1)+' m; gegenüber höchstem von 9 Modellpunkten: '+fmt(d.core_25m_highest_sample_gps_difference_m.median,1)+' m. Nur Modellsensitivität, kein Sicherheitsabstand.'))}else a.append(el('p','Kein Geländeprofil im Bericht enthalten.'));
 const b=el('div');b.append(el('h3','Historische Stationsdaten'));if(s.weather?.length){for(const w of s.weather){const vs=w.rows.map(r=>r.wind_mean_kmh).filter(Number.isFinite),gs=w.rows.map(r=>r.gust_kmh).filter(Number.isFinite);b.append(el('p',w.station+' · '+w.rows.length+' Intervalle · Mittelwind '+(vs.length?fmt(Math.min(...vs),1)+'–'+fmt(Math.max(...vs),1):'–')+' km/h · maximale Böe '+(gs.length?fmt(Math.max(...gs),1):'–')+' km/h. Nicht lokaler Flugwind.'))}}else b.append(el('p','Kein Stationsdatensatz im Bericht.'));grid.append(a,b);root.append(grid)
}
document.querySelectorAll('.nav').forEach(b=>b.addEventListener('click',()=>show(b.dataset.view)));
$('files').addEventListener('change',e=>{importFiles([...e.target.files]);e.target.value=''});
$('demo').addEventListener('click',demo);
$('clear').addEventListener('click',()=>{resetPrivate();state.selected=null;state.demo=false;$('import-status').textContent='Importierte Daten entfernt.';renderOverview();show('overview')});
for(const id of ['year','sort','metric'])$(id).addEventListener('change',renderOverview);
$('search').addEventListener('input',renderOverview);$('back').addEventListener('click',()=>show('overview'));$('segment').addEventListener('change',renderSegment);$('time').addEventListener('input',renderTime)
