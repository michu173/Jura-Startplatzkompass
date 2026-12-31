'use strict';
// Local-only adapters. No storage, fetch, or third-party scripts.
function allFlights(){
 const a=new Map(state.book);for(const [n,r] of state.flights)a.set(n,{...a.get(n),...r});return [...a.values()];
}
function mergeBook(rows){
 const pending=new Map();
 for(const r of rows){
  const n=Number(r.flug_nr),date=escDate(r.datum);
  if(!Number.isInteger(n)||n<1||n>9999||!date||pending.has(n))throw Error('Flugbuch: ungültige oder doppelte Nummer/Datum');
  if((state.flights.has(n)&&state.flights.get(n).date!==date)||(state.book.has(n)&&state.book.get(n).date!==date))throw Error('Flugbuch: Datumskonflikt');
  pending.set(n,{flight:n,date,start:String(r.startplatz||''),landing:String(r.landeplatz||''),logMinutes:val(r.dauer_min),note:String(r.anmerkung||'')});
 }
 for(const [n,r] of pending)state.book.set(n,r);
}
function importExtras(j){
 if(!Array.isArray(j.flightbook)||j.flightbook.length>10000)throw Error('Flugbuch fehlt');
 mergeBook(j.flightbook);
 for(const [n,v] of Object.entries(j.analyses||{}))if(typeof v==='string'&&state.book.has(Number(n)))state.analyses.set(Number(n),v);
 state.training=typeof j.training==='string'?j.training:'';
 state.coaching=typeof j.coaching==='string'?j.coaching:'';
}
function validateGeo(r){
 for(const s of r.segments||[]){
  if(!s.geography)continue;
  const g=s.geography,ts=indexed(s.timeline,'t_s');
  if(g.schema!=='wgs84-timeline/1'||!Array.isArray(g.rows)||g.rows.length!==ts.length||g.rows.some((p,i)=>!Array.isArray(p)||p.length!==3||p[0]!==ts[i]||!validLonLat(p[1],p[2])))throw Error('Geografische Zuordnung ungültig');
 }
}
function validLonLat(lon,lat){return Number.isFinite(lon)&&Number.isFinite(lat)&&Math.abs(lon)<=180&&Math.abs(lat)<=85.05112878}
function importHotspots(input,gpx){
 let pts=[];
 if(gpx){const doc=new DOMParser().parseFromString(input,'application/xml');if(doc.querySelector('parsererror'))throw Error('GPX ungültig');pts=[...doc.getElementsByTagNameNS('*','wpt')].map(e=>[Number(e.getAttribute('lon')??NaN),Number(e.getAttribute('lat')??NaN),e.getElementsByTagNameNS('*','name')[0]?.textContent||'Hotspot']);}
 else {if(!Array.isArray(input.features))throw Error('GeoJSON ungültig');pts=input.features.map(f=>{if(f.geometry?.type!=='Point')throw Error('Nur Point-Hotspots unterstützt');return [...f.geometry.coordinates.slice(0,2),String(f.properties?.name||'Hotspot')]})}
 if(!pts.length||pts.length>10000||pts.some(p=>!validLonLat(p[0],p[1])))throw Error('Hotspot-Koordinaten oder Anzahl ungültig');
 if(state.hotspots.length+pts.length>10000)throw Error('Maximal 10000 Hotspots');state.hotspots.push(...pts);return pts.length;
}
function resetPrivate(){stopPlayback();state.flights.clear();state.reports.clear();state.book.clear();state.analyses.clear();state.training='';state.coaching='';state.hotspots=[];$('online').checked=false;$('basemap').disabled=true;for(const id of ['flight-map','compare-map','analysis-text','training-text','coaching-text','monthly','compare-chart','compare-metrics','compare-select','thermal-lab','altchart','pathchart','context-detail','warnings','phasechart','blockchart','block-detail','point-info','detail-metrics','flight-title','flight-meta','detail-empty','map-caption','map-legend','clock','segment','rate-chart','speed-chart','tile-status','flights','trend','scatter','data-notice','search','year','count','hours','maxalt','blocks','import-status'])$(id).replaceChildren();$('search').value='';$('window-start').value='0';$('window-end').value='';resetMap();}
const project=(lon,lat)=>[(lon+180)/360,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2];
function mapPoints(seg){
 const t=seg.timeline,geo=seg.geography?.rows;
 if(geo)return geo.map(([time,lon,lat])=>({time,xy:project(lon,lat)}));
 const xs=indexed(t,'east_m'),ys=indexed(t,'north_m');
 return indexed(t,'t_s').map((time,i)=>({time,xy:Number.isFinite(xs[i])&&Number.isFinite(ys[i])?[xs[i],-ys[i]]:null}));
}
function bounds(pts){
 const a=pts.filter(p=>p.xy).map(p=>p.xy);if(!a.length)return null;
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(const [x,y] of a){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
 return {cx:(minX+maxX)/2,cy:(minY+maxY)/2,span:Math.max(maxX-minX,maxY-minY,1e-9)*1.18};
}
const colors=['#08746a','#d97706','#4169a5','#a44c87'];
const mapView={zoom:1,dx:0,dy:0,base:null};
function resetMap(){mapHit=null;Object.assign(mapView,{zoom:1,dx:0,dy:0,base:null});}
function phaseAt(s,time){return (s.base.circles||[]).some(c=>time>=c.start_s&&time<=c.end_s)?'circle':'other'}
function trackColor(s,i,mode,ranges){
 if(mode==='phase')return phaseAt(s,s.timeline.rows[i][s.timeline.columns.indexOf('t_s')])==='circle'?'#d97706':'#08746a';
 const col=s.timeline.columns.indexOf(mode),v=col<0?null:val(s.timeline.rows[i][col]);
 if(v===null)return '#94a3a8';
 if(mode==='rate_30s_m_s')return v>.3?'#16845a':v<-.3?'#d24d59':'#748c97';
 const [lo,hi]=ranges;return 'hsl('+Math.round(230-195*Math.max(0,Math.min(1,(v-lo)/(hi-lo||1))))+' 75% 43%)';
}
function renderFlightMap(s,idx){
 $('online').disabled=!s.geography;if(!s.geography){$('online').checked=false;$('basemap').disabled=true}const points=mapPoints(s);if(!mapView.base)mapView.base=bounds(points);
 const mode=$('track-mode').value,values=indexed(s.timeline,mode).filter(Number.isFinite),range=values.length?[Math.min(...values),Math.max(...values)]:[0,1];
 $('map-caption').textContent=(s.geography?'WGS84 · geografische Bahn':'Relative Bahn · keine geografische Lage')+($('online').checked&&s.geography?' · © swisstopo':' · offline');
 $('map-legend').textContent=mode==='rate_30s_m_s'?'Grün: > +0.3 m/s · Rot: < −0.3 m/s · Grau: Halten / fehlend':mode==='phase'?'Orange: GPS-Kreisbahn · Grün: andere Bahn':fmt(range[0])+'–'+fmt(range[1])+(mode==='gps_m'?' m GPS':' km/h')+' · Blau tief, Rot hoch · Grau fehlend';
 drawMap($('flight-map'),[{points,color:(i)=>trackColor(s,i,mode,range),selected:idx,blocks:$('show-blocks').checked?s.base.circle_blocks:[],episodes:$('show-rise').checked?s.diagnostics.rising_episodes:[]}],mapView,!!s.geography,true);
}
let mapHit=null;
function drawMap(holder,tracks,view,geographic,interactive){
 const b=view.base||bounds(tracks.flatMap(t=>t.points));if(!b){blank(holder,'Keine Kartengeometrie.');return}
 const W=holder.clientWidth||300,H=holder.clientHeight||300,factor=Math.min(W,H)/b.span*(view.zoom||1);
 const X=x=>W/2+(x-b.cx)*factor+(view.dx||0),Y=y=>H/2+(y-b.cy)*factor+(view.dy||0);
 // Keep the SVG stable while scrubbing; pointer handlers survive redraws.
 let root=holder.querySelector('svg');if(!root){root=svg(holder,'Interaktive Flugkarte',W,H);if(interactive)installMapEvents(root);}
 root.setAttribute('viewBox',`0 0 ${W} ${H}`);const tileKey=JSON.stringify([W,H,b,view.zoom,view.dx,view.dy,interactive&&geographic&&$('online').checked,$('basemap').value]);let tiles=root.querySelector('g[data-tiles]');const reuse=tiles&&tiles.getAttribute('data-tiles')===tileKey;if(!reuse)tiles=svgEl('g',{'data-tiles':tileKey});if(!reuse)root.replaceChildren(tiles);else if(root.children)while(root.children.length>1)root.lastElementChild?root.lastElementChild.remove():root.children.pop();
 if(interactive)mapHit={points:tracks[0].points,X,Y,W,H};
 const online=interactive&&geographic&&$('online').checked;
 if(interactive&&!online)$('tile-status').textContent='';
 if(online&&!reuse){
  const z=Math.max(1,Math.min(18,Math.round(Math.log2(factor/256)))),n=2**z,sz=factor/n;
  const [layer,ext]=({national:['ch.swisstopo.pixelkarte-farbe','jpeg'],aerial:['ch.swisstopo.swissimage','jpeg'],relief:['ch.swisstopo.swissalti3d-reliefschattierung','png']})[$('basemap').value]||['ch.swisstopo.pixelkarte-farbe','jpeg'];
  const startX=Math.max(0,Math.floor((b.cx+(-W/2-(view.dx||0))/factor)*n)),endX=Math.min(n-1,Math.floor((b.cx+(W/2-(view.dx||0))/factor)*n));
  const startY=Math.max(0,Math.floor((b.cy+(-H/2-(view.dy||0))/factor)*n)),endY=Math.min(n-1,Math.floor((b.cy+(H/2-(view.dy||0))/factor)*n));
  $('tile-status').textContent='Kartenkacheln werden geladen …';let loaded=0,failed=0,total=0;
  const report=()=>{if(tiles.getAttribute('data-tiles')!==root.querySelector('g[data-tiles]')?.getAttribute('data-tiles')||!$('online').checked)return;$('tile-status').textContent=failed?'Kartenkacheln teilweise oder vollständig nicht verfügbar. Die Flugbahn bleibt sichtbar.':loaded===total?'':'Kartenkacheln werden geladen …'};
  if((endX-startX+1)*(endY-startY+1)<=80)for(let x=startX;x<=endX;x++)for(let y=startY;y<=endY;y++){const image=svgEl('image',{x:X(x/n),y:Y(y/n),width:sz+.3,height:sz+.3});total++;image.addEventListener('load',()=>{loaded++;report()});image.addEventListener('error',()=>{failed++;report()});image.setAttribute('href',`https://wmts.geo.admin.ch/1.0.0/${layer}/default/current/3857/${z}/${x}/${y}.${ext}`);tiles.append(image)}
  if(!total)$('tile-status').textContent='Keine Kacheln für diese Ansicht. Einpassen oder offline weiterfahren.';
 }
 for(let x=0;x<W;x+=80)line(root,x,0,x,H,'gridline',{stroke:'#bacac2','stroke-opacity':.45});
 for(let y=0;y<H;y+=80)line(root,0,y,W,y,'gridline',{stroke:'#bacac2','stroke-opacity':.45});
 for(const t of tracks){
  // Split at missing geometry / time gaps, never connect filtered-out phases.
  let path='',lastColor=null;function flush(){if(path)root.append(svgEl('path',{d:path,'data-track':'true',stroke:lastColor,fill:'none','stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'}));path=''}
  for(let i=1;i<t.points.length;i++){const a=t.points[i-1],p=t.points[i],c=typeof t.color==='function'?t.color(i):t.color;
   if(!a.xy||!p.xy||p.time-a.time>10||p.time<=a.time){flush();lastColor=null;continue}
   if(c!==lastColor){flush();lastColor=c}path+=(path?' L':'M')+X(a.xy[0])+','+Y(a.xy[1])+' L'+X(p.xy[0])+','+Y(p.xy[1]);
  }flush();
  for(const [events,color] of [[t.blocks||[],'#d48c42'],[t.episodes||[],'#16845a']])for(const event of events){const pts=t.points.filter(p=>p.xy&&p.time>=event.start_s&&p.time<=event.end_s);if(pts.length){const point=pts[Math.floor(pts.length/2)];const mark=svgEl('circle',{cx:X(point.xy[0]),cy:Y(point.xy[1]),r:9,fill:'none',stroke:color,'stroke-width':2,'stroke-dasharray':event.qualified===false?'3 2':'none'});mark.append(svgEl('title',{},'Historischer Kandidat · '+dur(event.start_s)));root.append(mark)}}
  const good=t.points.filter(p=>p.xy);for(const [p,l,c] of [[good[0],interactive?'Start':'Fensterbeginn','#08746a'],[good.at(-1),interactive?'Ende':'Fensterende','#172d36']])if(p){chartPoint(root,X(p.xy[0]),Y(p.xy[1]),5,c,l)}
  const sel=t.points[t.selected];if(sel?.xy)chartPoint(root,X(sel.xy[0]),Y(sel.xy[1]),7,'#d54858','Zeitposition');
 }
 if(interactive&&geographic&&$('hotspots').checked)for(const [lon,lat,name] of state.hotspots){const [x,y]=project(lon,lat),px=X(x),py=Y(y);if(px>=0&&px<=W&&py>=0&&py<=H)chartPoint(root,px,py,4,'#d48c42',name)}
 if(geographic){const lat=Math.atan(Math.sinh(Math.PI*(1-2*b.cy)))*180/Math.PI;const meters=40075016.7*Math.cos(lat*Math.PI/180)*80/factor;line(root,12,H-32,92,H-32,'axis',{stroke:'#172d36','stroke-width':3});txt(root,12,H-38,meters>=1000?fmt(meters/1000,1)+' km':fmt(meters)+' m')}
 txt(root,W-12,20,'N ↑',{'text-anchor':'end','font-weight':700});
 txt(root,12,H-12,online?'© swisstopo':geographic?'WGS84 · offline':'Relative Meter',{fill:'#172d36'});
}
function installMapEvents(root){
 const pointers=new Map();let moved=false;
 root.addEventListener('pointerdown',e=>{root.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);moved=pointers.size>1});
 root.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId),next=[e.clientX,e.clientY];if(pointers.size===2){const other=[...pointers].find(([id])=>id!==e.pointerId)[1];const d=Math.hypot(old[0]-other[0],old[1]-other[1]);if(d>0)mapView.zoom=Math.max(.25,Math.min(64,mapView.zoom*Math.hypot(next[0]-other[0],next[1]-other[1])/d));}else{mapView.dx+=next[0]-old[0];mapView.dy+=next[1]-old[1]}pointers.set(e.pointerId,next);moved=true;drawCurrentMap()});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(type,e=>{if(type==='pointerup'&&!moved&&pointers.size===1&&mapHit){const rect=root.getBoundingClientRect(),x=(e.clientX-rect.left)*mapHit.W/rect.width,y=(e.clientY-rect.top)*mapHit.H/rect.height;let best=null,dist=25;for(const p of mapHit.points)if(p.xy){const d=Math.hypot(mapHit.X(p.xy[0])-x,mapHit.Y(p.xy[1])-y);if(d<dist){dist=d;best=p}}if(best){$('time').value=best.time;renderTime()}}pointers.delete(e.pointerId)});
 root.addEventListener('wheel',e=>{e.preventDefault();zoomTrack(e.deltaY<0?1.25:.8)},{passive:false});
}
function drawCurrentMap(){const s=current();if(!s)return;const ts=indexed(s.timeline,'t_s'),time=Number($('time').value);renderFlightMap(s,ts.reduce((b,x,i)=>Math.abs(x-time)<Math.abs(ts[b]-time)?i:b,0))}
function zoomTrack(z){mapView.zoom=Math.max(.25,Math.min(64,mapView.zoom*z));drawCurrentMap()}
let timer=null;
function stopPlayback(){if(timer!==null)clearInterval(timer);timer=null;$('play').textContent='▶ Wiedergabe'}
function play(){if(timer!==null){stopPlayback();return}const s=current();if(!s)return;if(+$('time').value>=+$('time').max)$('time').value=0;$('play').textContent='Ⅱ Pause';let last=performance.now();timer=setInterval(()=>{let now=performance.now();let next=Number($('time').value)+Math.max(1,Math.round((now-last)/1000*Number($('speed').value)));last=now;$('time').value=Math.min(next,+$('time').max);renderTime();if(next>=+$('time').max)stopPlayback()},1000)}
function renderRate(s,idx){
 const ts=indexed(s.timeline,'t_s');
 for(const [id,col,label,unit] of [['rate-chart','rate_30s_m_s','Netto-Druckhöhenrate','m/s'],['speed-chart','ground_speed_kmh','Bodengeschwindigkeit','km/h']]){
  const rs=indexed(s.timeline,col),root=$(id);if(!rs.some(Number.isFinite)){blank(root,'Keine Messwerte.');continue}
  const node=svg(root,label),g=axes(node,[0,Math.max(ts.at(-1),1)],domain([...rs,0]),{xlabel:'Zeit · '+unit,xformat:dur,dec:1});
  for(const p of pathSegments(ts,rs,g.x,g.y))node.append(svgEl('polyline',{points:p.map(z=>z.join(',')).join(' '),stroke:palette.teal,'stroke-width':2,fill:'none'}));
  line(node,g.x(ts[idx]),g.t,g.x(ts[idx]),g.H-g.b,'axis',{stroke:palette.red,'stroke-width':2});
  if(Number.isFinite(rs[idx]))chartPoint(node,g.x(ts[idx]),g.y(rs[idx]),4,palette.red,fmt(rs[idx],2)+' '+unit);
  node.addEventListener('pointerdown',e=>{const pt=node.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const x=pt.matrixTransform(node.getScreenCTM().inverse()).x;$('time').value=Math.round(Math.max(0,Math.min(ts.at(-1),(x-g.l)/(g.W-g.r-g.l)*ts.at(-1))));renderTime()});
 }
}
function renderThermal(s){
 const root=$('thermal-lab');root.replaceChildren();const bs=s.diagnostics.circle_block_detail||[];
 if(!bs.length)root.append(el('p','Keine Kreisblöcke erkannt.'));
 for(const [i,b] of bs.entries()){
  const d=el('details',undefined,'thermal-block');d.append(el('summary',`Block ${i+1} · ${b.qualified?'qualifiziert':'nicht qualifiziert'} · ${fmt(b.net_m)} m · ${fmt(b.net_rate_m_s,2)} m/s`));
  d.append(el('p',`${b.circle_count} Kreise · ${dur(b.duration_s)} min:s · ${fmt(b.positive_fraction==null?null:b.positive_fraction*100)} % positiv · erste/beste/letzte Zweierfolge: ${[b.first_two_m_s,b.best_two_m_s,b.last_two_m_s].map(x=>fmt(x,2)).join(' / ')} m/s`));
  const button=el('button','Auf Karte und Profil zeigen');button.addEventListener('click',()=>{$('time').value=b.start_s;renderTime();$('flight-map').scrollIntoView({block:'center'})});d.append(button);
  const c=el('div',undefined,'chart');d.append(c);const rates=(b.individual_circles||[]).map(x=>x.rate_m_s),valid=rates.filter(Number.isFinite);if(valid.length){const node=svg(c,'Einzelkreisraten m/s'),g=axes(node,[0,Math.max(rates.length-1,1)],domain([...valid,0]),{dec:1,xformat:v=>String(Math.round(v)+1),xlabel:'Kreis'});rates.forEach((v,j)=>{if(Number.isFinite(v)){node.append(svgEl('rect',{x:g.x(j)-8,y:Math.min(g.y(0),g.y(v)),width:16,height:Math.max(1,Math.abs(g.y(v)-g.y(0))),fill:v>=0?'#16845a':'#d24d59'}))}});}
  const table=el('table');for(const [j,circle] of (b.individual_circles||[]).entries()){const tr=el('tr');for(const x of ['Kreis '+(j+1),dur(circle.duration_s),fmt(circle.rate_m_s,2)+' m/s',fmt(circle.ground_radius_proxy_m)+' m Radiusproxy'])tr.append(el('td',x));table.append(tr)}const wrap=el('div',undefined,'table-scroll');wrap.append(table);d.append(wrap,el('p','Zentrumdrift: '+fmt(b.center_drift_kmh,1)+' km/h (Bodenbahn, kein Wind)'));root.append(d);
 }
 const episodes=s.diagnostics.rising_episodes||[];root.append(el('h3','Netto-Steigepisoden (auch ohne Kreisbahn)'));
 for(const e of episodes){const button=el('button',`${dur(e.start_s)} · ${fmt(e.pressure_delta_m)} m · ${fmt(e.pressure_mean_m_s,2)} m/s`,'secondary');button.addEventListener('click',()=>{$('time').value=e.start_s;renderTime()});root.append(button)}
}
function renderCompareOptions(){
 $('compare-map').replaceChildren();$('compare-chart').replaceChildren();$('compare-metrics').replaceChildren();const root=$('compare-select');root.replaceChildren();for(let i=0;i<4;i++){const s=el('select');s.setAttribute('aria-label','Vergleichsabschnitt '+(i+1));s.append(el('option','— Abschnitt wählen —'));s.options[0].value='';for(const [n,r] of state.reports)r.segments.forEach((seg,j)=>{const o=el('option','#'+n+' – Abschnitt '+(j+1));o.value=n+':'+j;s.append(o)});root.append(s)}
}
function renderComparison(){
 const chosen=[...$('compare-select').querySelectorAll('select')].map(x=>x.value).filter(Boolean);
 if(chosen.length<2||new Set(chosen).size!==chosen.length){blank($('compare-map'),'Zwei bis vier verschiedene Abschnitte wählen.');blank($('compare-chart'),'Keine Auswahl.');$('compare-metrics').replaceChildren();return}
 const start=Number($('window-start').value)||0,end=$('window-end').value===''?Infinity:Number($('window-end').value),phase=$('phase-filter').value;
 if(start<0||end<=start){blank($('compare-map'),'Ungültiges Zeitfenster.');blank($('compare-chart'),'Ungültiges Zeitfenster.');$('compare-metrics').replaceChildren();return}
 const data=chosen.map((v,i)=>{const [n,j]=v.split(':').map(Number),s=state.reports.get(n).segments[j];const include=t=>t>=start&&t<=end&&(phase==='all'||phaseAt(s,t)===phase);return {n,j,s,color:colors[i],points:mapPoints(s).map(p=>({...p,xy:include(p.time)?p.xy:null})),ts:indexed(s.timeline,'t_s'),ys:indexed(s.timeline,'gps_m').map((y,k)=>include(s.timeline.rows[k][s.timeline.columns.indexOf('t_s')])?y:null)}});
 $('compare-map').replaceChildren();drawMap($('compare-map'),data.filter(d=>d.s.geography),{zoom:1},true,false);
 const all=data.flatMap(d=>d.ys).filter(Number.isFinite);if(all.length){const node=svg($('compare-chart'),'Vergleich GPS-Höhen'),g=axes(node,[start,Math.max(start+1,Math.min(end,Math.max(...data.map(d=>d.ts.at(-1)))))],domain(all),{xlabel:'Zeit ab Bewegung',xformat:dur});for(const d of data)for(const p of pathSegments(d.ts,d.ys,g.x,g.y))node.append(svgEl('polyline',{points:p.map(z=>z.join(',')).join(' '),stroke:d.color,'stroke-width':2,fill:'none'}))}else blank($('compare-chart'),'Keine GPS-Höhen im Fenster.');
 const root=$('compare-metrics');root.replaceChildren();for(const d of data){const p=el('p',`#${d.n} · Abschnitt ${d.j+1}: ${dur(d.s.base.duration_s)} min:s gesamt · GPS max. ${fmt(d.s.base.altitude_gps?.max_m)} m gesamt`+(!d.s.geography?' · keine absolute Geometrie':''));p.style.color=d.color;root.append(p)}
}
function renderProgress(){
 const root=$('monthly');root.replaceChildren();const grouped=new Map();
 for(const r of allFlights()){const month=r.date.slice(0,7),m=grouped.get(month)||{book:0,minutes:0,durationCount:0,tracks:0,seconds:0};if(state.book.has(r.flight)){m.book++;if(r.logMinutes!==null&&r.logMinutes!==undefined){m.minutes+=r.logMinutes;m.durationCount++}}if(state.reports.has(r.flight)){m.tracks++;if(Number.isFinite(r.duration_s))m.seconds+=r.duration_s}grouped.set(month,m)}
 const t=el('table'),head=el('tr');for(const h of ['Monat','Flugbuch','Logbuchzeit','Detailberichte','IGC-Bewegungszeit'])head.append(el('th',h));t.append(head);
 for(const [k,m] of [...grouped].sort()){const tr=el('tr');for(const v of [k,m.book,m.durationCount?fmt(m.minutes)+' min':'–',m.tracks,m.tracks?htime(m.seconds):'–'])tr.append(el('td',String(v)));t.append(tr)}root.append(t);$('training-text').textContent=state.training||'Kein Trainingsplan importiert.';$('coaching-text').textContent=state.coaching||'Keine Coaching-Referenzen importiert.';
}
for(const id of ['track-mode','basemap','hotspots','show-blocks','show-rise'])$(id).addEventListener('change',drawCurrentMap);
$('online').addEventListener('change',()=>{$('basemap').disabled=!$('online').checked;drawCurrentMap()});
$('fit-track').addEventListener('click',()=>{resetMap();drawCurrentMap()});$('zoom-in').addEventListener('click',()=>zoomTrack(1.4));$('zoom-out').addEventListener('click',()=>zoomTrack(1/1.4));
$('play').addEventListener('click',play);$('compare-update').addEventListener('click',renderComparison);window.addEventListener('resize',()=>{if(!$('detail').classList.contains('hidden'))drawCurrentMap()});
renderOverview();

// Fixed, same-origin archive URL. Local imports never become requests.
async function loadPublicArchive(){
 if(importing)return;const button=$('load-archive');button.disabled=true;$('files').disabled=true;$('demo').disabled=true;$('clear').disabled=true;
 $('import-status').textContent='Öffentliches Flugarchiv wird geladen …';
 try{const response=await fetch('./data/flight-archive.json.gz',{credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok)throw Error('HTTP '+response.status);const blob=await response.blob();await importFiles([new File([blob],'flight-archive.json.gz')]);}
 catch(e){$('import-status').textContent='Öffentliches Archiv nicht verfügbar: '+e.message+' · Erneut laden oder Datei lokal öffnen.';}
 finally{button.disabled=false;$('files').disabled=false;$('demo').disabled=false;$('clear').disabled=false;}
}
$('load-archive').addEventListener('click',loadPublicArchive);
// The script runs after the DOM is ready. Tests can exercise the import without a network.
if(typeof window.location!=='undefined'&&window.location.protocol.startsWith('http'))loadPublicArchive();
