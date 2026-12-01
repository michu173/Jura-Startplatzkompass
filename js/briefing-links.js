// External destinations only: no weather, NOTAM or permission data is loaded here.
// Verification evidence and limitations: ../docs/briefing-links-verification.md.
export const BRIEFING_VERIFIED_ON='2026-12-01';
export const BRIEFING_LINKS=Object.freeze([
 Object.freeze({id:'weather-overview',label:'MeteoSchweiz · Wetterübersicht',url:'https://www.meteoschweiz.admin.ch/',note:'Allgemeiner Einstieg für die Schweiz.'}),
 Object.freeze({id:'aviation-weather',label:'skybriefing · Flugwetter',url:'https://www.skybriefing.com/de/services/weather-briefing',note:'Angebotsübersicht mit MeteoSchweiz-Daten; Registrierung für das Briefing.'}),
 Object.freeze({id:'dabs',label:'skyguide · DABS',url:'https://www.skybriefing.com/de/dabs',note:'Schweizer Übersicht; Datum und Version beim Anbieter prüfen.'}),
 Object.freeze({id:'notam',label:'skyguide · NOTAM-Briefing',url:'https://www.skybriefing.com/de/services/notam-briefing',note:'Angebotsübersicht; Zugang und Gebiet beim Anbieter wählen.'})
]);

const escapeHTML=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function linkHTML(url,label,note,kind){
 return `<li data-briefing-link="${kind}"><a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(label)} <span aria-hidden="true">↗</span><span class="briefing-new-tab"> (neuer Tab)</span></a><small>${escapeHTML(note)}</small></li>`;
}
export function briefingLinksHTML(){
 return `<section class="briefing-links" aria-label="Briefing vor dem Flug">
 <h3>Briefing vor dem Flug</h3>
 <p>Wetter, Luftraum und lokale Regeln vor jedem Flug bei den Anbietern prüfen.</p>
 <p class="briefing-scope"><strong>Allgemeine Wetter- und Luftraumlinks</strong> · ohne vorausgewählten Startplatz</p>
 <ul class="briefing-official">${BRIEFING_LINKS.map(link=>linkHTML(link.url,link.label,link.note,link.id)).join('')}</ul>
 <p class="briefing-limit">Hier werden keine Live-Wetterdaten oder Luftraumfreigaben angezeigt. DABS und NOTAM beim Anbieter gemeinsam prüfen.</p>
 <p class="briefing-verification">Offizielle Linkziele geprüft: <time datetime="${BRIEFING_VERIFIED_ON}">01.12.2026</time>. Das ist kein Prüfdatum der Startplatzangaben oder der Ortsquelle.</p>
 </section>`;
}
