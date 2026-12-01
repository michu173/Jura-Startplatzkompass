import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {detailHTML,esc,sitePoints} from '../js/common.js';
import {returnPlanningFacts} from '../js/return-planning.js';
import {boot} from './browser-harness.js';

const bytes=fs.readFileSync(new URL('../daten/startplaetze.json',import.meta.url));
const data=JSON.parse(bytes);
const occurrences=(html,text)=>html.split(text).length-1;

test('planning preserves canonical bytes and every original section once in both detail views',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'68e4e782fecb4b1e48c44b8fc8abcd95ab4868bf85275caaf1ed3de80c609c2a');
 for(const site of data.sites)for(const compact of [true,false]){
  const html=detailHTML(site,null,compact);
  assert.equal(occurrences(html,'class="return-planning"'),1,site.Startplatz);
  for(const [heading,text] of Object.entries(site.aggregation_abschnitte)){
   assert.equal(occurrences(html,`<h3>${esc(heading)}</h3>`),1,`${site.Startplatz}: ${heading}`);
   assert.equal(occurrences(html,`<p>${esc(text)}</p>`),1,`${site.Startplatz}: original description`);
  }
  for(const field of ['Solo-Anfahrt und Rückholung','ÖV zum Startgebiet','Weg ab Bahn/Auto'])assert(html.includes(esc(site[field])));
 }
});

test('uncertain landings and independent return limitations stay verbatim without adjacent-site inference',()=>{
 for(const id of [9,12,18,19,27,28,29]){
  const site=data.sites.find(s=>s.id===id),facts=returnPlanningFacts(site),html=detailHTML(site);
  assert.equal(facts.landing,site.aggregation_abschnitte.Landen);
  assert.equal(facts.returnToCar,site['Solo-Anfahrt und Rückholung']);
  assert(html.includes('Ein Club- oder Schulshuttle wird nicht vorausgesetzt.'));
  assert(html.includes('aktuelle Fahrpläne sind nicht hinterlegt'));
 }
 const north=returnPlanningFacts(data.sites.find(s=>s.id===29));
 assert(north.landing.includes('nicht automatisch zulässig oder erreichbar'));
 assert(north.access.includes('30 Minuten des Südstarts dürfen nicht übernommen werden'));
});

test('navigation is explicitly for the selected launch, never invented car or landing coordinates',()=>{
 const site=data.sites.find(s=>s.id===10);
 for(const point of sitePoints(site)){
  const html=detailHTML(site,point);
  assert(html.includes(`Startposition: ${esc(point.name)}`));
  assert(html.includes(`Start-GPS: ${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}`));
  assert(html.includes(`https://www.google.com/maps?q=${encodeURIComponent([point.lat,point.lon].join(','))}`));
  assert(html.includes('Startposition in Google Maps ↗'));
  assert(html.includes('keinen Parkplatz, Landeplatz oder ÖV-Halt'));
  assert.equal(occurrences(html,'google.com/maps'),1);
  assert.equal(occurrences(html,esc(site.Quellenlink)),1);
 }
 const unknown=detailHTML({Startplatz:'Unbekannt',gps:[null,null]});
 assert(!unknown.includes('google.com/maps'));
 assert(unknown.includes('Start-GPS: Nicht hinterlegt'));
 assert(unknown.includes('Landeplatz und Landeberechtigung sind nicht hinterlegt'));
 assert(unknown.includes('Ein Rückweg zum Auto ist nicht hinterlegt'));
});

test('stored descriptions and source links cannot insert active markup',()=>{
 const hostile='<img src=x onerror=alert(1)>';
 const html=detailHTML({Startplatz:hostile,gps:[47,7],Quellenlink:'javascript:alert(1)',aggregation_abschnitte:{Landen:hostile,'Anreise und Solo-Rückholung':hostile},'Solo-Anfahrt und Rückholung':hostile,'ÖV zum Startgebiet':hostile,'Weg ab Bahn/Auto':hostile});
 assert(!html.includes('<img'));
 assert(!html.includes('javascript:'));
 assert(html.includes(esc(hostile)));
});

test('map details update the planning launch when switching Schwengimatt variants',async()=>{
 const app=await boot();app.completeStyle();
 app.element('search').value='Schwengimatt';app.element('search').dispatch('input');
 app.element('site-list').children[0].dispatch('click');
 assert(app.element('detail-content').innerHTML.includes('Startposition: Schwengimatt oben'));
 app.element('detail-content').children.find(e=>e.dataset.pointId==='10-1').dispatch('click');
 const html=app.element('detail-content').innerHTML;
 assert(html.includes('Startposition: Schwengimatt unten'));
 assert(html.includes('47.29128, 7.67795'));
 assert.equal(occurrences(html,'class="return-planning"'),1);
});
