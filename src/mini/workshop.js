import {cap,circle,clods,drops,dryStep,grade,roll,rub,squeeze} from './rules.js'

const center={x:0,y:0}
const distance=(a,b=center)=>Math.hypot(a.x-b.x,a.y-b.y)
const turn=(view,p,b)=>view.rotate((p.x-b.x)*140,(p.y-b.y)*140)

export function mix({zone,node,place,hand,random,tool,view,sound,gauge,pop,spray,fx,limit,end}){
  let pieces=[],grabbed,good=0,errors=0
  const ring=node('mixRing',center)
  const radius=tool?.25:.205
  ring.style.width=radius*200+'%'
  function update(){
    gauge(good/9,'赤土を中央へ',good+' / 9 個','灰色の石はそのままにしよう')
  }
  function newBatch(){
    pieces.forEach(p=>p.n.remove())
    pieces=clods(random).map(p=>{
      const n=node(p.stone?'rock':'clod',p)
      n.innerHTML='<i class="pebble"></i>'
      return {...p,n}
    })
  }
  newBatch();update()
  function score(){end(grade(good/9,errors))}
  return {
    down(p){
      const piece=pieces.find(k=>distance(p,k)<.114)
      if(!piece)return
      if(!good&&!errors)limit(23)
      grabbed=piece
      piece.n.classList.add('lift')
      hand(p)
      fx()
    },
    move(p,b){
      if(!grabbed)return
      hand(p);place(grabbed.n,p)
      ring.classList.toggle('inside',distance(p)<radius)
      turn(view,p,b)
    },
    up(p,cancelled){
      if(!grabbed)return
      const piece=grabbed;grabbed=null
      ring.classList.remove('inside')
      piece.n.classList.remove('lift')
      if(cancelled||distance(p)>=radius){
        place(piece.n,piece)
        if(!cancelled)pop('中央で離そう')
        return
      }
      if(piece.stone){
        errors++;pop('小石が混ざった！',true)
        place(piece.n,piece);sound.play('tap')
        return
      }
      good++;piece.n.remove();pieces=pieces.filter(x=>x!==piece)
      spray(p,8);view.rotate(30,16);fx(0);update()
      if(good===9){score();return}
      if(good%3===0){pop('次のひとにぎり！');newBatch()}
    },
    timeout:score
  }
}

export function water({node,zone,sound,view,fx,hand,pop,spray,random,clock,limit,gauge,end,tool}){
  const spots=[[-.16,-.11],[.16,-.11],[-.16,.17],[.16,.17]].map(([x,y],i)=>{
    const p={x,y}
    const n=node('drop',p,String(i+1))
    n.dataset.id=i+1
    return {...p,n}
  })
  let stage=0,correct=0,errors=0,phase='ready',step=0,next=0,order=[]
  const phaseUI=value=>{phase=value;zone.dataset.phase=value}
  const show=()=>gauge(correct/12,'順番を覚えよう',(stage+1)+' / 3 回','光った順にタップして水分調整')
  function light(index,cls){
    spots.forEach(({n},i)=>{
      n.classList.toggle('lit',cls==='lit'&&i===index)
      n.classList.toggle('splash',cls==='splash'&&i===index)
    })
  }
  function play(){
    limit(0)
    next=clock()+.3;step=0
    phaseUI('watch')
    show()
  }
  function score(){end(grade(correct/12,errors))}
  gauge(0,'タップでお手本', '1 / 3 回','光る順番をよく見てね')
  phaseUI('ready')
  return {
    down(p){
      if(phase==='ready'){order=drops(random,3);play();return}
      if(phase!=='repeat')return
      const i=spots.findIndex(s=>distance(p,s)<.135)
      if(i<0)return
      hand(spots[i])
      if(order[step]!==i){
        errors++
        pop('次は '+(order[step]+1)+' 番！',true)
        sound.play('tap')
        light(order[step],'lit')
        return
      }
      correct++;step++
      light(i,'splash')
      spray(spots[i],6);fx(0)
      view.pose(0,0,0,correct/12)
      gauge(correct/12,'同じ順にタップ！',step+' / '+order.length+' 滴')
      if(step<order.length)return
      light(-1)
      if(++stage===3){score();return}
      pop('正解！')
      order=drops(random,3+stage)
      play();next+=.62
    },
    tick(){
      if(phase!=='watch'||clock()<next)return
      if(step===order.length){
        light(-1);phaseUI('repeat');step=0
        gauge(correct/12,'同じ順にタップ！','0 / '+order.length+' 滴','光ったしずくの順番を思い出そう')
        limit(12);return
      }
      light(order[step++],'lit')
      fx(0)
      next=clock()+(tool?.78:.62)
    },
    timeout:score
  }
}

export function press({zone,bar,random,tool,clock,view,gauge,pop,sound,fx,band,spray,end}){
  let count=0,began=null,recover=null,total=0,goal
  const half=tool?.115:.084
  function prepare(){
    goal=.47+random()*.38
    band(goal,half)
    gauge(0,'長押しで握る',(count+1)+' / 3 回','緑の範囲で指を離そう')
    pose(0)
  }
  function force(){return cap((clock()-began)/(3.6-count*.27))}
  function pose(q){
    zone.style.setProperty('--press',q)
    bar.style.background=Math.abs(q-goal)<=half?'#65d953':''
    gauge(q)
    view.pose(0,0,q)
  }
  function release(){
    const q=force()
    const score=squeeze(q,goal,half)
    total+=score;count++
    began=null
    pose(q)
    pop(score===1?'ぴったり！':q<goal?'もう少し！':'力みすぎ！',score<.6)
    spray({x:0,y:.24},9)
    if(count===3){end(total/3);return}
    gauge(q,'ひと休み')
    recover=clock()+.7
    sound.play(score===1?'good':'tap')
  }
  prepare()
  return {
    down(){
      if(recover!==null)return
      began=clock()
      fx(0);gauge(0,'緑で離そう！')
    },
    tick(){
      if(recover!==null&&clock()>=recover){recover=null;prepare()}
      if(began===null)return
      const q=force()
      if(q>=1)release()
      else pose(q)
    },
    up(_,cancelled){
      if(began===null)return
      if(cancelled){
        began=null
        pose(0)
        gauge(0,'もう一度長押し')
      }
      else release()
    }
  }
}

export function shape({zone,view,tool,limit,fx,spray,pop,gauge,end}){
  const trace=zone.querySelector('.trace')
  const radii=[.31,.238,.36]
  let lap=0,distance=0,value=0,churn=0,started=false
  function size(){
    trace.style.width='min('+radii[Math.floor(lap/2)]*200+'cqh,'+radii[Math.floor(lap/2)]*180+'cqw)'
  }
  function score(){end(cap(value/(churn||1))*(lap+Math.abs(distance))/6)}
  size();gauge(0,'点線をなぞろう','0 / 6 周','左右どちら回りでもOK！')
  return {
    down(){
      if(!started){started=true;limit(24)}
      zone.classList.add('moving')
    },
    move(p,b){
      const {angle,quality}=roll(b,p,radii[Math.floor(lap/2)],tool?.075:.053)
      if(!angle)return
      distance+=angle
      value+=Math.abs(angle)*quality;churn+=Math.abs(angle)
      const x=cap(p.x+.5)-.5,y=cap(p.y+.5)-.5
      zone.style.setProperty('--x',x*42+'%')
      zone.style.setProperty('--y',y*45+'%')
      turn(view,p,b);view.pose(x*.13,-y*.13,.24)
      trace.classList.toggle('onTrack',quality>.87)
      if(quality>.87)spray(p)
      fx(.59)
      if(Math.abs(distance)>=1){
        lap++;distance=0
        if(lap===6){score();return}
        if(lap%2===0){size();pop(lap===2?'小さく！':'大きく！')}
      }
      gauge((lap+Math.abs(distance))/6,quality>.87?'いい形！':'点線に合わせよう',lap+' / 6 周')
    },
    up(){zone.classList.remove('moving')},
    timeout:score
  }
}

export function polish({node,view,random,tool,hand,limit,fx,spray,gauge,end,sound}){
  const phase=random()*2*Math.PI
  const spots=[{x:0,y:.03},...Array.from({length:6},(_,i)=>{
    const p=circle(phase+i*Math.PI/3,.204)
    p.y+=.03
    return p
  })].map(p=>({...p,n:node('stain',p),cleared:0}))
  let started=false,progress=0,clean=0
  function score(){end(cap(progress/spots.length))}
  gauge(0,'汚れをこすろう','0 / 7 個','同じ所を数回こすってみよう')
  return {
    down(p){hand(p);if(!started){started=true;limit(24)}},
    move(p,b){
      hand(p)
      for(const s of spots){
        if(s.cleared>=1)continue
        const amount=rub(b,p,s,tool?.107:.092)
        if(!amount)continue
        const before=s.cleared
        s.cleared=cap(before+amount/(tool?.61:.81))
        progress+=s.cleared-before
        s.n.style.setProperty('--wear',s.cleared)
        if(s.cleared>=1){
          clean++;s.n.remove();spray(s,6)
          sound.play('good')
        }else{spray(p);fx(.34)}
      }
      view.pose(0,0,0,progress/spots.length)
      if(clean===spots.length){score();return}
      gauge(progress/spots.length,'汚れをこすろう',clean+' / 7 個')
    },
    timeout:score
  }
}

export function dry({zone,node,view,run,tool,fx,spray,clock,limit,gauge,bar,band,end}){
  const half=tool?.157:.12
  let position=0,temperature=.27,heatTime=0,started=false
  const halfWay=.535
  band(halfWay,half)
  node('shadeLabel',{x:-.28,y:-.39},'日陰')
  node('sunLabel',{x:.28,y:-.39},'日なた')
  function shift(p){
    const x=cap(p.x/.6+.5)-.5
    position=x*2
    view.rotate((x*2-Number(zone.dataset.pos||0))*17,0)
    zone.dataset.pos=position
    view.pose(position*.49,0)
    zone.style.setProperty('--shift',position*17+'%')
    zone.style.setProperty('--heat',temperature)
  }
  function show(){
    const ideal=Math.abs(temperature-halfWay)<=half
    bar.style.background=ideal?'#6cd461':temperature>halfWay?'#fa7544':'#5dc7fb'
    const guide=ideal?'適温をキープ！':temperature>halfWay?'← 日陰へ戻そう':'日なたへ運ぼう →'
    gauge(temperature,guide,Math.round(temperature*100)+'℃','左右に運んで、緑に長くとどめよう')
    return ideal
  }
  show()
  return {
    down(p){
      if(!started){started=true;limit(14)}
      shift(p);fx()
    },
    move:shift,
    tick(dt){
      temperature=dryStep(temperature,position,clock(),dt,run.weather)
      zone.style.setProperty('--heat',temperature)
      if(show())heatTime+=dt
      if(temperature>.45)spray({x:position*.2,y:.12})
      if(temperature>.9)fx(.9)
    },
    timeout(){end(cap(heatTime/10.5))}
  }
}
