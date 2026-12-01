/** Presentation of stored evidence only. No network/live verification or data repair. */
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function storedDate(value){
 if(typeof value!=='string')return 'nicht hinterlegt';
 const iso=value.match(/^(\d{4})-(\d{2})-(\d{2})$/),local=value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
 if(!iso&&!local)return escapeHTML(value||'nicht hinterlegt');
 const [year,month,day]=iso?iso.slice(1):[local[3],local[2],local[1]];
 return `<time datetime="${year}-${month}-${day}">${day}.${month}.${year}</time>`;
}
export function unresolvedIssues(site,data){
 return (data?.comparison_issues||[]).filter(issue=>issue.site===site.Startplatz&&issue.status==='unresolved');
}
export function sourceStatusHTML(site,data){
 const issues=unresolvedIssues(site,data);
 return issues.length?`<span class="small-tag source-alert">Klärung offen: ${issues.map(issue=>escapeHTML(issue.field)).join(', ')}</span>`:'';
}
function knownGaps(site,data){
 const gaps=[];
 // Known audit defects are documented in DATA_SOURCES.md; never use their
 // unrelated "resolution" strings to reinterpret canonical site facts.
 const auditSite=site.id===10?'Schwengimatt':site.Startplatz;
 const issue=(data?.comparison_issues||[]).find(item=>item.site===auditSite&&item.field===(site.id===10?'Ausweisung der Varianten':'Startwiese und Abflug'));
 if(site.id===10&&issue)gaps.push({field:issue.field,sources:issue.sources,note:'Der gespeicherte Klärungstext betrifft die Autozufahrt der Oberen Wengi und klärt diese Variantenfrage nicht. Die beiden gespeicherten Startpositionen bleiben getrennt erhalten.'});
 if(site.id===7&&issue)gaps.push({field:issue.field,sources:issue.sources,note:'Der gespeicherte Klärungstext wiederholt die Windsektor-Entscheidung. Die Klärung zu Startwiese und Abflug ist damit nicht belegt.'});
 if(site.shv_information_integrated===true&&typeof site.aggregation_quellen==='string'&&!site.aggregation_quellen.includes('SHV'))gaps.push({field:'SHV-Quellenzuordnung',note:'Der Datensatz markiert SHV-Informationen als integriert, nennt SHV aber nicht in den Aggregationsquellen. Die Zuordnung ist ungeklärt.'});
 if(site.id===25||site.id===26)gaps.push({field:'Höhe',note:site.height_source||site.altitude_source});
 if(site.id===28)gaps.push({field:'Höhe',note:site.height_source||site.altitude_source});
 return gaps;
}
function sourceLinks(site){
 const used=new Set();
 return [['club_reference','Hinterlegte Orts-/Clubquelle'],['Quellenlink','Hinterlegter Quellenlink'],['paraglidingmap_reference','ParaglidingMap · regionaler Quellenkontext']].flatMap(([key,label])=>{
  const url=site[key];
  if(typeof url!=='string'||used.has(url))return [];
  try{if(new URL(url).protocol!=='https:')return [];}catch{return [];}
  used.add(url);
  return [`<a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`];
 }).join('');
}
export function sourceContextHTML(site,data){
 const issues=unresolvedIssues(site,data),gaps=knownGaps(site,data);
 const warnings=issues.map(issue=>`<li><strong>${escapeHTML(issue.field)} · Klärung offen</strong><p>${escapeHTML(issue.sources)}</p><p>Gespeicherter Klärungshinweis (weiterhin offen): ${escapeHTML(issue.resolution)}</p></li>`)
  .concat(gaps.map(gap=>`<li><strong>${escapeHTML(gap.field)} · Nachweislücke</strong>${gap.sources?`<p>${escapeHTML(gap.sources)}</p>`:''}<p>${escapeHTML(gap.note)}</p></li>`)).join('');
 return `<section class="source-context" aria-label="Datenstand und Quellen">
 <h3>Datenstand und Quellen</h3>
 <p class="source-dates">Datensatz aktualisiert: <strong>${storedDate(data?.last_updated)}</strong><br>Hinterlegtes Prüfdatum dieses Eintrags: <strong>${storedDate(site['Prüfdatum'])}</strong></p>
 <p>Gespeicherte Angaben, keine aktuelle Betriebs- oder Wetterprüfung. Wetter, Luftraum, Zugang, Start- und Landeregeln vor jedem Flug aktuell prüfen.</p>
 ${warnings?`<div class="source-warnings"><h4>Offene Fragen und Nachweislücken</h4><ul>${warnings}</ul></div>`:''}
 <div class="source-links">${sourceLinks(site)}</div>
 <details class="source-provenance"><summary>Quellenherkunft und Prüfgrenzen</summary>
 <p>Redaktioneller Abgleich des Eintrags: ${storedDate(site.last_reconciliation)}. Redaktionelle Zusammenführung: ${storedDate(site.aggregation_datum)}.</p>
 ${data?.last_checked?`<p>Prüfvermerk des Datensatzes: ${escapeHTML(data.last_checked)}.</p>`:''}
 ${data?.version?`<p>Datensatzversion: ${escapeHTML(data.version)}.</p>`:''}
 ${site['Quellenlage / Freigabe']?`<p>Hinterlegte Quellenlage: ${escapeHTML(site['Quellenlage / Freigabe'])}</p>`:''}
 ${site.shv_data_conflict_note?`<p>Gespeicherter SHV-/Quellenhinweis: ${escapeHTML(site.shv_data_conflict_note)}</p>`:''}
 ${site.aggregation_quellen?`<p>Zusammengeführte Quellen: ${escapeHTML(site.aggregation_quellen)}.</p>`:''}
 <p>Die historischen Burnair-/SHV-Screenshots werden hier nicht angezeigt. Eine vollständige Zuordnung jedes Felds zu einem Originalbeleg und archivierte Clubseiten fehlen. Regionale ParaglidingMap-Links bestätigen keine einzelne GPS-Position. Verlinkte Seiten werden beim Anzeigen nicht auf Aktualität geprüft.</p>
 </details></section>`;
}
