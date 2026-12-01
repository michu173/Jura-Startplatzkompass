/** Stored descriptions only: the dataset supplies launch coordinates, not a return route. */
export const PLANNING_SECTIONS=['Landen','Anreise und Solo-Rückholung'];

export function returnPlanningFacts(site){
 const sections=site.aggregation_abschnitte||{};
 return {
  landing:sections.Landen||site['Offizieller LP / Landung']||'Landeplatz und Landeberechtigung sind nicht hinterlegt. Vor dem Flug lokal klären.',
  access:sections['Anreise und Solo-Rückholung']||'Anreise und Rückholung sind nicht hinterlegt. Verbindung zum abgestellten Auto vor dem Flug klären.',
  returnToCar:site['Solo-Anfahrt und Rückholung']||'Ein Rückweg zum Auto ist nicht hinterlegt.',
  transport:site['ÖV zum Startgebiet']||'ÖV zum Startgebiet ist nicht hinterlegt.',
  footpath:site['Weg ab Bahn/Auto']||'Der Fussweg zum Start ist nicht hinterlegt.'
 };
}

// Escaping comes from the caller so this component does not depend on common.js.
export function returnPlanningHTML(site,{launchName,coordinates,maps,sourceURL},esc){
 const facts=returnPlanningFacts(site);
 const source=typeof sourceURL==='string'&&/^https:\/\//.test(sourceURL)?`<a href="${esc(sourceURL)}" target="_blank" rel="noopener noreferrer">Club-/Ortsbriefing ↗</a>`:'';
 return `<section class="return-planning" aria-label="Rückkehr zum Auto planen">
 <div class="return-planning-head"><span class="section-icon" aria-hidden="true">↔</span><h3>Rückkehr zum Auto planen</h3></div>
 <p class="return-planning-intro">Landung → eigener Rückweg → abgestelltes Auto. Ein Club- oder Schulshuttle wird nicht vorausgesetzt.</p>
 <p class="return-planning-location"><strong>Startposition: ${esc(launchName)}</strong><br>Start-GPS: ${esc(coordinates)}. Diese Position bezeichnet den Start, keinen Parkplatz, Landeplatz oder ÖV-Halt.</p>
 <section class="detail-section return-planning-fact"><div class="detail-heading"><span class="section-icon" aria-hidden="true">↘</span><h3>Landen</h3></div><p>${esc(facts.landing)}</p></section>
 <section class="detail-section return-planning-fact"><div class="detail-heading"><span class="section-icon" aria-hidden="true">↔</span><h3>Anreise und Solo-Rückholung</h3></div><p>${esc(facts.access)}</p></section>
 <div class="return-planning-return"><h4>Rückweg zum Auto · gespeicherte Einzelangabe</h4><p>${esc(facts.returnToCar)}</p></div>
 <details class="return-planning-context"><summary>Einzelangaben zu ÖV und Fussweg</summary><dl><dt>ÖV zum Startgebiet</dt><dd>${esc(facts.transport)}</dd><dt>Weg ab Bahn/Auto</dt><dd>${esc(facts.footpath)}</dd></dl></details>
 <p class="return-planning-unknown"><strong>Noch selbst klären:</strong> tatsächlicher Abstellort, nutzbarer Landeplatz und Rückweg. Separate Koordinaten für Parkplatz, Landeplatz und ÖV-Halt sowie aktuelle Fahrpläne sind nicht hinterlegt. Gespeicherte Zeitangaben sind Beschreibungen, keine berechnete Rückroute. Angaben können voneinander abweichen; im Ortsbriefing prüfen.</p>
 <div class="detail-links">${source}${maps?`<a href="${esc(maps)}" target="_blank" rel="noopener noreferrer">Startposition in Google Maps ↗</a>`:''}</div>
 </section>`;
}
