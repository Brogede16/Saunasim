import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const engine=process.env.QA_ENGINE==='webkit'?webkit:chromium;
const url=process.env.QA_URL||'http://127.0.0.1:5173/';
const out='output/pixel-qa/'+(process.env.QA_ENGINE||'chromium');fs.mkdirSync(out,{recursive:true});
const browser=await engine.launch({headless:true});const results=[];let activePage;
try{
 for(const width of [390,320,430,1440]){
  const context=await browser.newContext({viewport:{width,height:width===1440?1000:844},isMobile:width<700,hasTouch:width<700});
  const page=await context.newPage(),errors=[];activePage=page;console.log("Testing width",width);page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(url);await page.waitForSelector('#pixel-world');
  await page.clock.install();await page.clock.pauseAt(new Date());
  const snapshot=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
  const clickTab=async name=>{await page.locator(`#rail [data-view="${name}"]`).click()};
  const noOverflow=async label=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),label+' overflow at '+width);
  assert.equal((await snapshot()).cash,52000);await noOverflow('home');
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${out}/home-${width}.png`,fullPage:true});
  // Onboarding starts an operational venue with no setup chores.
  await page.locator('[data-play]').click();await page.getByRole('dialog').waitFor();
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${out}/welcome-${width}.png`,fullPage:true});
  await page.locator('[data-begin]').click();assert.equal((await snapshot()).paused,false);assert.equal((await snapshot()).autoRun,true);
  await page.evaluate(()=>window.advanceTime(34000));let state=await snapshot();assert.ok(state.location.guests>0);assert.ok(state.minute>540);
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${out}/playing-${width}.png`,fullPage:true});
  // Pause actually freezes money and time, including virtual time.
  await page.locator('[data-play]').click();state=await snapshot();await page.evaluate(()=>window.advanceTime(60000));assert.equal((await snapshot()).minute,state.minute);
  // Click the sauna itself, not a test-only hook: native pixel coordinate to CSS bounds.
  await page.locator('#pixel-world').scrollIntoViewIfNeeded();const bounds=await page.locator('#pixel-world').boundingBox();const nativeHeight=await page.locator('#pixel-world').evaluate(c=>c.height);
  await page.mouse.click(bounds.x+185/384*bounds.width,bounds.y+110/nativeHeight*bounds.height);
  await page.locator('[data-upgrade]').waitFor();const before=(await snapshot()).cash;await page.locator('[data-upgrade]').click();assert.ok((await snapshot()).cash<before);assert.equal((await snapshot()).location.rooms[1].level,2);
  // Build a facility and verify that the visible world and save gain the same room.
  await clickTab('build');await noOverflow('build');await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${out}/build-${width}.png`,fullPage:true});
  await page.locator('[data-roomtype="lounge"]').click();await page.locator('[data-empty]').first().click();assert.equal((await snapshot()).location.rooms.length,6);
  // Compose and schedule a ritual through the actual editor.
  await clickTab('goose');await page.locator('[data-newgoose]').click();await page.locator('[name="name"]').fill('Birch Evening');await page.locator('[name="price"]').fill('75');await page.locator('[name="aroma1"]').selectOption('cedar');
  await noOverflow('editor');await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${out}/editor-${width}.png`,fullPage:true});await page.locator('#gooseForm button[type="submit"]').click();
  const custom=await page.evaluate(()=>window.__SAUNA_TEST__.getState().gooseLibrary.find(g=>g.name==='Birch Evening'));
  assert.equal(custom.rounds.length,2);await page.locator(`[data-schedule="${custom.id}"]`).click();await page.locator('#schedTime').fill('19:00');await page.locator('[data-confirmsched]').click();assert.equal(await page.locator('.modal-shell').count(),0);
  await clickTab('staff');await noOverflow('team');await page.locator('[data-hire="manager"]').click();assert.equal(await page.evaluate(()=>window.__SAUNA_TEST__.getState().locations.valby.staff.length),4);
  // Mobile secondary screens are reached through visible home shortcuts.
  for(const view of ['guests','reviews','finance']){await clickTab('location');await page.locator(`.quick-links [data-viewjump="${view}"]`).click();await noOverflow(view);assert.equal((await snapshot()).view,view);}
  await page.locator('[data-auto="maintenance"]').click();
  await clickTab('empire');for(const region of ['nordic','europe','world','denmark']){await page.locator(`[data-region="${region}"]`).click();assert.ok(await page.locator('.map-pin').count()>=6);await noOverflow('map '+region)}
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${out}/empire-${width}.png`,fullPage:true});
  // Finish the operating day and verify automatic continuation and settlement.
  await clickTab('location');await page.locator('[data-play]').click();await page.evaluate(()=>window.advanceTime(132600));state=await snapshot();assert.equal(state.day,2);assert.equal(state.paused,false);
  assert.ok(await page.evaluate(()=>window.__SAUNA_TEST__.getState().locations.valby.history[0].profit>0));
  await page.locator('[data-play]').click();await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${out}/day-two-${width}.png`,fullPage:true});
  // Restore the purchased upgrade, facility, ritual and paused status.
  await page.reload();await page.waitForSelector('#pixel-world');state=await snapshot();assert.equal(state.day,2);assert.equal(state.paused,true);assert.equal(state.location.rooms.length,6);assert.equal(state.location.rooms[1].level,2);
  assert.equal(await page.evaluate(()=>window.__SAUNA_TEST__.getState().gooseLibrary.some(g=>g.name==='Birch Evening')),true);
  // Invalid imports must leave the current empire untouched.
  await page.locator('#menu').click();await page.locator('#importSave').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{broken')});await page.waitForFunction(()=>document.querySelector('#toasts').textContent.includes('Save not loaded'));assert.equal((await snapshot()).day,2);
  await page.locator('[data-cancel]').click();assert.equal(errors.length,0,errors.join('\n'));
  results.push({width,passed:true,day:state.day,rooms:state.location.rooms.length,cash:Math.round(state.cash)});await context.close();
 }
 fs.writeFileSync(`${out}/results.json`,JSON.stringify(results,null,2));console.log(JSON.stringify(results));
}catch(error){if(activePage&&!activePage.isClosed()){await activePage.screenshot({path:out+'/failure.png',fullPage:true});console.log(await activePage.evaluate(()=>{let e=document.querySelector('#rail button'),r=e.getBoundingClientRect();return {view:document.querySelector('#app').dataset.view,scrollY,innerWidth,innerHeight,visual:visualViewport?.toJSON?.(),rect:r.toJSON(),rail:getComputedStyle(e.parentElement).zIndex,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,200)}}))}throw error}finally{await browser.close()}
