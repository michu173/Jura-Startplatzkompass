import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {buildOfflineReference,downloadOfflineReference,offlineReferenceActionHTML,bindOfflineReferences} from '../js/offline-reference.js';

const bytes=fs.readFileSync(new URL('../daten/startplaetze.json',import.meta.url));
const data=JSON.parse(bytes),options={snapshotDate:'2026-12-01T08:00:00.000Z'};
const decode=value=>value.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");

test('reference preserves canonical data, selected IDs, all descriptions and both variants',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'68e4e782fecb4b1e48c44b8fc8abcd95ab4868bf85275caaf1ed3de80c609c2a');
 const before=JSON.stringify(data),html=buildOfflineReference(data,[10,1,10],options),decoded=decode(html);
 assert.equal((html.match(/<article /g)||[]).length,2);
 assert(html.indexOf('id="site-10"')<html.indexOf('id="site-1"'));
 for(const id of [10,1]){
  const site=data.sites.find(s=>s.id===id);
  for(const value of Object.values(site.aggregation_abschnitte))assert(decoded.includes(value));
  for(const name of ['Offizieller LP / Landung','ÖV zum Startgebiet','Weg ab Bahn/Auto','Solo-Anfahrt und Rückholung'])assert(decoded.includes(site[name]));
 }
 for(const value of ['47.28883, 7.67441','47.29128, 7.67795','1097','1044','Positions-ID 10-0','Positions-ID 10-1'])assert(html.includes(value));
 assert.equal(JSON.stringify(data),before);
});

test('reference is script-free and self-contained with explicit stored and snapshot dates',()=>{
 const html=buildOfflineReference(data,[1],options);
 assert(html.startsWith('<!doctype html>'));
 assert(!/<(?:script|link|img|iframe|object|embed|base|form)\b/i.test(html));
 assert(!/\b(?:src|onload|onclick|onerror)=|@import|url\(/i.test(html));
 assert(html.includes("default-src 'none'"));assert(html.includes('<style>'));
 for(const value of ['2026-12-01T08:00:00.000Z','2026-10-12.aggregated-5','2026-10-13','12.10.2026','keine Aktualitätsbestätigung','keine Live-Wetterdaten','file://'])assert(html.includes(value));
 for(const issue of data.comparison_issues)assert(decode(html).includes(issue.resolution));
 assert(html.includes('unresolved'));
});

test('plain data is escaped and only safe HTTPS source URLs become links',()=>{
 const altered=structuredClone(data),site=altered.sites[0];
 const hostile='</p><script>alert("x")</script><img src=x onerror=alert(1)> & \'test\'';
 site.Startplatz=hostile;site.aggregation_abschnitte.Gefahren=hostile;
 site.Quellenlink='javascript:alert(1)';site.club_reference='https://user:secret@example.test/';site.paraglidingmap_reference='https://example.test/path?a=1&b=%22';
 altered.comparison_issues[0].resolution=hostile;
 const html=buildOfflineReference(altered,[1],options);
 assert(!html.includes('<script'));assert(!html.includes('<img'));assert(!html.includes('javascript:'));assert(!html.includes('user:secret'));
 assert(html.includes('&lt;script&gt;'));assert(html.includes('href="https://example.test/path?a=1&amp;b=%22"'));
 assert(decode(html).includes(hostile));
 for(const value of ['http://example.test','data:text/html,hi','https://example.test/\nfoo','https://example.test/\u0000foo','https://']){
  site.Quellenlink=value;site.club_reference=undefined;site.paraglidingmap_reference=undefined;
  assert(buildOfflineReference(altered,[1],options).includes('Kein sicherer HTTPS-Quellenlink hinterlegt.'));
 }
});

test('personal fields never leak and missing facts are explicit without invented coordinates or dates',()=>{
 const altered=structuredClone(data),site=altered.sites[0];
 site.notes='PRIVATE-SECRET';site.personalNotes='PRIVATE-SECRET';altered.favourites=['PRIVATE-SECRET'];
 delete site['Prüfdatum'];site.gps=[null,null];site.aggregation_abschnitte.Landen='';
 const html=buildOfflineReference(altered,[1],options);
 assert(!html.includes('PRIVATE-SECRET'));assert(!html.includes('null, null'));
 assert(html.includes('Gespeichertes Prüfdatum</dt><dd>Nicht hinterlegt'));
 assert(html.includes('<h3>Landen</h3><p>Nicht hinterlegt'));
 assert.equal((html.match(/2026-12-01T08:00:00.000Z/g)||[]).length,1);
});

test('empty, unknown and malformed selections or timestamps fail explicitly',()=>{
 for(const ids of [[],[999],['1'],[NaN],[1,'2'],null])assert.throws(()=>buildOfflineReference(data,ids,options));
 assert.throws(()=>buildOfflineReference(data,[1],{snapshotDate:'invalid'}),/Snapshot/);
 assert.equal(offlineReferenceActionHTML('bad'),'');
 const action=offlineReferenceActionHTML(10,'"<name>');
 assert(action.includes('data-offline-site="10"'));assert(action.includes('role="status"'));assert(action.includes('aria-describedby="offline-help-10"'));
 assert(!action.includes('<name>'));assert(action.includes('data-offline-fallback hidden'));
});

function downloadDouble({supported=true,clickError=false}={}){
 const events=[],timers=[],anchor={hidden:false,remove(){events.push('removed');},click(){events.push('clicked');if(clickError)throw new Error('Download blockiert');}};
 if(supported)anchor.download='';
 const doc={createElement:()=>anchor,body:{appendChild(){events.push('appended');}}};
 let blob;
 const URL={createObjectURL(value){blob=value;events.push('created');return 'blob:test';},revokeObjectURL(value){events.push(`revoked ${value}`);}};
 return {events,timers,anchor,get blob(){return blob;},options:{...options,document:doc,URL,Blob,setTimeout(fn,ms){timers.push({fn,ms});}}};
}

test('download uses a UTF-8 HTML Blob, honest initiation result and delayed cleanup',async()=>{
 const d=downloadDouble(),result=downloadOfflineReference(data,[10,1,10],d.options);
 assert.equal(result.status,'download-started');assert.equal(result.filename,'jura-merkblatt-10-1-2026-12-01.html');
 assert.equal(d.blob.type,'text/html;charset=utf-8');assert.equal(await d.blob.text(),buildOfflineReference(data,[10,1,10],options));
 assert.deepEqual(d.events,['created','appended','clicked','removed']);assert.equal(d.timers[0].ms,60000);
 d.timers[0].fn();assert.equal(d.events.at(-1),'revoked blob:test');
});

test('unsupported download offers a temporary open link; blocked download cleans up',()=>{
 const d=downloadDouble({supported:false}),result=downloadOfflineReference(data,[1],d.options);
 assert.equal(result.status,'open-reference');assert.equal(result.url,'blob:test');assert(!d.events.includes('clicked'));assert.equal(d.timers[0].ms,300000);
 d.timers[0].fn();assert.equal(d.events.at(-1),'revoked blob:test');
 const blocked=downloadDouble({clickError:true});assert.throws(()=>downloadOfflineReference(data,[1],blocked.options),/blockiert/);
 assert.deepEqual(blocked.events,['created','appended','clicked','revoked blob:test','removed']);
 assert.throws(()=>downloadOfflineReference(data,[1],{...d.options,URL:{}}),/anderen Browser/);
});

test('delegated control announces errors without a false saved/offline claim',()=>{
 let listener;const status={},fallback={hidden:false,removeAttribute(){delete this.href;}},container={querySelector:selector=>selector.includes('status')?status:fallback};
 bindOfflineReferences({addEventListener(name,fn){assert.equal(name,'click');listener=fn;}},()=>data);
 assert.doesNotThrow(()=>listener({target:{}}));
 listener({target:{closest:()=>({dataset:{offlineSite:'invalid'},closest:()=>container})}});
 assert(fallback.hidden);assert(status.textContent.includes('konnte nicht bereitgestellt'));assert(status.textContent.includes('ID'));
});
