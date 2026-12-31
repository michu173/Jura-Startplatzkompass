import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';

class Node {
 constructor(tag){this.tag=tag;this.children=[];this.attributes={};this.style={};this.value='';this.dataset={};this.listeners={};this.classList={toggle(){},contains(){return false}};this.clientWidth=800;this.clientHeight=500;}
 get textContent(){return (this._text||'')+this.children.map(e=>e.textContent).join('')}
 set textContent(v){this._text=String(v);this.children=[]}
 get options(){return this.children}
 append(...xs){this.children.push(...xs)}
 replaceChildren(...xs){this.children=xs;this._text='';if(this.tag==='select')this.value=xs[0]?.value||''}
 setAttribute(k,v){assert(!String(v).includes('NaN'),'NaN '+k);this.attributes[k]=String(v)}
 getAttribute(k){return this.attributes[k]}
 addEventListener(k,f){this.listeners[k]=f}
 querySelectorAll(sel){return this.children.flatMap(c=>[...(c.tag===sel?[c]:[]),...c.querySelectorAll(sel)])}
 querySelector(sel){if(sel==='g[data-tiles]')return this.children.find(c=>c.tag==='g'&&c.attributes['data-tiles']);return this.querySelectorAll(sel)[0]||null}
}
const app=fs.readFileSync(new URL('../analyse/app.js',import.meta.url),'utf8'),workspace=fs.readFileSync(new URL('../analyse/workspace.js',import.meta.url),'utf8');
function setup(){
 const ids={},document={getElementById(id){return ids[id]??=new Node(['year','metric','sort','segment'].includes(id)?'select':'div')},createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t),querySelectorAll:()=>[]};
 const c=vm.createContext({document,window:{addEventListener(){}},Intl,console,DecompressionStream,TextDecoder,Blob,performance,clearInterval,setInterval});
 vm.runInContext(app,c);vm.runInContext(workspace,c);
 const run=s=>vm.runInContext(s,c);run("$('sort').value='date';$('metric').value='duration_s';$('track-mode').value='rate_30s_m_s';$('phase-filter').value='all'");return {ids,c,run};
}
function fixture(n=1){
 const rows=[[0,0,0,1000,980,null,20],[5,30,25,1005,985,1,22],[10,60,40,1010,990,1,23]];
 return {schema:'paragliding-report/1',flight_number:n,igc_date:'2026-01-01',git_blob_sha1:String(n).padStart(40,'0'),base_metrics_version:'1.0.0',diagnostic_version:'2.0.0',segments:[{base:{duration_s:10,circles:[],circle_blocks:[],altitude_gps:{max_m:1010}},diagnostics:{circle_block_detail:[],rising_episodes:[]},timeline:{columns:['t_s','east_m','north_m','gps_m','pressure_m','rate_30s_m_s','ground_speed_kmh'],rows},geography:{schema:'wgs84-timeline/1',rows:[[0,8,46],[5,8.0003,46.0002],[10,8.0006,46.0004]]}}]};
}
function bundle(){return {schema:'paragliding-dashboard/2',flightbook:[1,2,3].map(n=>({flug_nr:String(n),datum:'2026-01-01',startplatz:'Synthetic',landeplatz:'Synthetic',dauer_min:'1'})),reports:[fixture(1),fixture(2)],analyses:{1:'<script>not HTML</script>'},training:'Synthetic goal',coaching:'Synthetic notes'}}
function file(j){const b=gzipSync(JSON.stringify(j));return {name:'synthetic.json.gz',size:b.length,stream:()=>new Blob([b]).stream()}}
test('v2 gzip imports all logbook flights with unchanged report coverage and local geometry',async()=>{const {ids,c,run}=setup();c.f=file(bundle());await run('importFiles([f])');assert.equal(run('allFlights().length'),3);assert.equal(run('state.reports.size'),2);run('selectFlight(1)');assert.match(ids['analysis-text'].textContent,/<script>/);assert.equal(ids['flight-map'].querySelectorAll('image').length,0);assert.ok(ids['flight-map'].querySelectorAll('path').length);run("$('time').value=5;renderTime()");assert.match(ids.clock.textContent,/0:05/);run('selectFlight(3)');assert.match(ids['detail-empty'].textContent,/Importiere/);});
test('invalid geography / source conflicts reject whole import without data loss',async()=>{const {c,run,ids}=setup();c.f=file(bundle());await run('importFiles([f])');const bad=bundle();bad.reports[1].geography=undefined;bad.reports[1].segments[0].geography.rows[1][0]=7;c.f=file(bad);await run('importFiles([f])');assert.equal(run('state.reports.size'),2);assert.match(ids['import-status'].textContent,/ungültig/);const clash=bundle();clash.reports[0].git_blob_sha1='a'.repeat(40);c.f=file(clash);await run('importFiles([f])');assert.equal(run('state.reports.get(1).git_blob_sha1'),fixture().git_blob_sha1);});
test('local GPX/GeoJSON model and projection reject invalid positions',()=>{const {run,c}=setup();c.g={type:'FeatureCollection',features:[{geometry:{type:'Point',coordinates:[8,46]},properties:{name:'<img>'}}]};assert.equal(run('importHotspots(g,false)'),1);assert.equal(run('project(0,0)[0]'),.5);assert.equal(run('project(0,0)[1]'),.5);assert.throws(()=>run("importHotspots({features:[{geometry:{type:'Point',coordinates:[8,999]}}]},false)"));});
test('comparison uses 2–4 independent segments; clear removes private state',async()=>{const {ids,c,run}=setup();c.f=file(bundle());await run('importFiles([f])');run("show('compare');$('compare-select').children[0].value='1:0';$('compare-select').children[1].value='2:0';renderComparison()");assert.ok(ids['compare-map'].querySelectorAll('path').length);assert.ok(ids['compare-chart'].querySelectorAll('polyline').length);run('resetPrivate()');assert.equal(run('allFlights().length'),0);assert.equal(run('state.analyses.size'),0);assert.equal(ids['online'].checked,false);assert.equal(ids['compare-map'].children.length,0);});
test('network policy allows only explicit tile images, no external scripts or connections',()=>{const html=fs.readFileSync(new URL('../analyse/index.html',import.meta.url),'utf8');assert.match(html,/connect-src 'self'/);assert.match(html,/script-src 'self'/);assert.match(html,/name="referrer" content="no-referrer"/);assert.doesNotMatch(html,/<script[^>]+https:/);assert.doesNotMatch(app+workspace,/\b(XMLHttpRequest|localStorage|sessionStorage|sendBeacon)\s*[.(]/);assert.equal((workspace.match(/\bfetch\s*\(/g)||[]).length,1);assert.match(workspace,/fetch\('.\/data\/flight-archive\.json\.gz'/);});
test('demo has an interactive local track and does not persist data',()=>{const {ids,run}=setup();run('demo();selectFlight(1)');assert.ok(ids['flight-map'].querySelectorAll('path').length);assert.equal(ids['online'].disabled,true);run('resetPrivate()');assert.equal(run('state.reports.size'),0)});
test('online tiles require opt-in and are removed on navigation', async()=>{const {ids,c,run}=setup();c.f=file(bundle());await run('importFiles([f])');run('selectFlight(1)');assert.equal(ids['flight-map'].querySelectorAll('image').length,0);run("$('online').checked=true;drawCurrentMap()");assert.ok(ids['flight-map'].querySelectorAll('image').length>0);for(const image of ids['flight-map'].querySelectorAll('image'))assert.match(image.attributes.href,/^https:\/\/wmts\.geo\.admin\.ch\//);run("show('overview')");assert.equal(ids['flight-map'].querySelectorAll('image').length,0);assert.equal(ids.online.checked,false);});
