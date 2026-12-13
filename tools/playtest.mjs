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
async function train(idx,capture=false){
 await click('.c'+idx)
 if(capture&&idx===0)await shot('explain')
 await click('dialog .primary')
 await wait(350)
 if(capture)await shot('mini'+idx)
 const zone=page.locator('.playzone')
 const {x,y,width:w,height:h}=await zone.boundingBox()
 const scale=Math.min(w*.9,h),mid=x+w/2,cy=y+h/2
 const move=(dx,dy)=>page.mouse.move(mid+dx*scale,cy+dy*scale)
 if(idx===0){
  for(let i=0;i<9;i++){
   const box=await zone.locator('.clod').first().boundingBox()
   await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
   await page.mouse.down();await move(0,0);await page.mouse.up()
  }
 }else if(idx===1){
  await page.mouse.click(mid,cy)
  for(let stage=0;stage<3;stage++){
   const order=await zone.evaluate(el=>new Promise((resolve,reject)=>{
    const seen=[]
    const timeout=setTimeout(()=>{observer.disconnect();reject(Error('Water sequence did not finish'))},10000)
    const observer=new MutationObserver(()=>{
     if(el.dataset.phase==='repeat'){clearTimeout(timeout);observer.disconnect();resolve(seen);return}
     const id=el.querySelector('.drop.lit')?.dataset.id
     if(id&&id!==seen.at(-1))seen.push(id)
    })
    observer.observe(el,{subtree:true,attributes:true,attributeFilter:['class','data-phase']})
    const current=el.querySelector('.drop.lit')?.dataset.id
    if(current)seen.push(current)
   }))
   assert.equal(order.length,3+stage)
   for(const id of order){
    const box=await zone.locator('.drop[data-id="'+id+'"]').boundingBox()
    await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
   }
  }
 }else if(idx===2){
  for(let i=0;i<3;i++){
    await move(0,.1);await page.mouse.down()
    const frac=await page.locator('.target').evaluate(t=>(t.offsetLeft+t.offsetWidth*.5)/t.parentNode.clientWidth)
    await wait(Math.round(frac*(3600-i*270)))
    await page.mouse.up()
    await wait(880)
  }
 }else if(idx===3){
  await move(.31,0);await page.mouse.down()
  for(let i=1;i<86;i++){
   const ang=i*Math.PI/6,r=i<26?.31:i<52?.238:.36
   await move(Math.cos(ang)*r,Math.sin(ang)*r)
  }
  await page.mouse.up()
 }else if(idx===4){
  for(let i=0;i<7;i++){
    if(!(await zone.locator('.stain').count()))break
    const box=await zone.locator('.stain').first().boundingBox()
    const swipe=dx=>page.mouse.move(box.x+box.width/2+dx*scale,box.y+box.height/2)
    await swipe(-.105);await page.mouse.down()
    for(let j=0;j<6;j++)await swipe(j%2?-.105:.105)
    await page.mouse.up()
  }
 }else{
  await move(.29,0);await page.mouse.down()
  for(let i=0;i<68;i++){
   await wait(220)
   if(!(await zone.count())||await zone.evaluate(n=>n.classList.contains('finished')))break
   const heat=await zone.evaluate(n=>Number(n.style.getPropertyValue('--heat')))
   await move((.54-heat)*1.7,0)
  }
  await page.mouse.up()
 }
 await zone.waitFor({state:'detached',timeout:27000})
}
async function resume(selector){
 const before=(await data()).run
 await page.reload()
 await click('.start')
 await page.waitForSelector(selector)
 assert.deepEqual((await data()).run,before)
}
async function tournament(index){
 const turn=index===0?6:12
 const tag=index===0?'mid':'last'
 await resume('.grow-cup')
 for(let round=0;round<3;round++){
  const n=(await data()).run.matches?.length??0
  await shot(tag+'-cup-'+round)
  await click('.grow-cup .primary')
  await page.waitForSelector('.duelFire:enabled')
  await click('.duelFire')
  await page.waitForSelector('.result .primary',{timeout:90000})
  await shot(tag+'-result-'+round)
  const {run,wins,losses,record}=await data()
  assert.equal(wins+losses+record.length,0)
  assert.equal(run.turn,turn)
  assert.equal(run.matches.length,n+1)
  const match=run.matches.at(-1)
  assert.equal(match.index,index)
  assert.equal(match.round,round)
  console.log(tag,'round',round+1,'won',match.win,match.reason)
  await click('.result .primary')
  if(!match.win||round===2)break
  await resume('.training.bonus')
  await shot(tag+'-bonus-'+round)
  await train(0)
  await page.waitForSelector('.grow-cup')
  const next=(await data()).run
  assert.equal(next.turn,turn)
  assert.equal(next.matches.length,n+1)
  assert.equal(next.matches.at(-1).extra,0)
 }
 await page.waitForSelector(index===0?'.training:not(.bonus)':'#naming')
}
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
 console.log('turn',t+1,'stats',(await data()).run.stats)
 if(t===4)await resume('.training')
 await train(t%6,t<6)
 if(await page.locator('.event').count()){
   await shot('evt');await page.locator('.event button.choice').last().click()
 }
 if(t===5||t===11)await tournament(t===5?0:1)
}
const matches=(await data()).run.matches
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
assert.deepEqual(s.shelf[0].matches,matches)
assert(s.owned.length===1&&s.recipes.length===1&&s.shelf.length===1)
assert(!err.length)
} catch(e){console.log(e);await shot('fail');process.exitCode=1}
finally{await browser.close()}

