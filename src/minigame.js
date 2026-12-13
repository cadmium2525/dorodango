import {viewer} from './mud.js'

export const exercises=[
  ['土を混ぜる','中心のまわりをぐるぐる混ぜよう。矢印に合わせて途中で逆回転！','円を描いて混ぜる'],
  ['水分を調整する','長押しで量を調整。緑の範囲で指を離そう。','長押しして離す'],
  ['握って固める','押すほど強く握る。緑の範囲で指を離そう。','長押しして離す'],
  ['形を整える','点線に沿って円を描こう。大きさをそろえると高評価！','まん丸に転がす'],
  ['表面を磨く','団子を左右にこすろう。上下にも少しずらして全面を磨こう。','左右にこすって磨く'],
  ['乾燥させる','タップで天日に出そう。緑の範囲でもう一度タップして日陰へ！','タップで開始・停止']
]
const cap=(n,max=1)=>Math.max(0,Math.min(max,n))
const tau=2*Math.PI

export function startGame(host,run,action,sound,done){
  const circular=action===0||action===3, rub=action===4, gesture=circular||rub
  const dry=action===5, water=action===1
  const zone=host.querySelector('.playzone'), bar=host.querySelector('.fill'), target=host.querySelector('.target')
  const message=host.querySelector('.guide'), status=host.querySelector('.counter')
  const trace=host.querySelector('.trace'),result=host.querySelector('.instant'),particles=host.querySelector('.particles')
  const view=viewer(zone,run)
  const fx=['mix','water','press','shape','polish','dry'][action]
  const tools=run.owned.includes(action)
  const total=action===0?8:action===3?8:20
  let start=0,pressed=null,prev,signed=0,progress=0,accuracy=0,effort=0,lastFX=0,reps=0,quality=0
  let center,wiggle,half,finished=false,raf,waitTimer,blocked=false,lastSpeck=0
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches
  function speck(x,y){
    if(still||performance.now()-lastSpeck<78)return
    lastSpeck=performance.now()
    const dot=document.createElement('i')
    const px=(Math.random()-.5)*60
    dot.style.left=50+(water?px*.65:x*85)+'%'
    dot.style.top=water?'9%':dry?'71%':50+y*92+'%'
    particles.append(dot)
    let frames
    if(water)frames=[{opacity:0,transform:'translateY(0)'},{opacity:1,offset:.3},{opacity:0,transform:'translateY(29cqh)'}]
    else if(dry)frames=[{opacity:0},{opacity:.75,offset:.4},{opacity:0,transform:'translate('+px+'px,-42cqh)'}]
    else if(rub||action===3)frames=[{transform:'scale(0)'},{transform:'scale(1.3)',offset:.4},{opacity:0,transform:'translateY(-33px) rotate(45deg)'}]
    else frames=[{transform:'translate(0,0)'},{transform:'translate('+px+'px,-25px)',offset:.46},{opacity:0,transform:'translate('+px*2+'px,60px)'}]
    const animation=dot.animate(frames,{duration:dry?960:560,fill:'forwards'})
    animation.onfinish=()=>dot.remove()
  }
  const coverage=new Set()
  const started=()=>!!start
  function showEffect(text){
    result.textContent=text;result.animate([{opacity:1,transform:'scale(1.12)'},{opacity:1,offset:.65},{opacity:0,transform:'translateY(-15px)'}],{duration:800,fill:'forwards'})
  }
  function meter(){
    center=[.65,.82,.54,.73][(reps+run.turn+action)%4]
    half=(tools?.115:.085)+(action===1?.025:0)
    target.style.left=(center-half)*100+'%'
    target.style.width=200*half+'%'
    status.textContent=(reps+1)+' / 3 回'
    message.textContent=dry?'タップで天日に出す':water?'長押しで水分を調整':'長押しで握る'
    set(0)
  }
  function set(q){
    bar.style.width=100*q+'%'
    if(!gesture) {
      zone.style.setProperty('--press',q)
      bar.style.background=Math.abs(q-center)<=half?'#69ed60':''
      view.pose(0,0,water||dry?0:q,water?q:.05)
    }
  }
  function stop(q){
    if(finished)return
    finished=true;clearTimeout(waitTimer);cancelAnimationFrame(raf)
    zone.classList.add('finished')
    message.textContent=q>.89?'完璧！':q>.62?'いい調子！':'おつかれさま！'
    sound.play(q>.89?'rare':'good')
    waitTimer=setTimeout(()=>done(q),720)
  }
  function sample(now){
    return cap((now-start)/(dry?4900-reps*420:water?4000-reps*290:3600-reps*270))
  }
  function release(){
    if(!started()||finished||blocked)return
    const q=sample(performance.now())
    set(q)
    const diff=Math.abs(q-center)
    const value=diff<=half?1:cap(1-(diff-half)*3)
    quality+=value
    reps++;start=0;blocked=true
    showEffect(value===1?'ぴったり！':q<center?'もう少し！':dry?'乾かしすぎ！':water?'入れすぎ！':'力みすぎ！')
    message.textContent=value===1?'大成功！':'調整完了'
    if(reps===3){stop(quality/3);return}
    sound.play(value===1?'good':'tap')
    waitTimer=setTimeout(()=>{blocked=false;meter()},710)
  }
  function point(e){
    const r=zone.getBoundingClientRect(),scale=Math.min(r.width*.9,r.height)
    return {x:(e.clientX-r.left-r.width/2)/scale,y:(e.clientY-r.top-r.height/2)/scale}
  }
  function guide(){
    const n=Math.floor(progress)
    if(action===0)trace.classList.toggle('reverse',n>=4)
    status.textContent=Math.min(n,total)+' / '+total+(rub?' 往復':' 周')
    message.textContent=rub?['中央も磨こう','上下にも動かそう','あとひと息！'][Math.min(2,Math.floor(n/6))]:
      action===3?'点線に沿って円を描こう':n<4?'時計回りに混ぜよう ↻':'逆回転！ 反時計回り ↺'
    set(cap(progress/total))
  }
  function move(e){
    if(finished||pressed!==e.pointerId||!gesture)return
    const next=point(e)
    const x=next.x,y=next.y,dx=x-prev.x,dy=y-prev.y,r=Math.hypot(x,y)
    const diff=Math.atan2(y*prev.x-x*prev.y,x*prev.x+y*prev.y)
    prev=next
    if(r>.86)return
    speck(x,y)
    zone.style.setProperty('--x',Math.max(-.32,Math.min(.32,x))*32+'%')
    zone.style.setProperty('--y',Math.max(-.33,Math.min(.33,y))*29+'%')
    view.rotate(dx*145,dy*145)
    view.pose(x*.14,-y*.1,.24,rub?progress/total:0)
    if(circular&&r>.07&&Math.abs(diff)<1.5){
      if(action===3 || Math.sign(diff)===(progress<4?1:-1)){
        progress+=Math.abs(diff)/tau
        const fit=action===0?cap(1-Math.max(0,Math.abs(r-.31)-.13)*2):cap(1-Math.max(0,Math.abs(r-.324)-.047)*2.6)
        accuracy+=Math.abs(diff)*fit
      } else {
        accuracy+=Math.abs(diff)*.18
        progress+=Math.abs(diff)/tau*.38
      }
      effort+=Math.abs(diff)
    }
    if(rub&&Math.abs(y)<.44){
      signed+=dx
      if(Math.abs(signed)>.275){
        const dir=Math.sign(signed)
        if(dir!==wiggle) {
          progress+=.5;wiggle=dir
          coverage.add(Math.max(0,Math.min(4,Math.floor((y+.35)*7))))
        }
        signed=0
      }
    }
    if(performance.now()-lastFX>620){sound.play(fx);lastFX=performance.now()}
    guide()
    if(progress>=total)stop(rub?cap(.46+coverage.size*.12+(tools?.05:0)):cap(accuracy/Math.max(.1,effort)+(tools?.08:0)))
  }
  function hold(e){
    if(finished||blocked||pressed!==null)return
    e.preventDefault()
    zone.setPointerCapture(e.pointerId)
    pressed=e.pointerId;prev=point(e)
    if(gesture){
      start ||= performance.now()
      zone.classList.add('moving')
    }else if(dry&&started()){release();return}
    else {
      start=performance.now()
      message.textContent=dry?'緑でタップ！':'緑で離そう！'
    }
    sound.play(fx);lastFX=performance.now()
  }
  function up(e){
    if(e.pointerId!==pressed)return
    pressed=null
    if(!dry&&!gesture)release()
    zone.classList.remove('moving')
  }
  function tick(now){
    if(finished)return
    if(started()){
      if(gesture){
        const left=Math.max(0,24-(now-start)/1000)
        if(left<=0){stop(cap(progress/total*.74));return}
        host.querySelector('.lefttime').textContent=Math.ceil(left)+'秒'
      }else{
        const val=sample(now)
        if(water||dry)speck((Math.random()-.5)*.54,.34)
        set(val)
        if(val>=1)release()
      }
    }
    raf=requestAnimationFrame(tick)
  }
  gesture?guide():meter()
  zone.onpointerdown=hold;zone.onpointermove=move;zone.onpointerup=up;zone.onpointercancel=up
  zone.oncontextmenu=e=>e.preventDefault()
  tick(performance.now())
  return ()=>{finished=true;cancelAnimationFrame(raf);clearTimeout(waitTimer);view.destroy()}
}
