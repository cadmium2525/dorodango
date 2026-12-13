import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {initial,trainingRival} from '../src/career.js'
import {newRun,train,choose,settleCup,cupSeed,skipBonus} from '../src/grow.js'
import {prepareArena,duel,plan,preset} from '../src/arena/physics.js'

// Prepare a final where passing up the extra turn still leaves a winning shot.
await prepareArena()
function finalist(){
  for(let seed=0;seed<24;seed++){
    const run=newRun(0,1,[0,1,2,3,4,5],seed)
    for(const command of [0,2,3,1,3,5,4,2,5,3,1,4]){
      train(run,command,1)
      if(run.event)choose(run,1)
      while(run.tour){
        if(run.turn===12&&run.tour.round===2)break
        if(run.tour.bonus)train(run,run.tour.round===1?3:2,1)
        settleCup(run,cupSeed(run),{win:true,reason:'破壊'})
      }
    }
    const pending=structuredClone(run)
    skipBonus(run)
    const opponent=trainingRival(run.tour),s=cupSeed(run)
    const sim=duel(run,opponent,preset(0,Math.sign(plan(s,opponent).star.x)),s)
    try{
      while(!sim.state.result)sim.step()
      if(sim.state.result.win)return pending
    }finally{sim.dispose()}
  }
  throw Error('No winning final found')
}
const run=finalist()
mkdirSync('.tmp',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:720}})
page.setDefaultTimeout(18000)
const errors=[]
page.on('pageerror',e=>errors.push(String(e)))
const tap=s=>page.locator(s).first().tap()
const shot=async n=>{
  await page.waitForTimeout(300)
  await page.screenshot({path:'.tmp/cup-'+n+'.png'})
}
const data=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dorodango-v1')))
const resume=async()=>{await page.reload();await tap('.start')}
try{
  await page.goto(process.env.URL||pathToFileURL('index.html').href)
  await page.evaluate(s=>localStorage.setItem('dorodango-v1',JSON.stringify(s)),{...initial(),run})
  await resume()
  await shot('extra')
  await tap('.scout')
  assert.match(await page.locator('dialog').innerText(),/金剛のレオ/)
  await tap('dialog .primary')
  await tap('.skip-extra');await tap('dialog .light')
  assert.deepEqual((await data()).run,run)
  await tap('.skip-extra');await tap('dialog .primary')
  await shot('final')
  await tap('.grow-cup .primary');await page.waitForSelector('.duelFire:enabled')
  await tap('header button');await tap('dialog .primary')
  const pending=(await data()).run
  assert.equal(pending.tour.bonus,false)
  assert.equal(pending.matches.length,5)
  await resume()
  await tap('.grow-cup .primary')
  await tap('.duelFire:enabled')
  await page.waitForSelector('.result .primary',{timeout:90000})
  await shot('winner')
  const state=await data()
  assert.equal(state.run.matches.length,6)
  assert(state.run.matches.every(m=>m.win))
  assert.deepEqual(state.run.stats,run.stats.map(v=>Math.min(100,v+3)))
  assert.equal(state.wins+state.losses+state.coins,0)
  await resume()
  await shot('naming')
  await page.fill('#naming','二冠の星')
  await tap('main .primary')
  const saved=(await data()).shelf[0]
  assert.deepEqual(saved.stats,state.run.stats)
  assert.equal(saved.history.length,12)
  await page.getByText('育成履歴',{exact:true}).tap()
  await shot('history')
  assert.equal(await page.locator('.steps .extra').count(),3)
  assert.equal(await page.locator('.cup-log').count(),6)
  await tap('dialog .primary')
  await tap('dialog .choice')
  const guide=(await data()).run.guide
  assert.deepEqual(guide.slice(0,12),saved.history)
  assert.deepEqual(guide.slice(12),[3,2,3])
  assert.deepEqual(errors,[])
  console.log('Bonus scouting, skip, exit, resume, final title, save, history and recipe passed')
}catch(e){await shot('failure');throw e}
finally{await browser.close()}
