import { viewer,legacyPatterns } from './mud.js'

// Two actual 3D surfaces, joined by a shower of ore. No save mutations
// happen in the animation; it is safe to skip or reload at any frame.
export function ceremony(app,parent,child,sound,done){
  const l=child.legacy
  app.innerHTML='<section class="rite"><div class="ritual-card"><span class="generation"></span><h2></h2><div class="turntable"><div class="stage"></div><canvas class="sand"></canvas></div><p></p><button>スキップ</button></div></section>'
  const label=app.querySelector('h2'),note=app.querySelector('p')
  const stage=app.querySelector('.stage'),sand=app.querySelector('.sand')
  app.querySelector('.generation').textContent='第 '+l.generation+' 代　継承'
  label.textContent=parent.name
  note.textContent=parent.wins+'勝 '+parent.losses+'敗の記憶を、次の団子へ。'
  let surface=viewer(stage,parent),raf,phase=0
  const ctx=sand.getContext('2d')
  sand.width=sand.height=740
  const palette=[parent.color,parent.color,'#ffe497','#fff2ba','#eba748','#996035',child.color]
  const grains=Array.from({length:1250},(_,i)=>{
    const y=Math.random()*2-1
    return {y,range:Math.sqrt(1-y*y),theta:Math.random()*Math.PI*2,
      speed:2+Math.random()*4,scatter:.19+Math.random(),size:1+Math.random()*4,
      color:palette[i%palette.length]}
  })
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches
  const start=performance.now()
  function tick(now){
    const t=(now-start)/1000
    if(t>.45&&phase===0){phase=1;sound.play('mix')}
    if(t>1.37&&phase===1){
      phase=2
      surface.destroy();stage.replaceChildren()
      surface=viewer(stage,child)
      label.textContent=legacyPatterns[l.stat]+'の模様が浮かんだ！'
      note.textContent=l.skill?'「'+l.skill+'」を受け継いだ！':'先代の得意な力をふたつ受け継いだ！'
    }
    if(t>2.05&&phase===2){phase=3;sound.play('rare')}
    if(t>3.05){done();return}
    const a=Math.min(1,Math.max(0,(t-.45)/1.85))
    const f=Math.sin(a*Math.PI)
    const reveal=Math.min(1,Math.abs(a-.5)*2.25)
    stage.style.opacity=still?1:reveal
    if(!still && f>0){
      ctx.clearRect(0,0,740,740)
      for(const g of grains){
        const r=182*g.range+f*g.scatter*130,theta=g.theta+g.speed*a
        const z=Math.cos(theta)
        const x=370+Math.sin(theta)*r,y=395+g.y*183*(1-f*.8)+f*(z*42+g.scatter*50)
        const d=g.size*(1+.45*z)
        ctx.fillStyle=g.color;ctx.globalAlpha=f*(.72+z*.27)
        ctx.fillRect(x,y,d,d)
      }
    }
    raf=requestAnimationFrame(tick)
  }
  app.querySelector('button').onclick=()=>done()
  raf=requestAnimationFrame(tick)
  return ()=>{cancelAnimationFrame(raf);surface.destroy()}
}
