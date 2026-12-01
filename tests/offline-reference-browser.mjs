// Explicit browser acceptance, outside npm test. Requires local Chromium and Playwright.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {buildOfflineReference} from '../js/offline-reference.js';
const playwright=await import(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.js');
const {chromium}=playwright.default??playwright;
const root=fileURLToPath(new URL('../',import.meta.url));
const data=JSON.parse(await readFile(path.join(root,'daten/startplaetze.json'),'utf8'));
const output=await mkdtemp(path.join(tmpdir(),'jura-offline-reference-'));
const checks=[];
const limits=[];
const check=(name,value)=>{assert(value,name);checks.push(name);};
const server=createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,`.${pathname==='/'?'/index.html':pathname}`);
  if(!file.startsWith(root)){res.writeHead(403).end();return;}
  const content=await readFile(file),type=file.endsWith('.js')?'text/javascript':file.endsWith('.json')?'application/json':file.endsWith('.css')?'text/css':'text/html';
  res.writeHead(200,{'Content-Type':`${type}; charset=utf-8`});res.end(content);
 }catch{res.writeHead(404).end();}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(8774,'127.0.0.1',resolve);});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try{
 const context=await browser.newContext({acceptDownloads:true,viewport:{width:390,height:844},isMobile:true});
 await context.route('https://**/*',route=>route.abort());
 const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:8774/index.html');
 await page.locator('.site-card[data-id="10"] > summary').click();
 const action=page.locator('[data-offline-site="10"]');
 check('mobile detail action has a site-specific accessible name',(await action.getAttribute('aria-label')).includes('Schwengimatt'));
 const [download]=await Promise.all([page.waitForEvent('download'),action.click()]);
 check('browser emits an HTML download',download.suggestedFilename().startsWith('jura-merkblatt-10-')&&download.suggestedFilename().endsWith('.html'));
 const downloaded=path.join(output,download.suggestedFilename());await download.saveAs(downloaded);
 check('download completion is successful',(await download.failure())===null);
 const bytes=await readFile(downloaded,'utf8');
 check('downloaded file has no runtime dependencies',bytes.includes('<style>')&&!/<(?:script|link|img)\b/i.test(bytes));
 check('status requests verification without claiming saved',(await page.locator('.site-card[data-id="10"] [data-offline-status]').textContent()).includes('Download angefordert:'));
 await page.locator('#search').fill('Weissenstein');await page.locator('.site-card[data-id="1"] > summary').click();
 check('filter rerender retains action',(await page.locator('[data-offline-site="1"]').count())===1);
 await page.goto('http://127.0.0.1:8774/karte.html');
 await page.locator('#site-list [data-id="10"]').click();
 await page.locator('[data-point-id="10-1"]').click();
 const [mapDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#detail-content [data-offline-site="10"]').click()]);
 await mapDownload.saveAs(path.join(output,'map-reference.html'));
 check('map variant action exports both stored positions',(await readFile(path.join(output,'map-reference.html'),'utf8')).includes('Positions-ID 10-0'));
 check('download action does not change map selection',(await page.locator('[data-point-id="10-1"]').getAttribute('aria-pressed'))==='true');
 check('no application exceptions',errors.length===0);
 await context.close();

 const offline=await browser.newContext({offline:true});let offlinePage=await offline.newPage();const requests=[],offlineErrors=[];
 offlinePage.on('request',req=>requests.push(req.url()));offlinePage.on('pageerror',error=>offlineErrors.push(error.message));
 let fileURLVerified=true;
 try{await offlinePage.goto(new URL(`file://${downloaded}`).href);}
 catch(error){
  if(!error.message.includes('ERR_BLOCKED_BY_ADMINISTRATOR'))throw error;
  fileURLVerified=false;limits.push('Managed Chromium blocks file:// URLs (ERR_BLOCKED_BY_ADMINISTRATOR). Downloaded bytes rendered via setContent while offline; direct file:// reopening requires verification in an unrestricted browser.');
  await offlinePage.close();offlinePage=await offline.newPage();
  offlinePage.on('request',req=>requests.push(req.url()));offlinePage.on('pageerror',error=>offlineErrors.push(error.message));
  await offlinePage.setContent(bytes);
 }
 check('downloaded HTML renders while browser is offline',(await offlinePage.title()).includes('Offline-Merkblatt'));
 check('offline description matches stored description',(await offlinePage.locator('#site-10').textContent()).includes(data.sites.find(s=>s.id===10).aggregation_abschnitte['Anreise und Solo-Rückholung']));
 check('offline file preserves both coordinates',(await offlinePage.locator('#site-10').textContent()).includes('47.28883, 7.67441')&&(await offlinePage.locator('#site-10').textContent()).includes('47.29128, 7.67795'));
 check('source and snapshot dates are explicit',(await offlinePage.locator('body').textContent()).includes('12.10.2026')&&(await offlinePage.locator('header').textContent()).includes('Snapshot erstellt (UTC)'));
 check('downloaded bytes cause zero HTTP or HTTPS requests',requests.every(url=>url.startsWith('file:')));
 check('file has no executable or remote-resource elements',await offlinePage.locator('script,link,img,iframe,object,embed').count()===0);
 check('offline read-back has no browser exception',offlineErrors.length===0);
 const hostile=structuredClone(data);hostile.sites[0].aggregation_abschnitte.Gefahren='<img src=https://example.test/leak onerror="alert(1)"><script>alert(1)</script>';
 const hostilePath=path.join(output,'escaped-reference.html');await writeFile(hostilePath,buildOfflineReference(hostile,[1]));
 if(fileURLVerified)await offlinePage.goto(new URL(`file://${hostilePath}`).href);
 else await offlinePage.setContent(await readFile(hostilePath,'utf8'));
 check('hostile text remains plain visible text',(await offlinePage.locator('#site-1').textContent()).includes('<img src=https://example.test/leak'));
 check('hostile data creates no executable DOM',await offlinePage.locator('script,img').count()===0);
 await offline.close();

 const fallbackContext=await browser.newContext();await fallbackContext.addInitScript(()=>{delete HTMLAnchorElement.prototype.download;});
 const fallbackPage=await fallbackContext.newPage();await fallbackPage.goto('http://127.0.0.1:8774/index.html');
 await fallbackPage.locator('.site-card[data-id="1"] > summary').click();await fallbackPage.locator('[data-offline-site="1"]').click();
 const fallback=fallbackPage.locator('.site-card[data-id="1"] [data-offline-fallback]');
 check('unsupported browser offers visible open-and-save fallback',await fallback.isVisible());
 check('unsupported browser status explains limitation',(await fallbackPage.locator('.site-card[data-id="1"] [data-offline-status]').textContent()).includes('nicht unterstützt'));
 const [popup]=await Promise.all([fallbackPage.waitForEvent('popup'),fallback.click()]);await popup.waitForLoadState();
 check('fallback opens a readable self-contained reference',(await popup.locator('#site-1 h2').textContent())==='Weissenstein');
 await fallbackContext.close();
 const unavailable=await browser.newContext();await unavailable.addInitScript(()=>{URL.createObjectURL=undefined;});
 const unavailablePage=await unavailable.newPage();await unavailablePage.goto('http://127.0.0.1:8774/index.html');
 await unavailablePage.locator('.site-card[data-id="1"] > summary').click();await unavailablePage.locator('[data-offline-site="1"]').click();
 check('unavailable Blob URL API announces an accessible error',(await unavailablePage.locator('.site-card[data-id="1"] [data-offline-status]').textContent()).includes('anderen Browser'));
 await unavailable.close();
 console.log(JSON.stringify({passed:checks.length,checks,limits,fileURLVerified,browserVersion:browser.version(),datasetSha256:createHash('sha256').update(await readFile(path.join(root,'daten/startplaetze.json'))).digest('hex'),downloadedHtmlSha256:createHash('sha256').update(bytes).digest('hex'),output},null,2));
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
