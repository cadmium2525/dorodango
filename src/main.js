import {createElement,Volume2,VolumeX,CircleHelp,ChevronLeft,ChevronRight,ChevronsRight,Play,LockKeyhole,House,Star,Medal,Check,X,CloudRain,Sun,Cloud,Hand,Orbit,Droplets,Sparkles,MapPin,Trophy,NotebookPen,Shield,Mountain,History,Pencil,Blend,ShieldCheck,Zap} from 'lucide'
import {sound} from './sound.js'
import {viewer} from './mud.js'
import {soils,tools,skills,actions,newRun,train,choose,evaluate,preview} from './grow.js'
import {startGame,exercises} from './minigame.js'
import {mountArena} from './arena.js'
import {initial,titles,complete,cups,rounds,cpu,record,strongest} from './career.js'

const $=q=>document.querySelector(q)
const app=$('#app'),popup=$('#popup'),key='dorodango-v1'
const labels=['硬度','重量','真球度','光沢','粘り']
const symbols=[Blend,Droplets,Hand,Orbit,Sparkles,Sun]
const colors=['#ed5d31','#9d6b3d','#0e94d3','#ab62c3','#22a372']
const format=d=>new Date(d).toLocaleDateString('ja-JP')
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(node,n=22)=>createElement(node,{width:n,height:n,'stroke-width':2.6,'aria-hidden':true}).outerHTML
const asset=n=>window.dangoAssets?.[n]||'./assets/art/'+n+'.webp'
const art=n=>'<img draggable="false" alt="" src="'+asset(n)+'">'
const coin='<i class="coin" aria-hidden="true">'+icon(Star,14)+'</i>'
const pebble=b=>'<i class="pebble" style="--color:'+b.color+'"></i>'
const rank=b=>'<b class="rank r'+b.rank+'">'+b.rank+'</b>'
const plus=n=>n>0?'+'+n:n===0?'±0':String(n).replace('-','−')
const mixname=b=>soils[b.soil].name+(b.second==null?'':' ＋ '+soils[b.second].name)
const pull=id=>state.shelf.find(b=>b.id===id)
const selected=()=>pull(state.selected)||state.shelf.at(-1)
const nameTag=b=>rank(b)+esc(b.name)
let state=initial(),persist=true,stop=null,handlers=[],noticeTimer
try {const data=JSON.parse(localStorage.getItem(key));if(data?.version===1)state={...state,...data}} catch {persist=false}
function save(){
  try{localStorage.setItem(key,JSON.stringify(state));persist=true}catch{persist=false;toast('保存できません。端末の空き容量を確認してください。')}
}
function toast(msg){
  clearTimeout(noticeTimer)
  $('#notice').textContent=msg;$('#notice').classList.add('open')
  noticeTimer=setTimeout(()=>$('#notice').classList.remove('open'),2450)
}
function action(fn){handlers.push(fn);return 'data-go="'+(handlers.length-1)+'"'}
function btn(text,fn,style='',props=''){
  return '<button class="'+style+'" '+(fn?action(fn):'disabled')+' '+props+'>'+text+'</button>'
}
const roundBtn=(node,tip,fn,cls='')=>btn(icon(node),fn,'round '+cls,'aria-label="'+tip+'" title="'+tip+'"')
const next=(text,fn,kind='primary')=>btn(text+icon(ChevronRight),fn,kind)
document.addEventListener('pointerdown',()=>sound.unlock(),{passive:true})
document.addEventListener('keydown',()=>sound.unlock())
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-go]')
  if(!target||target.disabled)return
  const fn=handlers[Number(target.dataset.go)]
  if(!fn)return
  sound.play('tap');fn(e)
})
sound.mute(state.muted)
const mute=()=>roundBtn(state.muted?VolumeX:Volume2,state.muted?'音を出す':'音を消す',()=>{
  state.muted=!state.muted;sound.mute(state.muted);save()
  document.querySelectorAll('.mute').forEach(el=>el.outerHTML=mute())
},'mute')
function clear(track='home'){
  stop?.();stop=null
  clearTimeout(noticeTimer);$('#notice').classList.remove('open')
  popup.close();popup.innerHTML='';handlers=[]
  sound.music(track)
  app.className='page'
  app.scrollTop=0
}
function page(title,back,content,cls='',extra='',allowHome=true){
  app.innerHTML='<header>'+roundBtn(ChevronLeft,'戻る',back)+'<h1>'+title+'</h1><div class="end">'+extra+mute()+(allowHome?roundBtn(House,'ホーム',home):'')+'</div></header><main class="'+cls+'">'+content+'</main>'
}
function modal(title,body){
  popup.innerHTML='<div class="pophead"><h2>'+title+'</h2>'+roundBtn(X,'閉じる',()=>popup.close())+'</div>'+body
  if(!popup.open)popup.showModal()
  popup.scrollTop=0
}
popup.onclick=e=>{if(e.target===popup&&e.offsetX<0)popup.close()}
function confirmBox(title,text,ok,fn){
  modal(title,'<p>'+text+'</p><div class="buttons">'+btn('やめる',()=>popup.close(),'light')+btn(ok,()=>{popup.close();fn()},'primary')+'</div>')
}
function money(){return '<span class="money">'+coin+state.coins.toLocaleString('ja-JP')+'</span>'}
function home(){
  clear()
  app.className='home'
  const running=!!state.run
  const links=[['trophy','バトル',battle],['shelf','展示棚',shelf],['book','図鑑',()=>book()],['shop','道具屋',shop]]
  const title=titles(state)[state.title??0][0]
  app.innerHTML='<div class="homebar">'+btn('<i class="badge">'+icon(Medal,29)+'</i>'+title+icon(ChevronRight,17),()=>book(2),'profile')+
    '<div class="end">'+btn(money(),shop,'wallet','aria-label="所持コイン '+state.coins+'　道具屋"')+mute()+roundBtn(CircleHelp,'遊び方',help)+'</div></div>'+
    '<div class="brand"><h1><img alt="泥団子バトラー" src="'+asset('logo')+'" draggable="false"></h1>'+
    btn('<span>'+icon(Play,27)+(running?'育成をつづける':'育成スタート')+icon(ChevronsRight,33)+'</span>',running?grow:()=>soilSelect(),'start')+
    (running?btn((state.run.turn===12?'完成！':'残り '+(12-state.run.turn)+' ターン')+'　'+mixname(state.run),grow,'resume'):'')+'</div>'+
    '<nav>'+links.map(([image,text,fn],i)=>btn(art(image)+'<span>'+text+'</span>',fn,'tile tile'+i)).join('')+'</nav>'
  if(!persist)toast('このブラウザでは記録を保存できません')
}
function help(){
  modal('遊び方','<div class="help"><h3>1　土を選んで12ターン育成</h3><p>土は2種類まで配合できる。天気と水分を見ながら、指やマウスで握ったり磨いたりしよう。途中でホームに戻ってもターンごとに自動保存。</p><h3>2　どんな団子にする？</h3><p>硬度で相手を砕き、重量で押し出す。真球度は速度と直進性、光沢は滑り、粘りは耐久力。水分を減らしすぎてひびが増えたら、水分を調整しよう。</p><h3>3　一投勝負で世界を目指せ</h3><p>角度・勢い・回転を決めて発射。破壊か場外で勝利！ 決着しなければ判定へ。試合で壊れても団子は展示棚に残るよ。</p><h3>オフライン版</h3><p>対戦相手はCPUと自分の作品。記録はこの端末のブラウザ内に保存されます。サイトデータを消すと記録も消えます。</p><small>音楽・効果音　かなでる（cadmium2525 / mp4mp3）</small></div>'+btn('わかった！',()=>popup.close(),'primary wide'))
}

function bars(b,delta=null){
  return '<div class="stats">'+labels.map((n,i)=>'<div style="--tone:'+colors[i]+'"><span>'+n+'</span><strong>'+b.stats[i]+'</strong><i><u style="width:'+b.stats[i]+'%"></u></i>'+(delta?change(delta[i]):'')+'</div>').join('')+'</div>'
}
const change=n=>'<em class="'+(n<0?'minus':n>0?'plus':'zero')+'">'+plus(n)+'</em>'
const conditions=(r,p)=>'<div class="conditions">'+[['水分',r.water,p?.water,Droplets],['乾燥',r.dryness,p?.dryness,Sun],['ひび',r.cracks,p?.cracks,Zap]].map(([n,v,d,s])=>'<span>'+icon(s,16)+n+' <b>'+v+'</b>'+(p?change(d):'')+'</span>').join('')+'</div>'
const special=b=>'<div class="powers">'+(b.pattern?'<b>変異　'+b.pattern+'</b>':'')+b.skills.map(n=>btn(icon(Star,13)+n,()=>skillInfo(n),'skill')).join('')+'</div>'
function skillInfo(n){
  const skill=skills.find(s=>s.name===n)
  modal(n,'<p>'+skill.desc+'</p><p class="note">完成時の習得条件　'+skill.condition+'<br>イベントからも習得できます。</p>')
}
function watch(b){
  const v=viewer($('.stage'),b)
  stop=()=>v.destroy()
}
function soilSelect(base=0,second=null){
  clear('grow')
  const b=newRun(base,second,state.owned,12)
  const items=soils.map((s,i)=>{
    const locked=state.shelf.length<s.unlock
    return btn(pebble(s)+'<span>'+s.name+'<small>'+(locked?'あと'+(s.unlock-state.shelf.length)+'個育成':s.desc)+'</small></span>'+
      (locked?icon(LockKeyhole,17):i===base?icon(Check):''),locked?null:()=>soilSelect(i,i===second?null:second),'soil '+(base===i?'active':''))
  }).join('')
  const options=[btn('なし',()=>soilSelect(base,null),second===null?'chosen':'')].concat(soils.map((s,i)=>i===base||s.unlock>state.shelf.length?'':btn(s.name,()=>soilSelect(base,i),i===second?'chosen':'')))
  page('土を選ぶ',home,
    '<section class="selection"><div class="showcase"><div class="stage"></div><div class="caption"><h2>'+mixname(b)+'</h2><small>'+icon(MapPin,14)+soils[base].place+'　'+'★'.repeat(soils[base].rarity)+'</small></div></div>'+
    '<div class="panel">'+bars(b)+'<div class="line"><b>主役の土</b>'+btn(icon(NotebookPen,17)+'レシピ',recipes,'link')+'</div><div class="soils">'+items+'</div>'+
    '<h3 class="mix">配合する土 <small>主役2に対して1を追加</small></h3><div class="options">'+options.join('')+'</div>'+
    next('この土で育てる',()=>begin(base,second),'primary wide')+'</div></section>','wrap')
  watch(b)
}
function begin(base,second,guide){
  if(state.run){
    confirmBox('育成をやり直す？','育成中の泥団子は失われます。展示棚にある完成品はすべて残ります。','新しく育てる',()=>{state.run=null;begin(base,second,guide)})
    return
  }
  state.run=newRun(base,second,state.owned)
  if(guide)state.run.guide=[...guide]
  save();sound.play('start');grow()
}
function grow(){
  const r=state.run
  if(!r)return home()
  if(r.turn===12)return finish()
  if(r.event)return eventScreen()
  clear('grow')
  const w=r.weather
  const wx=w.name==='小雨'?CloudRain:w.name==='曇り'?Cloud:Sun
  const guide=r.guide?.[r.turn]
  if(w.name==='小雨')app.classList.add('rain')
  if(w.name==='曇り')app.classList.add('cloudy')
  const moveButtons=actions.map((a,i)=>btn('<i>'+icon(symbols[i],24)+'</i><span>'+a.name+'<small>'+a.desc+(r.owned.includes(i)?' ↑':'')+'</small></span>',()=>explain(i),'command c'+i+(guide===i?' prefer':''))).join('')
  page('育成中',home,'<section class="training"><div class="showcase weather'+(wx===CloudRain?' wet':'')+'">'+
    '<div class="turn"><span>残り <b>'+(12-r.turn)+'</b> ターン</span><span>'+icon(wx,19)+w.name+'　'+w.temp+'℃　湿度 '+w.humidity+'%</span></div>'+
    '<div class="stage"></div><div class="caption laststep">'+(r.report?esc(r.report):mixname(r))+'</div></div>'+
    '<div class="panel">'+bars(r)+conditions(r)+special(r)+'<div class="line"><b>'+(guide!=null?'レシピ推奨　'+actions[guide].name:'どう育てる？')+'</b>'+btn(icon(History,17)+'履歴',()=>history(r),'link')+'</div><div class="commands">'+moveButtons+'</div>'+
    '<div class="line">'+btn('最初から',()=>confirmBox('育成を中断してやり直す？','今育てている泥団子は失われます。','やり直す',()=>{state.run=null;save();soilSelect()}),'text')+btn(icon(CircleHelp,16)+'遊び方',help,'text')+'</div></div></section>','wrap','',false)
  watch(r)
}
function explain(i){
  const r=state.run,p=preview(r,i)
  modal(actions[i].name,'<p>'+p.hint+'</p>'+bars(r,p.stats)+conditions(r,p)+
    '<p class="note">変化量は目安です。手の動かし方で成長量が変わります。'+(r.owned.includes(i)?'<br>'+tools[i].name+'の効果が有効！':'')+'</p>'+
    '<p class="how">'+exercises[i][1]+'</p><div class="buttons">'+btn('戻る',()=>popup.close(),'light')+next('はじめる',()=>mini(i))+'</div>')
}
function mini(i){
  clear('grow')
  const r=state.run,gesture=[0,3,4].includes(i)
  page(actions[i].name,grow,'<div class="mini"><div class="instruction">'+exercises[i][1]+'</div>'+
    '<div class="playzone action'+i+'" role="application" aria-label="'+exercises[i][2]+'"><div class="trace"><i></i></div><div class="particles"></div><img alt="" class="hand left" draggable="false" src="'+asset('hand')+'"><img alt="" class="hand right" draggable="false" src="'+asset('hand')+'"><strong class="instant"></strong></div>'+
    '<div class="gauge"><div class="line"><label class="guide"></label><span class="lefttime"></span><b class="counter"></b></div>'+
    '<div class="meter '+(gesture?'continuous':'')+'"><div class="fill"></div><div class="target"></div></div>'+
    '<small>'+(gesture?'団子の上で指かマウスを動かそう':'団子の上で操作しよう　・　緑がベスト！')+'</small></div></div>','minimain','',false)
  stop=startGame($('.mini'),r,i,sound,q=>{
    const prev=r.stats.slice()
    train(r,i,q)
    r.report=(q>.89?'大成功！ ':q>.62?'成功！ ':'完了　')+labels.map((l,k)=>r.stats[k]!==prev[k]?l+plus(r.stats[k]-prev[k]):'').filter(Boolean).join('　')
    save()
    if(r.turn===12){sound.play('finish');finish();return}
    grow()
    if(r.event)toast(r.report)
  })
}
function eventScreen(){
  const r=state.run,e=r.event
  clear('grow')
  page('育成イベント',home,'<div class="event panel"><div class="burst">'+icon([Medal,Mountain,CloudRain,Hand,Zap,Sparkles,Trophy][e.id],42)+'</div><h2>'+e.title+'</h2><p>'+e.text+'</p>'+
    e.choices.map((c,i)=>btn('<span>'+c.label+'<small>'+c.desc+'</small></span>'+icon(ChevronRight),()=>{
      if(!i&&e.practice){
        const friend=cpu(Math.min(61,Math.round(r.stats.reduce((a,b)=>a+b)/5)),0,0,'友達のコロ助')
        fight({...r,...evaluate(r),name:'育成中の団子'},friend,'練習試合')
      }else{choose(r,i);save();grow();toast(c.desc)}
    },'choice')).join('')+'</div>','center','',false)
}
function finish(){
  clear('grow')
  const r=state.run,b={...r,...evaluate(r)}
  page('泥団子が完成！',home,
    '<section class="selection"><div class="showcase"><div class="stage"></div><div class="caption">'+mixname(b)+'</div></div><div class="panel"><div class="rating">'+rank(b)+' 総合評価 <strong>'+b.score+'</strong> 点</div>'+
    bars(b)+special(b)+'<label class="naming">名前をつけよう<input id="naming" maxlength="16" placeholder="泥団子 '+(state.shelf.length+1)+'" autocomplete="off"></label>'+
    '<div class="line">育成報酬<span>'+coin+' 120</span></div>'+next('展示棚に保存',()=>{
      const ball=complete(state,$('#naming').value);save();sound.play('rare')
      detail(ball)
      const fresh=soils.find(s=>s.unlock===ball.id)
      toast(fresh?'新しい採取場所　'+fresh.place+' が解放！':'展示棚に保存しました')
    },'primary wide')+'</div></section>','wrap','',false)
  watch(b)
}

function history(b){
  modal('育成履歴','<p>'+mixname(b)+'　'+b.turn+' / 12 ターン</p><div class="steps">'+
    b.history.map((a,i)=>'<span><b>'+(i+1)+'</b>'+actions[a].name+'</span>').join('')+'</div>'+
    (b.id?btn(icon(NotebookPen)+'レシピに登録',()=>register(b),'primary wide'):''))
}
function register(b){
  if(!state.recipes.includes(b.id)){state.recipes.push(b.id);save();toast('レシピを保存しました')}
  recipes()
}
function recipes(){
  modal('レシピ帳','<p>同じ配合でスタートし、毎ターン過去と同じコマンドをおすすめします。</p>'+
    (state.recipes.length?state.recipes.map(id=>{
      const b=pull(id)
      return btn('<span>'+nameTag(b)+'<small>'+mixname(b)+'</small></span>'+icon(ChevronRight),()=>begin(b.soil,b.second,b.history),'choice')
    }).join(''):'<p class="note">展示棚から完成した団子を選ぶとレシピを登録できます。</p>'))
}
function noBall(){
  return '<div class="empty">'+art('shelf')+'<h2>最初の泥団子を作ろう！</h2><p>完成した泥団子を展示棚に保存すると、バトルや大会に出場できます。</p>'+next(state.run?'育成をつづける':'育成スタート',state.run?grow:()=>soilSelect())+'</div>'
}
function shelf(){
  clear()
  page('展示棚',home,'<div class="panel"><div class="line"><h2>作品 '+state.shelf.length+' 個</h2>'+btn(icon(NotebookPen,18)+' レシピ帳',recipes,'link')+'</div>'+
    (state.shelf.length?'<div class="gallery">'+state.shelf.slice().reverse().map(b=>btn('<div class="onwood">'+pebble(b)+rank(b)+'</div><strong>'+esc(b.name)+'</strong><small>'+b.score+'点 ・ '+b.wins+'勝 '+b.losses+'敗</small>',()=>detail(b),'exhibit')).join('')+'</div>':noBall())+'</div>','list')
}
function detail(b){
  clear()
  const isRecipe=state.recipes.includes(b.id)
  page('作品の記録',shelf,'<section class="selection"><div class="showcase"><div class="stage"></div><div class="caption">'+mixname(b)+'</div></div><div class="panel"><div class="line"><h2 class="ballname">'+nameTag(b)+'</h2>'+roundBtn(Pencil,'名前を変更',()=>{
    modal('名前を変更','<input maxlength="16" id="rename" value="'+esc(b.name)+'">'+btn('変更する',()=>{const name=$('#rename').value.trim();if(!name){toast('名前を入力してください');return}b.name=name;save();detail(b)},'primary wide'))
  })+'</div><div class="muted">'+format(b.created)+'　総合 '+b.score+' 点　'+b.wins+'勝 '+b.losses+'敗</div>'+bars(b)+conditions(b)+special(b)+
  '<div class="buttons">'+btn(icon(History,18)+'育成履歴',()=>history(b),'light')+btn(icon(NotebookPen,18)+(isRecipe?'レシピ帳':'レシピ保存'),isRecipe?recipes:()=>register(b),'light')+'</div>'+
  next('この団子でバトル',()=>{state.selected=b.id;save();battle()},'primary wide')+
  btn(state.run?'育成をつづける':'もう一度育てる',state.run?grow:()=>soilSelect(),'text wide')+'</div></section>','wrap')
  watch(b)
}
function book(tab=0){
  clear()
  const sections=['土','特殊能力','称号','戦績']
  const head='<div class="tabs">'+sections.map((n,i)=>btn(n,()=>book(i),i===tab?'active':'')).join('')+'</div>'
  const item=(badge,title,text,tail='')=>'<div class="item">'+badge+'<div><strong>'+title+'</strong><small>'+text+'</small></div>'+tail+'</div>'
  let content=''
  if(tab===0){
    content=soils.map((s,i)=>{
      const locked=state.shelf.length<s.unlock
      return item(locked?icon(LockKeyhole,28):pebble(s),s.name+' <i class="stars">'+'★'.repeat(s.rarity)+'</i>',s.place+'　'+s.desc+'<br>'+(locked?'あと'+(s.unlock-state.shelf.length)+'個完成で解放':'採取可能 ・ '+state.shelf.filter(b=>b.soil===i||b.second===i).length+'個に使用'))
    }).join('')
  }
  if(tab===1)content=skills.map(s=>{
    const count=state.shelf.filter(b=>b.skills.includes(s.name)).length
    return item(icon(count?ShieldCheck:Shield,30),s.name,s.desc+'<br>'+s.condition+' またはイベント',count?'<b class="got">習得済</b>':'')
  }).join('')
  if(tab===2)content=titles(state).map(([n,ok,how],i)=>item(icon(ok?Medal:LockKeyhole,27),n,how,ok?btn((state.title??0)===i?'使用中':'選ぶ',()=>{state.title=i;save();book(tab)},(state.title??0)===i?'selected':'light'):'')).join('')
  if(tab===3){
    const best=strongest(state)
    content='<h2>通算 '+state.wins+'勝 '+state.losses+'敗</h2><p>育成 '+state.shelf.length+'個　大会優勝 '+state.crowns.reduce((a,b)=>a+b,0)+'回</p>'+
      (best?'<p>最高評価　'+nameTag(best)+'　'+best.score+'点</p>':'')+'<h3>試合履歴 <small>最新100件</small></h3>'+
      (state.record.map(r=>item('<b class="'+(r.win?'minus':'plus')+'">'+(r.win?'勝':'敗')+'</b>',esc(pull(r.id).name)+' vs '+esc(r.who),r.stage+'　'+r.reason+'　'+format(r.at))).join('')||'<p>バトルに挑戦すると、ここに記録が残ります。</p>')
  }
  page('図鑑・記録',home,'<div class="panel">'+head+content+'</div>','list')
}
function shop(){
  clear()
  const goods=tools.map((t,i)=>{
    const own=state.owned.includes(i)
    return '<div class="item">'+icon(symbols[i],28)+'<div><strong>'+t.name+'</strong><small>'+t.desc+'</small></div>'+
      (own?'<b class="got">装備中</b>':btn(coin+t.price,state.coins<t.price?null:()=>confirmBox(t.name+'を購入？',t.price+'コインで購入すると、ずっと使えます。','購入する',()=>{
        state.owned.push(i)
        if(state.run)state.run.owned.push(i)
        state.coins-=t.price;save();sound.play('rare');shop();toast(t.name+'を装備しました')
      }),'price'))+'</div>'
  })
  page('道具屋',home,'<div class="panel"><div class="line"><h2>育成道具</h2>'+money()+'</div><p class="note">育成やバトルでコインを獲得しよう。購入した道具は自動で装備され、何度でも使えます。</p>'+goods.join('')+'</div>','list')
}

function battle(){
  clear()
  if(!state.shelf.length){page('バトル',home,'<div class="panel">'+noBall()+'</div>','list');return}
  const b=selected(), series=state.series, best=strongest(state,b.id)
  const entry=btn(pebble(b)+'<span>'+nameTag(b)+'<small>出場する団子を変更</small></span>'+icon(ChevronRight),()=>modal('選手を選ぶ',state.shelf.slice().reverse().map(v=>btn('<span>'+nameTag(v)+'<small>'+v.score+'点　'+v.wins+'勝 '+v.losses+'敗</small></span>'+icon(v===b?Check:ChevronRight),()=>{state.selected=v.id;save();battle()},'choice')).join('')),'choice entrant')
  const rows=cups.map((c,i)=>{
    const locked=i>state.open,playing=series?.tier===i
    return btn(icon(locked?LockKeyhole:Trophy,25)+'<span>'+c.name+'<small>'+(locked?cups[i-1].name+'の優勝で解放':playing?esc(pull(series.id).name)+'　'+rounds[series.round]+'へ':c.place+' ・ 優勝 '+state.crowns[i]+'回')+'</small></span>'+
      (!locked?icon(ChevronRight,18):''),locked?null:()=>cupPreview(i),'choice cup'+(playing?' current':''))
  }).join('')
  page('バトル',home,'<div class="panel">'+entry+'<div class="line"><h2>大会に挑む</h2><small>CPU戦 ・ 3連勝で優勝</small></div>'+rows+
    '<h3>自由対戦</h3><div class="buttons">'+btn('CPUと対戦',()=>modal('対戦相手を選ぶ',cups.map((c,i)=>{
      const other=cpu(c.level,i,1)
      return btn(pebble(other)+'<span>'+nameTag(other)+'<small>'+c.name+'レベル</small></span>'+icon(ChevronRight),()=>fight(b,other),'choice')
    }).join('')),'light')+
    btn('自己ベストに挑戦',best?()=>confirmBox('過去の最高傑作',nameTag(best)+'　'+best.score+'点<br>選択中の団子を除いた、最高評価の作品との対戦です。','勝負！',()=>fight(b,best)) :null,'light')+'</div>'+(!best?'<small>自己ベストとの対戦は、2個目の完成で解放。</small>':'')+'</div>','list')
}
function cupPreview(tier){
  const s=state.series, active=s?.tier===tier
  if(s&&!active){confirmBox('別の大会にエントリー？','進行中の'+cups[s.tier].name+'は棄権になります。','棄権する',()=>{state.series=null;save();battle();cupPreview(tier)});return}
  const round=active?s.round:0,b=active?pull(s.id):selected(),c=cups[tier]
  const other=cpu(c.level,tier,round)
  modal(c.name+' ・ '+rounds[round],'<p>'+nameTag(b)+' で出場</p><div class="ladder">'+rounds.map((n,i)=>'<span class="'+(i===round?'current':'')+'">'+(i<round?'✓ ':'')+n+'</span>').join('')+'</div>'+
    '<h3>対戦相手　'+nameTag(other)+'</h3>'+bars(other)+special(other)+
    '<p class="note">負けたら大会終了。3連勝で優勝ボーナス '+(tier+1)*100+' コイン獲得！</p>'+
    next('試合へ',()=>{state.series={tier,round,id:b.id};save();fight(b,other,'cup')},'primary wide'))
}
function fight(player,opponent,mode){
  clear('battle')
  if(mode==='cup'&&state.series.tier>=2)app.classList.add('stadium')
  const practice=mode==='練習試合',cup=mode==='cup'
  const stage=cup?cups[state.series.tier].name+' '+rounds[state.series.round]:mode||'自由対戦'
  const back=practice?grow:battle
  page(stage,()=>confirmBox('試合から戻る？','試合は記録されません。','戻る',back),'<div id="arena"></div>','arenaMain','',false)
  stop=mountArena($('#arena'),{player,opponent,stage,sound,onFinish:match=>{
    const win=match.win
    let outcome
    if(practice)choose(state.run,0,win)
    else outcome=record(state,player,opponent,match,cup)
    save()
    const stadium=app.classList.contains('stadium')
    clear(null);if(stadium)app.classList.add('stadium');sound.play(win?'win':'lose')
    const cont=cup&&win&&state.series
    page('試合結果',back,'<div class="panel result">'+(outcome?.champion?art('trophy'):'')+
      '<h2 class="decision '+(win?'won':'')+'">'+(outcome?.champion?'優勝！':win?'勝利！':'敗北')+'</h2><h3>'+stage+'　'+esc(match.reason)+'</h3>'+
      '<p>'+esc(player.name)+' vs '+esc(opponent.name)+'</p><div class="line"><b>'+match.hits+' 回衝突</b><b>'+Math.round(match.seconds)+' 秒</b>'+(practice?'':money())+'</div>'+
      '<p class="reward">'+(practice?(win?'硬度+8　ロケットスタート':'粘り+5'):'獲得コイン ＋'+outcome.prize)+'</p>'+
      (outcome?.next?'<p>'+outcome.next+'が解放された！</p>':outcome?.champion&&stage.includes('世界大会')?'<p>世界の頂点に立った！<br>称号「世界の覇者」を獲得！</p>':'')+
      next(practice?'育成を続ける':cont?rounds[cont.round]+'へ':'バトルに戻る',()=>{back();if(cont)cupPreview(cont.tier)},'primary wide')+
      (practice||cont?'':btn(state.run?'育成をつづける':'新しく育てる',state.run?grow:()=>soilSelect(),'light wide'))+'</div>','center','',!practice)
  }})
}

if(!window.dangoAssets&&'serviceWorker'in navigator&&location.protocol!=='file:'){
  navigator.serviceWorker.register('./sw.js').catch(()=>toast('オフライン用のデータを取得できませんでした'))
}
home()
