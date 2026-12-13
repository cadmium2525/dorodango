import {viewer} from './mud.js'
import css from './mini/workshop.css'
import {cap,randomFor} from './mini/rules.js'
import {mix,water,press,shape,polish,dry} from './mini/workshop.js'

export const exercises=[
  ['土を混ぜる','赤土をつまんで中央の団子に重ねて離そう。灰色の石は混ぜないで！','赤土を中央へドラッグ'],
  ['水分を調整する','光るしずくの順番を覚えよう。合図が出たら同じ順にタップ！','光った順にしずくをタップ'],
  ['握って固める','長押しでぎゅっと握ろう。緑の範囲で指を離して、3回力加減に挑戦！','長押しして緑で離す'],
  ['形を整える','点線をなぞって丸くしよう。2周ごとに円の大きさが変わるよ！','点線をなぞって6周'],
  ['表面を磨く','茶色い汚れをひとつずつこすろう。金色の光が出たらピカピカ！','汚れを直接こすり落とす'],
  ['乾燥させる','日陰は左、日なたは右。団子を左右に運んで温度を緑の範囲に保とう！','左右にドラッグして14秒間温度調整']
]
const games=[mix,water,press,shape,polish,dry]
const effects=['mix','water','press','shape','polish','dry']

// Each game owns its scoring rules. Input, hand movement, visibility, timers
// and the final call to train() all share this lifecycle.
export function startGame(host,run,action,sound,done){
  const el=q=>host.querySelector(q)
  const zone=el('.playzone'),bar=el('.fill'),target=el('.target'),meter=el('.meter')
  const message=el('.guide'),status=el('.counter'),time=el('.lefttime'),tip=el('.gauge small')
  const result=el('.instant')
  const style=document.createElement('style')
  style.textContent=css
  host.append(style)
  const view=viewer(zone,run)
  const pad=document.createElement('div')
  pad.className='workpad'
  zone.append(pad)
  host.classList.add('workshop','game'+action)
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches
  let tracking=null,prev,finished=false,closed=false,raf,elapsed=0,deadline=0,last=performance.now()
  let running=false,waitTimer,lastSound=-Infinity,lastDust=-Infinity
  function node(className,p,label=''){
    const n=document.createElement('span')
    n.className=className;n.textContent=label
    place(n,p);pad.append(n)
    return n
  }
  function place(n,p){
    n.style.left=50+p.x*100+'%'
    n.style.top=50+p.y*100+'%'
  }
  function text(n,s){if(n.textContent!==s)n.textContent=s}
  function gauge(value,guide,count,sub){
    if(value!=null)bar.style.width=cap(value)*100+'%'
    if(guide!=null)text(message,guide)
    if(count!=null)text(status,count)
    if(sub!=null)text(tip,sub)
  }
  function band(center,half){
    meter.classList.remove('continuous')
    target.style.left=(center-half)*100+'%'
    target.style.width=200*half+'%'
  }
  function hand(p){
    if(!p){zone.classList.remove('reaching');return}
    zone.classList.add('reaching')
    const clamp=n=>cap(n+.5)-.5
    zone.style.setProperty('--finger-x',clamp(p.x)*pad.clientWidth+'px')
    zone.style.setProperty('--finger-y',clamp(p.y)*pad.clientHeight+'px')
  }
  function fx(cooldown=.22){
    if(elapsed-lastSound<cooldown)return
    lastSound=elapsed;sound.play(effects[action])
  }
  function spray(p,count=1){
    if(still||count===1&&elapsed-lastDust<.07)return
    lastDust=elapsed
    for(let i=0;i<count;i++){
      const bit=document.createElement('i')
      el('.particles').append(bit)
      const x=p.x*pad.clientWidth,y=p.y*pad.clientHeight
      bit.style.left='calc(50% + '+x+'px)'
      bit.style.top='calc(50% + '+y+'px)'
      const dx=(Math.random()-.5)*84,dy=(action===5?-92:-35)-Math.random()*24
      const arc=action<3?34:dy
      const a=bit.animate([{transform:'scale(.7)'},{transform:'translate('+dx*.54+'px,'+dy+'px)',offset:.45},
        {opacity:0,transform:'translate('+dx+'px,'+arc+'px) scale(.35)'}],{duration:540+Math.random()*210,fill:'forwards'})
      a.onfinish=()=>bit.remove()
    }
  }
  function pop(label,bad=false){
    result.classList.toggle('bad',bad)
    result.textContent=label
    result.getAnimations().forEach(a=>a.cancel())
    result.animate([{opacity:1},{opacity:1,offset:.64},{opacity:0,transform:still?'none':'translateY(-12px)'}],{duration:750,fill:'forwards'})
  }
  function end(score){
    if(finished||closed)return
    finished=true;cancelAnimationFrame(raf)
    zone.classList.add('finished')
    hand(null)
    const q=cap(score),mark=q>.89?'完璧！':q>.62?'いい調子！':'おつかれさま！'
    gauge(q,mark,Math.round(q*100)+' 点','手仕事の評価')
    meter.classList.add('continuous')
    text(time,'')
    sound.play(q>.89?'rare':'good')
    waitTimer=setTimeout(()=>{if(!closed)done(q)},860)
  }
  meter.classList.add('continuous')
  const game=games[action]({
    run,pad,zone,view,sound,bar,node,place,hand,fx,pop,spray,gauge,band,end,
    random:randomFor(run,action),tool:run.owned.includes(action),
    clock:()=>elapsed,limit:seconds=>{deadline=seconds?elapsed+seconds:0;text(time,'')}
  })
  function point(e){
    const r=pad.getBoundingClientRect()
    return {x:(e.clientX-r.left)/r.width-.5,y:(e.clientY-r.top)/r.height-.5}
  }
  zone.onpointerdown=e=>{
    if(closed||finished||tracking!==null||e.button!==0)return
    e.preventDefault()
    zone.setPointerCapture(e.pointerId)
    tracking=e.pointerId
    if(!running){running=true;last=performance.now()}
    prev=point(e)
    game.down(prev,e.target)
  }
  zone.onpointermove=e=>{
    if(closed||finished||tracking!==e.pointerId)return
    const next=point(e)
    game.move?.(next,prev)
    prev=next
  }
  zone.onpointerup=zone.onpointercancel=zone.onlostpointercapture=e=>{
    if(closed||finished||tracking!==e.pointerId)return
    tracking=null
    hand(null)
    game.up?.(point(e),e.type!=='pointerup')
  }
  // A long press can select the text on either side of the play area on iOS.
  // Leave buttons and text inputs outside this game alone. Only pointer events score.
  function preventNative(e){if(e.cancelable)e.preventDefault()}
  host.addEventListener('selectstart',preventNative)
  host.addEventListener('contextmenu',preventNative)
  host.addEventListener('dragstart',preventNative)
  zone.addEventListener('touchstart',preventNative,{passive:false})
  function frame(now){
    if(finished||closed)return
    const dt=Math.max(0,Math.min(.25,(now-last)/1000))
    last=now
    if(running&&!document.hidden){
      elapsed+=dt
      if(deadline){
        const left=Math.max(0,Math.ceil(deadline-elapsed))
        text(time,left+'秒')
        if(!left){game.timeout();return}
      }
      game.tick?.(dt)
    }
    if(!finished)raf=requestAnimationFrame(frame)
  }
  raf=requestAnimationFrame(frame)
  return ()=>{
    closed=true;cancelAnimationFrame(raf);clearTimeout(waitTimer)
    host.removeEventListener('selectstart',preventNative)
    host.removeEventListener('contextmenu',preventNative)
    host.removeEventListener('dragstart',preventNative)
    zone.removeEventListener('touchstart',preventNative)
    zone.onpointerdown=zone.onpointermove=zone.onpointerup=zone.onpointercancel=zone.onlostpointercapture=null
    view.destroy()
  }
}
