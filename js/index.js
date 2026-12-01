import {bindOfflineReferences} from './offline-reference.js?v=20261201-1';
import {sourceStatusHTML} from './source-context.js?v=20261201-1';
import {createPersonalUI} from './personal-ui.js?v=20261201-1';
import {loadData,esc,el,matchWeatherChoices,sortAndFilter,prio,badge,labelAltitude,detailHTML,renderError,DEFAULT_FILTERS,filtersFromSearch,writeFilters,sitePoints} from './common.js?v=20261201-4';
import {createComparison} from './comparison.js?v=20261201-1';
const state=filtersFromSearch(window.location.search);
let data,comparison,personal;
bindOfflineReferences(el('cards'),()=>data);
function cardHTML(r){
 const abbrev=r.aggregation_abschnitte?.['Start und Gelände']||r['Startplatz / Schwierigkeit']||'';
 return `<div class="comparison-card-shell"><details class="site-card" data-id="${r.id}"><summary><div class="card-row"><span class="priority p-${prio(r)}">${prio(r)}</span><div style="min-width:0;flex:1"><h3>${esc(r.Startplatz)}<span data-personal-marker="${r.id}">${esc(personal?.marker(r.id)||'')}</span></h3><div class="sub">${labelAltitude(r['Höhe m'])} ü. M. · Startwind ${esc(r.Startwind)}</div></div>${badge(r,state.weather)}</div><p class="description">${esc(abbrev)}</p><div class="card-bottom"><div class="tagrow"><span class="small-tag">${esc(r.loc_class)}</span><span class="small-tag">XC · ${esc(r.XC)}</span>${sourceStatusHTML(r,data)}</div><span class="card-expand">Details ansehen ↓</span></div></summary><div class="card-details">${detailHTML(r,null,true,data)}${personal?.detailHTML(r)||''}</div></details>${comparison.buttonHTML(r)}</div>`;
}
function render(){if(!data)return;
 const active=document.activeElement,panel=active?.closest('[data-personal-site]');
 const action=panel&&['data-personal-favourite','data-personal-note','data-personal-save','data-personal-delete'].find(name=>active.hasAttribute(name));
 const focus=action?{site:panel.dataset.personalSite,action,start:active.selectionStart,end:active.selectionEnd}:null;
 const rows=personal.filter(sortAndFilter(data.sites,state,data.comparison_issues));
 const previouslyOpen=new Set([...el('cards').querySelectorAll('.site-card[open]')].map(d=>d.dataset.id));
 el('cards').innerHTML=rows.length?rows.map(cardHTML).join(''):'<div class="empty">Keine passenden Startplätze. Versuche andere Filter.</div>';
 el('cards').querySelectorAll('.site-card').forEach(d=>{if(previouslyOpen.has(d.dataset.id))d.open=true;});
 personal.bindDetails(el('cards'));
 if(focus){
  const target=el('cards').querySelector(`[data-personal-site="${focus.site}"] [${focus.action}]`)||el('personal-tools').querySelector('[data-personal-filter]')||el('search');
  target.focus({preventScroll:true});
  if(focus.action==='data-personal-note'&&target.setSelectionRange)target.setSelectionRange(focus.start,focus.end);
 }
 el('count').textContent=`(${rows.length} / ${data.sites.length})`;
 const c=data.conditions?.[state.weather];el('weather-info').textContent=state.weather?(c?.[2]||'Standortabhängige Eignung; Wind am Start gesondert prüfen.'):'Eine Wetterlage auswählen, um die Startplätze zu bewerten.';
 updateExpand();writeFilters(state);personal.syncNavigation();comparison.syncNavigation();
}
function updateExpand(){const cards=[...el('cards').querySelectorAll('.site-card')];el('expand').disabled=!cards.length;el('expand').textContent=cards.length&&cards.every(d=>d.open)?'Alle schliessen':'Alle öffnen';}
el('cards').addEventListener('toggle',updateExpand,true);
function onChange(){state.query=el('search').value;state.weather=el('weather').value;state.launchWind=el('launchWind').value;state.priority=el('priority').value;state.access=el('access').value;state.onlySuitable=el('onlySuitable').checked;state.sort=el('sort').value;render();}
for(const k of ['search','weather','launchWind','priority','access','onlySuitable','sort'])el(k).addEventListener('input',onChange);
el('clear').addEventListener('click',()=>{personal?.reset();for(const k of ['search','weather','launchWind','priority','access'])el(k).value='';el('onlySuitable').checked=DEFAULT_FILTERS.onlySuitable;el('sort').value=DEFAULT_FILTERS.sort;onChange();});
el('expand').addEventListener('click',()=>{const cards=[...document.querySelectorAll('.site-card')];const open=cards.some(d=>!d.open);cards.forEach(d=>d.open=open);el('expand').textContent=open?'Alle schliessen':'Alle öffnen';});
try{data=await loadData();personal=createPersonalUI(data.sites,el('personal-tools'),kind=>{if(kind==='note')document.querySelectorAll('[data-personal-marker]').forEach(e=>e.textContent=personal.marker(Number(e.dataset.personalMarker)));else render();});comparison=createComparison({sites:data.sites,issues:data.comparison_issues,container:el('site-comparison'),cards:el('cards'),onSelectionChange:()=>{writeFilters(state);personal.syncNavigation();}});matchWeatherChoices(el('weather'),data.weatherkeys||[]);if(!data.weatherkeys.includes(state.weather))state.weather='';for(const [id,key] of Object.entries({search:'query',weather:'weather',launchWind:'launchWind',priority:'priority',access:'access',sort:'sort'}))el(id).value=state[key];el('onlySuitable').checked=state.onlySuitable;document.querySelectorAll('[data-site-total]').forEach(e=>e.textContent=data.sites.length);document.querySelectorAll('[data-point-total]').forEach(e=>e.textContent=data.sites.flatMap(sitePoints).length);render();}catch(e){console.error(e);renderError(el('cards'),e.message);el('expand').disabled=true;}
