import {chromium} from 'playwright-core'
import { loseTrainingCup } from '../tests/fixtures.js'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {newRun,train,choose} from '../src/grow.js'
import {initial,complete} from '../src/career.js'
mkdirSync('.tmp',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
const errors=[]
page.on('pageerror',e=>{errors.push(e);console.log(e)})
page.setDefaultTimeout(12000)
const tap=s=>page.locator(s).first().tap()
const wait=t=>page.waitForTimeout(t)
const shot=async n=>{await wait(270);await page.screenshot({path:'.tmp/legacy-'+n+'.png',fullPage:true})}
const save=data=>page.evaluate(s=>localStorage.setItem('dorodango-v1',JSON.stringify(s)),data)
const load=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dorodango-v1')))
function trainAll(s){
  while(s.run.turn<12){
    train(s.run,[0,2,3,1,3,5,4,2,5,3,1,4][s.run.turn],1)
    if(s.run.event)choose(s.run,0,true)
    loseTrainingCup(s.run)
  }
}
try{
  await page.goto(process.env.URL||pathToFileURL('index.html').href)
  await tap('.tile0')
  await tap('.daily');await tap('dialog .primary')
  await page.waitForSelector('.duelFire:enabled')
  await tap('[data-tactic="2"]')
  await shot('today')
  await tap('header button');await tap('dialog .primary')
  const s=initial()
  s.run=newRun(1,0,[],88);trainAll(s)
  const b=complete(s,'夕焼けの獅子')
  b.wins=8;b.losses=2
  s.recipes.push(b.id)
  await save(s);await page.reload()
  await tap('.tile1');await tap('.exhibit');await tap('.powder-link')
  await shot('preview')
  await tap('.powder .options button:last-child')
  await tap('main .primary');await tap('dialog .light')
  assert.deepEqual(await load(),s)
  await tap('main .primary');await tap('dialog .primary')
  await wait(700);await shot('powder')
  await page.waitForSelector('.training')
  assert.equal((await load()).run.legacy.skill,null)
  await page.reload();await tap('.start')
  await tap('.training .text');await tap('dialog .primary')
  assert.deepEqual(await load(),s)
  await tap('.powder-link');await tap('dialog .choice')
  await tap('main .primary');await tap('dialog .primary')
  await tap('.rite button')
  await shot('heir')
  const mid=await load()
  assert.equal(mid.run.legacy.parentId,1)
  assert(mid.run.skills.includes(b.skills[0]))
  trainAll(mid);await save(mid);await page.reload()
  await tap('.start');await shot('finish')
  await tap('main .primary')
  const result=await load()
  assert.equal(result.shelf[1].name,'夕焼けの獅子・2代目')
  assert.equal(result.shelf[0].successorId,2)
  await shot('child');await tap('.kinship');await shot('family')
  await tap('dialog .round');await tap('.memory');await tap('dialog .primary')
  await page.waitForSelector('.duelFire:enabled')
  await tap('[data-tactic="1"]')
  await shot('memory')
  const check=()=>page.locator('.duelLabel em').last().textContent()
  const rival=await check()
  await tap('.duelFire')
  await page.waitForSelector('.retry',{timeout:80000})
  const played=await load()
  assert.deepEqual(played.shelf[0],result.shelf[0])
  assert.equal(played.record[0].stage,'先代の記憶')
  await shot('match')
  await tap('.retry')
  await page.waitForSelector('.duelFire:enabled')
  assert.equal(await check(),rival)
  await tap('.duelFire')
  await page.waitForSelector('.retry',{timeout:80000})
  await shot('review')
  assert.deepEqual(await load(),played)
  assert.equal(errors.length,0)
  console.log('Daily loaner, powder preview, cancellation, reload, inheritance, match and practice replay passed')
} catch(e){await shot('error');throw e}
finally{await browser.close()}
