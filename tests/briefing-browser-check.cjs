// Run with the environment's installed Playwright: node tests/briefing-browser-check.cjs.
// All external requests are aborted deliberately; exercises the real map fallback UI.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const data=JSON.parse(fs.readFileSync(path.join(root,'daten/startplaetze.json'),'utf8'));
const expectedSource=data.sites.find(site=>site.id===10).Quellenlink;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};

(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
 const results=[];
 try{
  for(const viewport of [{width:1360,height:900},{width:390,height:844}])for(const file of ['index.html','karte.html']){
   const context=await browser.newContext({viewport});
   const page=await context.newPage();
   const errors=[],providerRequests=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    // Fulfill a synthetic origin from disk: no local listening socket or network.
    if(url.hostname==='briefing.test'){
     const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
     if(!file.startsWith(root+path.sep))return route.fulfill({status:403,body:''});
     try{return route.fulfill({status:200,contentType:mime[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});}
     catch{return route.fulfill({status:404,body:'Not found'});}
    }
    if(['www.meteoschweiz.admin.ch','www.skybriefing.com'].includes(url.hostname))providerRequests.push(url.href);
    return route.abort();
   });
   await page.goto(`http://briefing.test/${file}?q=Schwengimatt`,{waitUntil:'networkidle'});
   if(file==='index.html'){
    await page.locator('.site-card').first().locator(':scope > summary').click();
   }else{
    await page.locator('.site-row[data-id="10"]').click();
    await page.locator('[data-point-id="10-1"]').click();
    assert.match(await page.locator('.site-detail-head h2').innerText(),/unten/);
   }
   const component=page.locator('.briefing-links').first();
   await component.scrollIntoViewIfNeeded();
   assert.equal(await component.locator('a').count(),4);
   const scope=page.locator(file==='index.html'?'.site-card[open]':'#detail-content');
   const sourceLinks=await scope.locator('.source-context a').evaluateAll(links=>links.map(link=>link.getAttribute('href')));
   assert.equal(sourceLinks.filter(href=>href===expectedSource).length,1);
   assert.equal(await component.locator('time').getAttribute('datetime'),'2026-12-01');
   const text=await component.innerText();
   assert.match(text,/ohne vorausgewählten Startplatz/);
   assert.match(text,/kein Prüfdatum der Startplatzangaben oder der Ortsquelle/);
   for(const anchor of await component.locator('a').all()){
    assert.equal(await anchor.getAttribute('target'),'_blank');
    assert.equal(await anchor.getAttribute('rel'),'noopener noreferrer');
    await anchor.focus();
    assert(await anchor.evaluate(element=>element===document.activeElement));
   }
   const layout=await component.evaluate(element=>{
    const bounds=element.getBoundingClientRect();
    return {left:bounds.left,right:bounds.right,width:innerWidth,overflow:element.scrollWidth>element.clientWidth+1,font:getComputedStyle(element).backgroundColor};
   });
   assert(layout.left>=0&&layout.right<=layout.width+1,JSON.stringify(layout));
   assert(!layout.overflow,JSON.stringify(layout));
   assert.equal(layout.font,'rgb(243, 248, 245)','component CSS loaded');
   assert.deepEqual(providerRequests,[],'provider data must not load implicitly');
   assert.deepEqual(errors,[]);
   if(file==='karte.html'){
    await page.locator('#detail-close').click();
    assert.equal(await page.locator('#detail').getAttribute('aria-hidden'),'true');
   }
   results.push({page:file,width:viewport.width,checks:'source, four official links, scope/date, keyboard focus, CSS, no overflow, no provider fetch, variant/fallback or compass details'});
   await context.close();
  }
  console.log(JSON.stringify({passed:true,results},null,2));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
