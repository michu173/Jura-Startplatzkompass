import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {briefingLinksHTML,BRIEFING_LINKS,BRIEFING_VERIFIED_ON} from '../js/briefing-links.js';
import {detailHTML,sitePoints} from '../js/common.js';

const bytes=fs.readFileSync(new URL('../daten/startplaetze.json',import.meta.url));
const data=JSON.parse(bytes);

test('briefing keeps canonical data intact and the same original source in every site and variant',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'68e4e782fecb4b1e48c44b8fc8abcd95ab4868bf85275caaf1ed3de80c609c2a');
 for(const site of data.sites)for(const point of [null,...sitePoints(site)])for(const compact of [false,true]){
  const html=detailHTML(site,point,compact);
  assert.equal((html.match(/class="briefing-links"/g)||[]).length,1);
  assert(html.includes(`href="${site.Quellenlink}"`),site.Startplatz);
  assert.equal((html.match(new RegExp(site.Quellenlink.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'))||[]).length,1,'stored source is shown once in source context');
  assert.equal((html.match(/data-briefing-link="(?:weather-overview|aviation-weather|dabs|notam)"/g)||[]).length,4);
  assert(html.includes('ohne vorausgewählten Startplatz'));
  assert(html.includes('keine Live-Wetterdaten oder Luftraumfreigaben'));
  assert(html.includes('kein Prüfdatum der Startplatzangaben oder der Ortsquelle'));
 }
});

test('official destinations remain general, secure external links with a separate verification date',()=>{
 assert.equal(BRIEFING_VERIFIED_ON,'2026-12-01');
 const evidence=fs.readFileSync(new URL('../docs/briefing-links-verification.md',import.meta.url),'utf8');
 const html=briefingLinksHTML();
 for(const link of BRIEFING_LINKS){
  const url=new URL(link.url);
  assert.equal(url.protocol,'https:');
  assert(['www.skybriefing.com','www.meteoschweiz.admin.ch'].includes(url.hostname));
  assert.equal(url.search,'');assert.equal(url.hash,'');
  assert(evidence.includes(link.url));
 }
 assert.equal((html.match(/target="_blank" rel="noopener noreferrer"/g)||[]).length,4);
 assert.equal((html.match(/\(neuer Tab\)/g)||[]).length,4);
 assert(html.includes('<time datetime="2026-12-01">01.12.2026</time>'));
});
