import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {comparisonIds,comparisonRows,comparisonHTML,COMPARISON_LIMIT} from '../js/comparison.js';

const bytes=fs.readFileSync(new URL('../daten/startplaetze.json',import.meta.url));
const data=JSON.parse(bytes);

test('comparison validates complete canonical IDs, deduplicates and caps selection at three',()=>{
 assert.equal(COMPARISON_LIMIT,3);
 assert.deepEqual(comparisonIds('?compare=10,1,10,29,4',data.sites),[10,1,29]);
 assert.deepEqual(comparisonIds('?compare=1oops,01,-1,0,999,NaN,2.0,2,3',data.sites),[2,3]);
 assert.deepEqual(comparisonIds('?compare=%3Cscript%3E',data.sites),[]);
 assert.deepEqual(comparisonIds('',data.sites),[]);
});

test('comparison separates canonical difficulty, personal priority and stored wind for every site',()=>{
 for(const site of data.sites){
  const rows=new Map(comparisonRows(site,data.comparison_issues));
  assert.equal(rows.size,11);
  assert.equal(rows.get('Kanonische Schwierigkeit'),`<p>${site.schwierigkeit_kanonisch}</p>`);
  assert(rows.get('Persönliche Priorität A–D').includes(`Priorität:</strong> ${site.category}`));
  assert(rows.get('Startwind (gespeichert)').includes(site.Startwind));
  for(const label of ['Gefahren','Regeln und Einschränkungen','Landung','Rückkehr und Solo-Rückholung'])assert(rows.get(label).length>30,label);
 }
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'68e4e782fecb4b1e48c44b8fc8abcd95ab4868bf85275caaf1ed3de80c609c2a');
});

test('comparison preserves variants, canonical coordinates and unresolved stored evidence',()=>{
 const variants=new Map(comparisonRows(data.sites.find(site=>site.id===10)));
 assert(variants.get('Startpositionen / Varianten').includes('47.28883, 7.67441'));
 assert(variants.get('Startpositionen / Varianten').includes('47.29128, 7.67795'));
 assert(variants.get('Startpositionen / Varianten').includes('1097 m'));
 assert(variants.get('Startpositionen / Varianten').includes('1044 m'));
 for(const issue of data.comparison_issues.filter(issue=>issue.status==='unresolved')){
  const rows=new Map(comparisonRows(data.sites.find(site=>site.Startplatz===issue.site),data.comparison_issues));
  assert(rows.get('Quellenlage / offene Angaben').includes('Ungeklärt: '+issue.field));
 }
});

test('comparison never fills missing facts with difficulty, category, wind or coordinate guesses',()=>{
 const rows=new Map(comparisonRows({id:1,Startplatz:'Unbekannt',difficulty_burnair:'Leicht',gps:[null,null]}));
 for(const [label,html] of rows)assert(html.includes('Nicht hinterlegt / unklar'),label);
 assert(!rows.get('Kanonische Schwierigkeit').includes('Leicht'));
 assert(!rows.get('Persönliche Priorität A–D').includes('Priorität:</strong> D'));
 assert(!rows.get('Startpositionen / Varianten').includes('google.com'));
});

test('comparison escapes untrusted stored text and retains matrix structure for two and three sites',()=>{
 const hostile='<img src=x onerror=alert(1)>',site={id:1,Startplatz:hostile,Startwind:hostile,category:'A',gps:[47,7],aggregation_abschnitte:{Gefahren:hostile},'Quellenlage / Freigabe':hostile};
 for(const sites of [[site,site],[site,site,site]]){
  const html=comparisonHTML(sites,[{site:hostile,status:'unresolved',field:hostile,sources:hostile,resolution:hostile}]);
  assert(!html.includes('<img'));
  assert(html.includes('&lt;img'));
  assert.equal((html.match(/class="comparison-field"/g)||[]).length,11);
  assert.equal((html.match(/class="comparison-value"/g)||[]).length,11*sites.length);
 }
});
