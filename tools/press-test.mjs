import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium,webkit} from 'playwright-core'

mkdirSync('.tmp',{recursive:true})
const safari=process.argv.includes('--webkit')
const browser=safari?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.setDefaultTimeout(10000)
  const tap=selector=>page.locator(selector).first().tap()
  await page.goto(process.env.URL||pathToFileURL('index.html').href)
  await tap('.start')
  await tap('.selection .primary')
  await tap('.command.c2')
  await tap('dialog .primary')
  const zone=page.locator('.playzone')
  await zone.waitFor()
  await page.waitForTimeout(350)
  const protectedArea=await page.evaluate(()=>{
    const prevented=(el,type)=>!el.dispatchEvent(new Event(type,{bubbles:true,cancelable:true}))
    return ['.instruction','.hand','.playzone','.guide','.gauge small'].map(selector=>{
      const el=document.querySelector(selector),css=getComputedStyle(el)
      return [(css.userSelect||css.webkitUserSelect)==='none',
        !CSS.supports('-webkit-touch-callout','none')||css.getPropertyValue('-webkit-touch-callout')==='none',
        prevented(el,'selectstart'),prevented(el,'contextmenu'),prevented(el,'dragstart')]
    })
  })
  assert(protectedArea.flat().every(Boolean),JSON.stringify(protectedArea))
  const box=await zone.boundingBox()
  const x=box.x+box.width/2,y=box.y+box.height/2
  // Chrome supports sustained touch input. Playwright's WebKit port supports
  // touch taps and mouse holds, but cannot send a sustained iOS touch.
  const session=safari?null:await page.context().newCDPSession(page)
  const touch=type=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'?[{x,y}]:[]})
  if(session){
    const target=page.locator('.target'),initial=await target.getAttribute('style')
    await touch('touchStart')
    await page.waitForTimeout(800)
    await touch('touchCancel')
    await page.getByText('もう一度長押し').waitFor()
    assert.equal(await target.getAttribute('style'),initial)
    assert.equal(await page.locator('.counter').innerText(),'1 / 3 回')
  }else await page.mouse.move(x,y)
  for(let i=0;i<3;i++){
    await page.getByText(i===0&&session?'もう一度長押し':'長押しで握る',{exact:true}).waitFor()
    if(session)await touch('touchStart')
    else await page.mouse.down()
    await page.waitForFunction(()=>{
      const target=document.querySelector('.target').style
      return parseFloat(document.querySelector('.fill').style.width)>=parseFloat(target.left)+parseFloat(target.width)*.4
    })
    if(session)await touch('touchEnd')
    else await page.mouse.up()
    assert.equal(await page.evaluate(()=>getSelection().toString()),'')
  }
  await page.getByText('100 点',{exact:true}).waitFor()
  await page.screenshot({path:'.tmp/press-'+(safari?'webkit':'chrome')+'.png'})
  await page.waitForSelector('.training')
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('dorodango-v1')).run.history),[2])
  assert.deepEqual(errors,[])
  console.log(safari?'WebKit':'Chrome','selection guards active, 3 holds scored 100, one turn applied')
}finally{await browser.close()}
