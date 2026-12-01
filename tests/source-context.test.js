import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {sourceContextHTML,sourceStatusHTML,unresolvedIssues} from '../js/source-context.js';
import {detailHTML,sitePoints} from '../js/common.js';
import {boot} from './browser-harness.js';

const bytes=fs.readFileSync(new URL('../daten/startplaetze.json',import.meta.url));
const data=JSON.parse(bytes),site=id=>data.sites.find(row=>row.id===id);

test('freshness uses stored dataset and site dates, never a synthetic current review',()=>{
 const html=sourceContextHTML(site(1),data);
 assert.match(html,/Datensatz aktualisiert: <strong><time datetime="2026-10-13">13\.10\.2026/);
 assert.match(html,/Hinterlegtes Prüfdatum dieses Eintrags: <strong><time datetime="2026-10-12">12\.10\.2026/);
 assert(html.includes(data.last_checked));
 assert(html.includes('keine aktuelle Betriebs- oder Wetterprüfung'));
 const missing=sourceContextHTML({Startplatz:'Ohne Datumsbeleg'},{});
 assert(!missing.includes('<time'));
 assert(missing.includes('nicht hinterlegt'));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'68e4e782fecb4b1e48c44b8fc8abcd95ab4868bf85275caaf1ed3de80c609c2a');
});

test('only exact relevant unresolved issues are surfaced as open',()=>{
 for(const [id,field] of [[22,'Windsektor'],[29,'Status']]){
  const issues=unresolvedIssues(site(id),data),html=sourceContextHTML(site(id),data);
  assert.equal(issues.length,1);
  assert.equal(issues[0].field,field);
  assert(html.includes(issues[0].sources));
  assert(html.includes(issues[0].resolution));
  assert(sourceStatusHTML(site(id),data).includes('Klärung offen: '+field));
 }
 assert.deepEqual(unresolvedIssues(site(3),data),[],'Nord status must not leak to the Balm site');
 assert.equal(sourceStatusHTML(site(3),data),'');
 assert(!sourceContextHTML(site(3),data).includes('öffentliche Freigabe/LP-Regeln offen'));
 assert(!sourceContextHTML(site(16),data).includes('Klärung offen'));
});

test('copied audit resolutions and known source gaps stay visibly unverified',()=>{
 const variants=sourceContextHTML(site(10),data);
 assert(variants.includes('Autozufahrt der Oberen Wengi'));
 assert(variants.includes('Ausweisung der Varianten'));
 assert(!variants.includes('User chose current DC Falk exceptional'),'unrelated resolution must not masquerade as a site decision');
 const chasseral=sourceContextHTML(site(7),data);
 assert(chasseral.includes('Startwiese und Abflug'));
 assert(chasseral.includes('wiederholt die Windsektor-Entscheidung'));
 assert(sourceContextHTML(site(22),data).includes('SHV-Quellenzuordnung'));
 for(const id of [25,26])assert(sourceContextHTML(site(id),data).includes('nicht individuell vermessene Burnair-Starthöhe'));
 assert(sourceContextHTML(site(28),data).includes('Nutzerangabe 12.10.2026 (1195 m ü. M.)'));
 assert(variants.includes(site(10).shv_data_conflict_note));
});

test('source URLs are deduplicated, safely escaped and labelled with their scope',()=>{
 const html=sourceContextHTML(site(1),data);
 assert.equal(html.split('href="'+site(1).club_reference+'"').length-1,1);
 assert(html.includes('ParaglidingMap · regionaler Quellenkontext'));
 assert(html.includes('bestätigen keine einzelne GPS-Position'));
 assert(html.includes('vollständige Zuordnung jedes Felds'));
 const hostile=sourceContextHTML({Startplatz:'Test',club_reference:'javascript:alert(1)',Quellenlink:'https://example.test/?q=" onmouseover="bad',paraglidingmap_reference:'http://example.test/',shv_data_conflict_note:'<img src=x onerror=bad>',Prüfdatum:'<script>bad</script>'},{last_checked:'<img>',comparison_issues:[]});
 assert(!hostile.includes('javascript:'));
 assert(!hostile.includes('href="http:'));
 assert(!hostile.includes('<script>'));
 assert(!hostile.includes('<img'));
 assert(!hostile.includes('" onmouseover='));
 assert(hostile.includes('rel="noopener noreferrer"'));
});

test('list and map detail rendering keep all canonical sections and launch variants',()=>{
 for(const compact of [false,true]){
  const html=detailHTML(site(22),null,compact,data);
  assert(html.includes('source-context'));
  assert(html.includes('Klärung offen'));
  assert.equal((html.match(/class="detail-section /g)||[]).length,7);
  assert(html.indexOf('source-context')<html.indexOf('detail-section'));
 }
 const html=detailHTML(site(10),sitePoints(site(10))[1],false,data);
 assert(html.includes('data-point-id="10-1" aria-pressed="true"'));
 assert(html.includes('13.10.2026'));
});

test('actual map selection passes dataset context to the shared detail renderer',async()=>{
 const app=await boot();
 const nord=app.element('site-list').querySelectorAll('[data-id]').find(button=>button.dataset.id==='29');
 nord.dispatch('click');
 const html=app.element('detail-content').innerHTML;
 assert(html.includes('13.10.2026'));
 assert(html.includes('öffentliche Freigabe/LP-Regeln offen'));
 assert(html.includes('Klärung offen'));
});
