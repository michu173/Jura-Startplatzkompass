import {esc,sitePoints,labelAltitude} from './common.js?v=20261022-1';

export const COMPARISON_LIMIT=3;
const UNKNOWN='Nicht hinterlegt / unklar';
const stored=value=>typeof value==='string'&&value.trim()?value:UNKNOWN;

/** Only complete canonical IDs, without duplicates; keep the user's order. */
export function comparisonIds(search,sites){
 const known=new Set(sites.map(site=>site.id));
 const values=(new URLSearchParams(search).get('compare')||'').split(',');
 return [...new Set(values.filter(value=>/^[1-9]\d*$/.test(value)).map(Number).filter(id=>known.has(id)))].slice(0,COMPARISON_LIMIT);
}

const paragraph=value=>`<p>${esc(stored(value))}</p>`;
function labelled(label,value){return `<p><strong>${esc(label)}:</strong> ${esc(stored(value))}</p>`;}
export function comparisonRows(site,issues=[]){
 const sections=site.aggregation_abschnitte||{};
 const priority=['A','B','C','D'].includes(site.category)?site.category:UNKNOWN;
 const positions=sitePoints(site);
 const variants=positions.length?`<ul>${positions.map(point=>`<li><strong>${esc(point.name)}</strong> · ${labelAltitude(point.alt)}<br><a href="https://www.google.com/maps?q=${encodeURIComponent([point.lat,point.lon].join(','))}" target="_blank" rel="noopener noreferrer">${esc(point.lat)}, ${esc(point.lon)} · Position ↗</a></li>`).join('')}</ul>`:paragraph(null);
 const unresolved=issues.filter(issue=>issue.site===site.Startplatz&&issue.status==='unresolved');
 return [
  ['Kanonische Schwierigkeit',paragraph(site.schwierigkeit_kanonisch)],
  ['Persönliche Priorität A–D',labelled('Priorität',priority)+labelled('Persönliche Einschätzung',site['Für dich'])],
  ['Startwind (gespeichert)',paragraph(site.Startwind)],
  ['Start und Gelände',paragraph(sections['Start und Gelände']||site['Startplatz / Schwierigkeit'])],
  ['Anreise und Zustieg',labelled('Zugangsart',site.loc_class)+labelled('ÖV zum Startgebiet',site['ÖV zum Startgebiet'])+labelled('Weg ab Bahn/Auto',site['Weg ab Bahn/Auto'])],
  ['Gefahren',paragraph(sections.Gefahren||site['Wichtigstes Risiko'])],
  ['Regeln und Einschränkungen',paragraph(sections['Regeln und Einschränkungen']||site['Weitere Details / lokale Regeln'])],
  ['Landung',paragraph(sections.Landen||site['Offizieller LP / Landung'])],
  ['Rückkehr und Solo-Rückholung',paragraph(site['Solo-Anfahrt und Rückholung'])+paragraph(sections['Anreise und Solo-Rückholung'])],
  ['Startpositionen / Varianten',variants],
  ['Quellenlage / offene Angaben',paragraph(site['Quellenlage / Freigabe'])+unresolved.map(issue=>labelled(`Ungeklärt: ${stored(issue.field)}`,issue.sources)+labelled('Gespeicherter Hinweis',issue.resolution)).join('')]
 ];
}

export function comparisonHTML(sites,issues=[]){
 if(!sites.length)return '';
 const rows=sites.map(site=>comparisonRows(site,issues));
 return `<div class="comparison-matrix" style="--comparison-columns:${sites.length}">${rows[0].map(([label],index)=>`<section class="comparison-field"><h4>${esc(label)}</h4><div class="comparison-values">${sites.map((site,siteIndex)=>`<div class="comparison-value"><h5>${esc(site.Startplatz)}</h5>${rows[siteIndex][index][1]}</div>`).join('')}</div></section>`).join('')}</div>`;
}

/** Compass-only controller; card actions remain outside each details/summary. */
export function createComparison({sites,issues=[],container,cards,onSelectionChange=()=>{}}){
 let selected=comparisonIds(window.location.search,sites),opened=false;
 container.innerHTML=`<div class="comparison-toolbar"><div><h2 id="comparison-title" tabindex="-1">Startplätze vergleichen <span id="comparison-count"></span></h2><p id="comparison-help">2–3 Startplätze auswählen. Die Auswahl bleibt beim Filtern und beim Wechsel zur Karte erhalten.</p></div><div class="comparison-actions"><button type="button" class="mini-action" data-comparison-open aria-controls="comparison-view" aria-expanded="false">Vergleich öffnen</button><button type="button" class="mini-action" data-comparison-clear>Auswahl leeren</button></div></div><ul class="comparison-selection" aria-label="Ausgewählte Startplätze"></ul><p class="comparison-status" role="status" aria-live="polite"></p><div id="comparison-view" hidden></div>`;
 const title=container.querySelector('#comparison-title');
 const count=container.querySelector('#comparison-count');
 const list=container.querySelector('.comparison-selection');
 const status=container.querySelector('.comparison-status');
 const view=container.querySelector('#comparison-view');
 const openButton=container.querySelector('[data-comparison-open]');
 const clearButton=container.querySelector('[data-comparison-clear]');
 const chosen=()=>selected.map(id=>sites.find(site=>site.id===id));
 function buttonHTML(site){return `<button type="button" class="mini-action comparison-select" data-compare-id="${esc(site.id)}" aria-pressed="${selected.includes(site.id)}" aria-describedby="comparison-help" aria-label="${esc(site.Startplatz)} ${selected.includes(site.id)?'aus Vergleich entfernen':'zum Vergleich hinzufügen'}"${selected.length===COMPARISON_LIMIT&&!selected.includes(site.id)?' disabled':''}>${selected.includes(site.id)?'✓ Im Vergleich':'＋ Vergleichen'}</button>`;}
 function refreshButtons(){cards.querySelectorAll('[data-compare-id]').forEach(button=>{
  const id=Number(button.dataset.compareId),site=sites.find(site=>site.id===id),active=selected.includes(id);
  if(!site)return;
  button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',`${site.Startplatz} ${active?'aus Vergleich entfernen':'zum Vergleich hinzufügen'}`);
  button.textContent=active?'✓ Im Vergleich':'＋ Vergleichen';button.disabled=selected.length===COMPARISON_LIMIT&&!active;
 });}
 function syncNavigation(){
  document.querySelectorAll('.topnav a[href],a.brand[href]').forEach(anchor=>{
   const target=new URL(anchor.getAttribute('href'),window.location.href);target.searchParams.delete('compare');
   if(selected.length)target.searchParams.set('compare',selected.join(','));anchor.href=target.href;
  });
 }
 function writeSelection(){
  const url=new URL(window.location.href);url.searchParams.delete('compare');
  if(selected.length)url.searchParams.set('compare',selected.join(','));
  try{window.history.replaceState(null,'',url);}catch{}
  onSelectionChange();
  // Preserve current filter links even when history updates are throttled.
  syncNavigation();
 }
 function render(message=''){
  if(selected.length<2)opened=false;
  count.textContent=`(${selected.length}/${COMPARISON_LIMIT})`;
  openButton.disabled=selected.length<2;openButton.setAttribute('aria-expanded',String(opened));openButton.textContent=opened?'Vergleich schliessen':'Vergleich öffnen';
  clearButton.disabled=!selected.length;
  list.innerHTML=chosen().map(site=>`<li><span>${esc(site.Startplatz)}</span><button type="button" class="mini-action" data-comparison-remove="${site.id}" aria-label="${esc(site.Startplatz)} aus Vergleich entfernen">Entfernen</button></li>`).join('');
  status.textContent=message||(selected.length===COMPARISON_LIMIT?'Maximal 3 Startplätze ausgewählt. Zum Tauschen zuerst einen entfernen.':selected.length<2?`Noch ${2-selected.length} ${selected.length?'Startplatz':'Startplätze'} für einen Vergleich auswählen.`:'Ein dritter Startplatz kann ergänzt werden.');
  view.hidden=!opened;
  view.innerHTML=opened?`<h3 tabindex="-1">Vergleich von ${selected.length} Startplätzen</h3><p class="comparison-explanation">Die kanonische Schwierigkeit und deine persönliche Priorität A–D sind getrennte Angaben. Startwind ist eine gespeicherte Richtungsangabe, kein aktueller Wind und keine Startfreigabe. Unbekannte Angaben bleiben offen.</p>${comparisonHTML(chosen(),issues)}<p class="detail-disclaimer">Planungshilfe. Aktuelles Wetter, Luftraum, Start- und Landeregeln sowie Rückkehr vor Ort selbst prüfen. Keine Live-Daten.</p>`:'';
  refreshButtons();
 }
 function toggle(id){
  const site=sites.find(site=>site.id===id);if(!site)return;
  const removing=selected.includes(id);
  if(!removing&&selected.length===COMPARISON_LIMIT)return;
  selected=removing?selected.filter(value=>value!==id):[...selected,id];
  render(`${site.Startplatz} ${removing?'entfernt':'ausgewählt'}. ${selected.length} von 3 ausgewählt.${selected.length<2?' Für den Vergleich sind mindestens 2 nötig.':selected.length===3?' Auswahl vollständig.':''}`);writeSelection();
 }
 cards.addEventListener('click',event=>{const button=event.target.closest('[data-compare-id]');if(button&&cards.contains(button))toggle(Number(button.dataset.compareId));});
 container.addEventListener('click',event=>{
  const remove=event.target.closest('[data-comparison-remove]');
  if(remove){toggle(Number(remove.dataset.comparisonRemove));(list.querySelector('button')||title).focus();return;}
  if(event.target.closest('[data-comparison-clear]')){selected=[];render('Vergleichsauswahl geleert.');writeSelection();title.focus();return;}
  if(event.target.closest('[data-comparison-open]')){opened=!opened;render();if(opened)view.querySelector('h3').focus();else openButton.focus();}
 });
 render();writeSelection();
 return {buttonHTML,refreshButtons,syncNavigation};
}
