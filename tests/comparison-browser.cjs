/* Optional real-browser regression: node tests/comparison-browser.cjs
 * Requires Playwright and system Chromium; no npm dependency is added to the site.
 * Pass --screenshots to refresh the two review previews in docs/.
 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
let checks=0;
function check(value,message){assert(value,message);checks++;}
const server=http.createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const file=path.resolve(root,'.'+pathname);
  if(!file.startsWith(root+path.sep))throw new Error('Invalid path');
  const content=await fs.readFile(file);
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'})[path.extname(file)]||'application/octet-stream');
  res.end(content);
 }catch{res.writeHead(404);res.end('Not found');}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 // Comparison checks are deterministic and do not require map provider/CDN access.
 await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const load=async(search='')=>{await page.goto(base+'/index.html'+search);await page.locator('[data-compare-id]').first().waitFor();};
 const selected=()=>page.locator('[data-compare-id][aria-pressed="true"]').count();
 const open=page.locator('[data-comparison-open]');
 try{
  await load();
  check(await page.locator('[data-compare-id]').count()===29,'Every canonical card has a comparison action');
  check(await open.isDisabled(),'Two sites are required to open');
  check(await page.locator('[data-comparison-clear]').isDisabled(),'Empty selection cannot be cleared');
  const first=page.locator('[data-compare-id="1"]');
  await first.focus();await page.keyboard.press('Enter');
  check(await selected()===1,'Keyboard selection works');
  check(await first.evaluate(element=>element===document.activeElement),'Card action keeps keyboard focus');
  check(await page.locator('.site-card[open]').count()===0,'Selection does not toggle card details');
  await page.locator('[data-compare-id="10"]').click();
  check(await open.isEnabled(),'Two sites enable comparison');
  check(new URL(page.url()).searchParams.get('compare')==='1,10','Canonical ordered IDs persist in URL');
  await open.focus();await page.keyboard.press('Space');
  check(await page.locator('#comparison-view>h3').evaluate(element=>element===document.activeElement),'Opening focuses the comparison heading');
  check(await page.locator('.comparison-value').count()===22,'Two sites have eleven parallel fields');
  check((await page.locator('#comparison-view').innerText()).includes('47.29128, 7.67795'),'Second Schwengimatt variant is retained');
  await page.locator('[data-compare-id="28"]').click();
  check(await page.locator('.comparison-value').count()===33,'Open comparison updates for third site');
  check(await page.locator('[data-compare-id="2"]').isDisabled(),'Fourth-site actions visibly disable');
  check((await page.locator('.comparison-status').innerText()).includes('Auswahl vollständig'),'Cap is announced');
  check((await page.locator('#comparison-view').innerText()).includes('Nicht verifiziert; N/W ungeeignet (Burnair)'),'Unknown stored wind remains qualified');
  await page.locator('[data-comparison-remove="28"]').click();
  check(await page.locator('[data-compare-id="2"]').isEnabled(),'Removing a site enables replacements');
  check(await page.locator('.comparison-selection button').first().evaluate(element=>element===document.activeElement),'Removal moves focus to a surviving control');
  await page.locator('#launchWind').selectOption('N');
  check(await page.locator('.comparison-selection li').count()===2,'Filtering retains hidden selections');
  check(await page.locator('[data-compare-id="1"]').count()===0,'Normal wind filter still controls cards');
  let navigation=new URL(await page.locator('.topnav a[href*="karte"]').first().getAttribute('href'));
  check(navigation.searchParams.get('wind')==='N'&&navigation.searchParams.get('compare')==='1,10','Navigation carries wind and comparison separately');
  await page.locator('.topnav a[href*="karte"]').first().click();await page.locator('.site-row').first().waitFor();
  navigation=new URL(await page.locator('.topnav a[href*="index"]').first().getAttribute('href'));
  check(navigation.searchParams.get('wind')==='N'&&navigation.searchParams.get('compare')==='1,10','Map fallback keeps comparison in the return link');
  await page.locator('.topnav a[href*="index"]').first().click();await page.locator('[data-compare-id]').first().waitFor();
  check(await page.locator('.comparison-selection li').count()===2,'Map-to-compass roundtrip restores both selections');
  await open.click();
  await page.locator('#clear').click();
  check(await page.locator('[data-compare-id]').count()===29&&await selected()===2,'Filter reset restores cards and keeps comparison');
  await page.locator('#expand').click();
  check(await page.locator('.site-card[open]').count()===29,'Expand-all continues to work');
  await open.click();
  check(await page.locator('#comparison-view').isHidden()&&await open.evaluate(element=>element===document.activeElement),'Closing returns focus to open control');
  await page.locator('#search').fill('Weissenstein');
  await page.locator('[data-comparison-clear]').click();
  check(!new URL(page.url()).searchParams.has('compare')&&new URL(page.url()).searchParams.get('q')==='Weissenstein','Clearing comparison preserves normal filters');
  check(await open.isDisabled()&&await page.locator('#comparison-title').evaluate(element=>element===document.activeElement),'Clear supplies a stable focus destination');
  await load('?compare=10,999,01,1,10,29,2&wind=N');
  check(new URL(page.url()).searchParams.get('compare')==='10,1,29','Reload rejects invalid IDs and caps three unique sites');
  check(await page.locator('.comparison-selection li').count()===3,'Sanitized selection appears in tray even if filtered');
  await open.click();
  check((await page.locator('#comparison-view').innerText()).includes('Ungeklärt: Status'),'Unresolved operating status remains explicit');
  await page.locator('[data-comparison-remove="1"]').click();
  await page.locator('[data-comparison-remove="29"]').click();
  check(await page.locator('#comparison-view').isHidden()&&await open.isDisabled(),'Fewer than two closes and disables comparison');
  await load('?compare=1,10,28');await open.click();
  for(const width of [1440,768,390,320]){
   await page.setViewportSize({width,height:1000});
   check(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),`No page horizontal overflow at ${width}px`);
   check(await page.locator('.comparison-values').first().evaluate((element,width)=>getComputedStyle(element).gridTemplateColumns.split(' ').length===(width<=750?1:3),width),`Readable comparison columns at ${width}px`);
   const sizes=await page.locator('.comparison-panel button,.comparison-select').evaluateAll(elements=>elements.filter(element=>!element.disabled).map(element=>element.getBoundingClientRect().height));
   check(sizes.every(height=>height>=44),`Comparison controls have 44px targets at ${width}px`);
   if(process.argv.includes('--screenshots')&&[1440,390].includes(width)){
    await page.locator('#site-comparison').scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(root,'docs',`comparison-${width===390?'phone':'desktop'}.png`)});
   }
  }
  await page.addInitScript(()=>{window.history.replaceState=()=>{throw new Error('Simulated Safari throttling');};});
  await load();await page.locator('[data-compare-id="1"]').click();await page.locator('[data-compare-id="10"]').click();
  await page.locator('#launchWind').selectOption('N');
  navigation=new URL(await page.locator('.topnav a[href*="karte"]').first().getAttribute('href'));
  check(navigation.searchParams.get('wind')==='N'&&navigation.searchParams.get('compare')==='1,10','History throttling cannot erase comparison or filters in navigation');
  check(errors.length===0,`No runtime errors: ${errors.join('; ')}`);
  console.log(JSON.stringify({checks,status:'passed',browser:await browser.version(),viewports:[1440,768,390,320],nativeDeviceTesting:false},null,2));
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
