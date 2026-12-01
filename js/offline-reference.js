/** Downloadable reference descriptions. No storage, network, maps or personal notes. */
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stored=value=>value===undefined||value===null||value===''?'Nicht hinterlegt':value;
const field=(name,value)=>`<dt>${escapeHTML(name)}</dt><dd>${escapeHTML(stored(value))}</dd>`;
const sections=['Start und Gelände','Geeignete Bedingungen','Gefahren','Regeln und Einschränkungen','Landen','Anreise und Solo-Rückholung','Thermik / XC / Besonderheiten'];
const accessFields=['Offizieller LP / Landung','ÖV zum Startgebiet','Weg ab Bahn/Auto','Solo-Anfahrt und Rückholung'];
function safeSource(value){
 if(typeof value!=='string'||!/^https:\/\//i.test(value)||/[\u0000-\u0020\u007f]/.test(value))return null;
 try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;}catch{return null;}
}
function coordinates(pair){return Array.isArray(pair)&&pair.length===2&&pair.every(Number.isFinite)&&Math.abs(pair[0])<=90&&Math.abs(pair[1])<=180?`${pair[0]}, ${pair[1]}`:'Nicht hinterlegt';}
function selectSites(data,siteIds){
 if(!Array.isArray(data?.sites)||!Array.isArray(siteIds)||!siteIds.length)throw new Error('Mindestens einen Startplatz auswählen.');
 const ids=[...new Set(siteIds)];
 if(ids.some(id=>!Number.isInteger(id)))throw new Error('Ungültige Startplatz-ID.');
 return ids.map(id=>{const site=data.sites.find(s=>s.id===id);if(!site)throw new Error(`Startplatz-ID ${id} ist nicht im Datensatz.`);return site;});
}
function renderSite(site){
 const variants=Array.isArray(site.launch_variants)?site.launch_variants:[];
 const sources=[['Club-/Ortsbriefing',site.Quellenlink],['Clubreferenz',site.club_reference],['ParaglidingMap',site.paraglidingmap_reference]];
 const seen=new Set();
 const links=sources.flatMap(([label,value])=>{const href=safeSource(value);if(!href||seen.has(href))return [];seen.add(href);return [`<li><a href="${escapeHTML(href)}" rel="noopener noreferrer">${escapeHTML(label)}: ${escapeHTML(href)}</a></li>`];}).join('');
 return `<article id="site-${site.id}"><h2>${escapeHTML(site.Startplatz)}</h2><dl>${field('Startplatz-ID',site.id)}${field('GPS (WGS84, Breite, Länge)',coordinates(site.gps))}${field('Höhe (m ü. M.)',site['Höhe m'])}${field('Startwind kommt aus',site.Startwind)}${field('Schwierigkeit',site.schwierigkeit_kanonisch)}${field('Zugang',site.loc_class)}</dl>
 ${variants.length?`<h3>Getrennte Startpositionen</h3><ul>${variants.map((v,i)=>`<li>${escapeHTML(v.name||site.Startplatz)} (Positions-ID ${site.id}-${i}): ${escapeHTML(coordinates([v.latitude,v.longitude]))}; Höhe ${escapeHTML(stored(v.altitude_m))} m</li>`).join('')}</ul>`:''}
 ${sections.map(name=>`<section><h3>${escapeHTML(name)}</h3><p>${escapeHTML(stored(site.aggregation_abschnitte?.[name]))}</p></section>`).join('')}
 <h3>Gespeicherte Angaben zu Zugang, Landung und Rückholung</h3><p>Historische Angaben aus dem Datensatz, einschliesslich dort genannter Zeiten. Betrieb und Regeln können sich ändern.</p><dl>${accessFields.map(name=>field(name,site[name])).join('')}</dl>
 <h3>Quellen und Datenstand</h3><dl>${field('Gespeichertes Prüfdatum',site['Prüfdatum'])}${field('Redaktionelle Aggregation',site.aggregation_datum)}${field('Letzter Datenabgleich',site.last_reconciliation)}${field('Quellenlage / Freigabe',site['Quellenlage / Freigabe'])}${field('Quellen der Beschreibung',site.aggregation_quellen)}${field('Status der Beschreibung',site.aggregation_status)}${field('Koordinatenquelle',site.gps_source)}${field('Koordinatengenauigkeit laut Datensatz',site.coordinate_confidence)}</dl>
 <p>Diese gespeicherten Datenangaben sind keine erneute Quellenprüfung beim Export.</p>${links?`<ul>${links}</ul><p>Quellenlinks benötigen eine Internetverbindung; die Zielseiten sind nicht mitgespeichert.</p>`:'<p>Kein sicherer HTTPS-Quellenlink hinterlegt.</p>'}</article>`;
}
/** siteIds accepts one or several canonical integer IDs, e.g. a future favourites selection. */
export function buildOfflineReference(data,siteIds,{snapshotDate=new Date()}={}){
 const sites=selectSites(data,siteIds),date=new Date(snapshotDate);
 if(!Number.isFinite(date.getTime()))throw new Error('Ungültiger Snapshot-Zeitpunkt.');
 const snapshot=date.toISOString();
 const issues=Array.isArray(data.comparison_issues)?data.comparison_issues:[];
 return `<!doctype html>
<html lang="de-CH"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="referrer" content="no-referrer"><title>Offline-Merkblatt · Jura Startplatzkompass</title><style>
:root{color-scheme:light}*{box-sizing:border-box}body{font:17px/1.6 system-ui,sans-serif;color:#172f2b;background:#f5f7f4;max-width:900px;margin:auto;padding:24px}h1,h2,h3{line-height:1.25}h2{margin-top:0}h3{margin-bottom:.5rem;font-size:1.1rem}article,aside{background:white;border:1px solid #a3b7b0;border-radius:10px;padding:24px;margin:24px 0}aside{border:2px solid #98641b}p,dd{white-space:pre-wrap;overflow-wrap:anywhere}dt{font-weight:700}dd{margin:0 0 12px}a{color:#125b53;overflow-wrap:anywhere}a:focus-visible,summary:focus-visible{outline:3px solid #98641b;outline-offset:4px}summary{cursor:pointer;font-weight:700}li{margin:10px 0}@media(max-width:500px){body{padding:12px}article,aside{padding:16px}}@media print{body{max-width:none;background:white;padding:0}article{break-before:page;border:0;padding:0}aside{border:2px solid black}a{color:inherit}}
</style></head><body><header><h1>Jura Startplatzkompass · Offline-Merkblatt</h1><p>${sites.length} gespeicherte Startplatz-Einträge. Statische Referenzbeschreibungen zum Lesen im Browser.</p><dl>${field('Snapshot erstellt (UTC)',snapshot)}${field('Datensatzversion',data.version)}${field('Datensatz zuletzt aktualisiert',data.last_updated)}${field('Gespeicherte Prüfung des Datensatzes',data.last_checked)}</dl></header>
<aside aria-label="Grenzen des Merkblatts"><strong>Planungshilfe, keine Startfreigabe.</strong><p>Der Snapshot-Zeitpunkt ist das Exportdatum, keine Aktualitätsbestätigung der Quellen. Dieses Merkblatt enthält keine Live-Wetterdaten, aktuellen Luftraumfreigaben, Karten oder offline gespeicherten Kartenkacheln. Aktuelles Wetter, Luftraum, Start- und Landeregeln sowie Betrieb und Rückkehr vor jedem Flug prüfen.</p><p>Persönliche Notizen und Favoritenmarkierungen werden nicht exportiert. Nur diese gespeicherte HTML-Datei ist ohne Netzwerk lesbar; die Website und externe Links benötigen weiterhin eine Verbindung.</p></aside>
<nav aria-label="Gespeicherte Startplätze"><ul>${sites.map(s=>`<li><a href="#site-${s.id}">${escapeHTML(s.Startplatz)}</a></li>`).join('')}</ul></nav>
${sites.map(renderSite).join('')}
${issues.length?`<details><summary>Datensatzweite Quellenkonflikte und Prüfpunkte (${issues.length})</summary><p>Unveränderte gespeicherte Zuordnung und Entscheidungstexte des gesamten Datensatzes; auch Einträge zu anderen Startplätzen. Ein Status oder Entscheidungstext bestätigt keine aktuelle Freigabe. Widersprüche bleiben sichtbar.</p>${issues.map(issue=>`<section><h3>${escapeHTML(stored(issue.site))}</h3><dl>${['field','severity','sources','resolution','status'].map((key,i)=>field(['Feld','Gewichtung','Quellenangaben','Gespeicherter Entscheidungstext','Status'][i],issue[key])).join('')}</dl></section>`).join('')}</details>`:''}
<footer><p>Die HTML-Datei kann lokal mit <code>file://</code> geöffnet werden. Quelleninhalte und Karten werden nicht nachgeladen. Vor der Reise die tatsächlich gespeicherte Datei einmal ohne Verbindung öffnen und auf Vollständigkeit prüfen.</p></footer></body></html>`;
}
export function offlineReferenceActionHTML(siteId,siteName=''){
 if(!Number.isInteger(siteId))return '';
 return `<div class="offline-reference"><button type="button" class="mini-action" data-offline-site="${siteId}" aria-label="Offline-Merkblatt speichern${siteName?`: ${escapeHTML(siteName)}`:''}" aria-describedby="offline-help-${siteId}">Offline-Merkblatt speichern</button><p id="offline-help-${siteId}" class="detail-disclaimer">HTML-Datei mit Beschreibungen, Koordinaten und Quellenstand. Ohne Karten und persönliche Notizen.</p><p data-offline-status role="status" aria-live="polite" aria-atomic="true"></p><a data-offline-fallback hidden target="_blank" rel="noopener noreferrer">Merkblatt öffnen und über den Browser speichern ↗</a></div>`;
}
/** Returns an honest initiation result; browsers do not report whether the user kept the file. */
export function downloadOfflineReference(data,siteIds,options={}){
 const doc=options.document??globalThis.document,urlAPI=options.URL??globalThis.URL,BlobType=options.Blob??globalThis.Blob;
 const schedule=options.setTimeout??globalThis.setTimeout;
 const date=options.snapshotDate??new Date(),html=buildOfflineReference(data,siteIds,{snapshotDate:date});
 if(!doc?.createElement||!urlAPI?.createObjectURL||!urlAPI?.revokeObjectURL||!BlobType)throw new Error('Der Browser kann keine lokale HTML-Datei bereitstellen. Einen anderen Browser verwenden.');
 const filename=`jura-merkblatt-${[...new Set(siteIds)].join('-')}-${new Date(date).toISOString().slice(0,10)}.html`;
 const url=urlAPI.createObjectURL(new BlobType([html],{type:'text/html;charset=utf-8'}));
 const dispose=()=>urlAPI.revokeObjectURL(url);
 const anchor=doc.createElement('a');
 if(!('download' in anchor)){schedule(dispose,300000);return {status:'open-reference',url,filename};}
 try{anchor.href=url;anchor.download=filename;anchor.hidden=true;doc.body.appendChild(anchor);anchor.click();}
 catch(error){dispose();throw error;}
 finally{anchor.remove();}
 schedule(dispose,60000);
 return {status:'download-started',filename};
}
/** Delegation survives list filtering and detail/variant re-rendering. */
export function bindOfflineReferences(root,getData){
 root.addEventListener('click',event=>{
  const button=event.target?.closest?.('[data-offline-site]');
  if(!button)return;
  const container=button.closest('.offline-reference'),status=container.querySelector('[data-offline-status]'),fallback=container.querySelector('[data-offline-fallback]');
  fallback.hidden=true;fallback.removeAttribute('href');
  try{
   const result=downloadOfflineReference(getData(),[Number(button.dataset.offlineSite)]);
   if(result.status==='open-reference'){
    fallback.href=result.url;fallback.hidden=false;
    status.textContent='Direkter Download wird nicht unterstützt. Merkblatt über den folgenden Link öffnen und im Browser als HTML speichern. Der Link ist fünf Minuten gültig.';
   }else status.textContent=`Download angefordert: ${result.filename}. Im Download-Ordner prüfen und die gespeicherte Datei einmal ohne Verbindung öffnen. Die Website wird dadurch nicht offline verfügbar.`;
  }catch(error){status.textContent=`Merkblatt konnte nicht bereitgestellt werden. ${error.message}`;}
 });
}
