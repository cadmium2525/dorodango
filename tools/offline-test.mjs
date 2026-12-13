import {chromium} from 'playwright-core'
import { loseTrainingCup } from '../tests/fixtures.js'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {newRun,train,choose} from '../src/grow.js'
import {initial,complete} from '../src/career.js'
mkdirSync('.tmp',{recursive:true})
const type={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',webmanifest:'application/manifest+json',webp:'image/webp',png:'image/png',mp3:'audio/mpeg',woff2:'font/woff2'}
const handler=async(req,res)=>{
  try{
    const path=new URL(req.url,'http://localhost').pathname
    assert(path.startsWith('/dorodango-battler/'))
    const file=path.slice('/dorodango-battler/'.length)||'index.html'
    if(file.includes('..'))throw Error()
    const data=await readFile(file)
    res.writeHead(200,{'content-type':type[file.split('.').pop()]||'application/octet-stream'})
    res.end(data)
  }catch{res.writeHead(404);res.end()}
}
const server=createServer(handler)
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
let browser
try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const context=await browser.newContext({viewport:{width:375,height:667},hasTouch:true,isMobile:true})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',err=>{errors.push(String(err));console.error(err)})
  page.setDefaultTimeout(8000)
  const tap=selector=>page.locator(selector).first().tap()
  const shot=async(name)=>{await page.waitForTimeout(350);await page.screenshot({path:'.tmp/'+name+'.png'})}
  const url='http://127.0.0.1:'+server.address().port+'/dorodango-battler/'
  await page.goto(url)
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await context.setOffline(true)
  await page.reload()
  const s=initial()
  for(let j=0;j<2;j++){
    s.run=newRun(j,2,[],101+j)
    for(let i=0;i<12;i++){
      train(s.run,i%6,1)
      if(s.run.event)choose(s.run,0,true)
      loseTrainingCup(s.run)
    }
    complete(s,j===0?'初代の王者':'令和の挑戦者')
  }
  s.run=newRun(0,1,[],88)
  train(s.run,0,1);train(s.run,0,1)
  assert(s.run.event?.practice)
  await page.evaluate(data=>localStorage.setItem('dorodango-v1',JSON.stringify(data)),s)
  await page.reload()
  const cached=await page.evaluate(async()=>{
    const cache=await caches.open((await caches.keys())[0])
    const urls=(await cache.keys()).map(r=>r.url)
    const audio=urls.filter(u=>u.endsWith('.mp3'))
    for(const url of audio){
      const res=await fetch(url)
      if(!res.ok)throw Error(url)
    }
    return [urls.length,audio.length]
  })
  console.log('Offline after reload. Cached assets and sounds:',cached)
  assert.equal(cached[1],19)
  await tap('.start')
  await tap('.event .choice')
  await page.waitForSelector('.duelFire:enabled')
  await shot('offline-practice')
  await tap('.duelFire')
  await page.waitForSelector('.decision',{timeout:80000})
  await tap('.primary')
  await shot('offline-after')
  let json=await page.evaluate(()=>JSON.parse(localStorage.getItem('dorodango-v1')))
  assert(json.run.turn===2&&!json.run.event&&json.wins===0&&json.losses===0)
  await tap('header button')
  await tap('.tile0')
  await tap('.buttons button:last-child')
  await tap('dialog .primary')
  await page.waitForSelector('.duelFire:enabled')
  await shot('offline-self')
  assert.equal(await page.locator('.duelLabel span').nth(1).innerText(),'初代の王者')
  assert(!errors.length)
  console.log('Touch, offline practice and self match passed')
} finally {await browser?.close();server.close()}
