import {chromium} from 'playwright-core'
import { mkdirSync } from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
mkdirSync('.tmp',{recursive:true})
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:390,height:844}})
const err=[]
page.setDefaultTimeout(6000)
page.on('pageerror',e=>{console.log('error',e);err.push(String(e))})
page.on('console',e=>{if(['error','warning'].includes(e.type()))console.log(e.text().slice(0,180))})
const wait=t=>page.waitForTimeout(t),click=s=>page.locator(s).first().click(),text=n=>page.getByText(n,{exact:true}).first().click(),shot=async n=>{await wait(360); await page.screenshot({path:'.tmp/'+n+'.png'})}
await page.goto(process.env.URL||pathToFileURL('index.html').href)
const data=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dorodango-v1')))
try {
await click('.start')
await shot('soil')
await page.locator('.options button').nth(1).click()
await click('.wide')
await shot('grow')
await page.setViewportSize({width:1280,height:760})
await shot('growpc')
await page.setViewportSize({width:390,height:844})
for(let t=0;t<12;t++){
 const idx=t%6
 if(await page.locator('.event').count()){
   await shot('evt');await page.locator('.event button.choice').last().click()
 }
 console.log('turn',t+1,'stats',(await data()).run.stats)
 if(t===4){await page.reload();await click('.start')}
 await click('.c'+idx)
 if(!t)await shot('explain')
 await click('dialog .primary')
 await wait(350)
 if(t<6)await shot('mini'+idx)
 const zone=page.locator('.playzone')
 const {x,y,width:w,height:h}=await zone.boundingBox()
 const rad=Math.min(w*.9,h)*.32,mid=x+w/2,cy=y+h/2
 const move=(dx,dy)=>page.mouse.move(mid+dx*rad,cy+dy*rad)
 if(idx===0||idx===3){
  await move(1,0);await page.mouse.down()
  for(let i=1;i<113;i++){
   const ang=i*Math.PI/6*(idx===0&&i>49?-1:1)
   await move(Math.cos(ang),Math.sin(ang))
   if(i%6===0&&!(await zone.count()))break
  }
  await page.mouse.up()
 }else if(idx===4){
  await move(-.8,0);await page.mouse.down()
  for(let i=0;i<43;i++)await move(i%2?-.8:.8,Math.sin(i*.4)*.74)
  await page.mouse.up()
 }else{
  for(let i=0;i<3;i++){
    await move(0,.4)
    if(idx===5) await page.mouse.click(mid,cy)
    else await page.mouse.down()
    const frac=await page.locator('.target').evaluate(t=>(t.offsetLeft+t.offsetWidth*.5)/t.parentNode.clientWidth)
    await wait(Math.round(frac*(idx===5?4900-i*420:idx===1?4000-i*290:3600-i*270))-60)
    if(idx===5)await page.mouse.click(mid,cy)
    else await page.mouse.up()
    await wait(880)
  }
 }
 await zone.waitFor({state:'detached',timeout:27000})
}
await shot('finish')
await page.fill('#naming','紅い閃光')
await click('.primary')
await shot('detail')
await text('レシピ保存')
await click('dialog .round')
await text('この団子でバトル')
await shot('battle')
await click('.cup')
await shot('cup')
await text('試合へ')
await page.waitForSelector('.duelFire:enabled')
await shot('aim')
await click('.duelFire')
await wait(3000)
await shot('fight')
await page.waitForSelector('.decision',{timeout:70000})
await shot('result')
await page.getByTitle('ホーム').click()
await text('道具屋')
await click('.price:not(:disabled)');await click('dialog .primary')
await shot('shop')
await page.getByTitle('ホーム').click()
await text('展示棚')
await shot('shelf')
await page.getByTitle('ホーム').click();await text('図鑑');await text('戦績')
await shot('record')
const s=await data()
console.log(s.shelf[0],s.record,s.coins)
assert(s.wins+s.losses===1)
assert(s.owned.length===1&&s.recipes.length===1&&s.shelf.length===1)
assert(!err.length)
} catch(e){console.log(e);await shot('fail');process.exitCode=1}
finally{await browser.close()}

