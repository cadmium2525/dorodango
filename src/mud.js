import * as THREE from 'three'

// One seed follows a ball from the park to the shelf and arena.
function surface(ball, finish) {
  let seed=ball.seed|0
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const n=512, canvas=document.createElement('canvas')
  canvas.width=n*2;canvas.height=n
  const c=canvas.getContext('2d')
  c.fillStyle=ball.color
  c.fillRect(0,0,n*2,n)
  const pixels=c.getImageData(0,0,2*n,n), a=pixels.data
  const layers=[8,16,32,64,128,256].map(w=>({w,p:Float32Array.from({length:w*w*2},()=>random()-.5)}))
  for(let y=0;y<n;y++) for(let x=0;x<2*n;x++){
    const k=(y*n*2+x)*4
    let total=0
    for (const {w,p} of layers){
      const u=x*w/n,v=y*w/n,i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j
      const m=(i+1)%(w*2),r=(j+1)%w
      total+=(p[j*w*2+i]*(1-s)+p[j*w*2+m]*s)*(1-t)+(p[r*w*2+i]*(1-s)+p[r*w*2+m]*s)*t
    }
    const grit=(random()-.5)*(62-32*finish)+total*(29-10*finish)
    const line=ball.pattern && Math.sin(y/20+4*Math.sin(x*Math.PI/256)+total*.7)>0.88
    for(let z=0;z<3;z++) a[k+z]+=grit+(line?[62,42,17][z]:0)
  }
  c.putImageData(pixels,0,0)
  for(let i=0;i<4900;i++){
    c.fillStyle=random()<.55?'#29150799':(ball.pattern?'#ffe764ed':'#ffe6bcaa')
    c.beginPath();c.arc(random()*2*n,random()*n,(.4+1.65*random()**4)*(1.22-.62*finish),0,7);c.fill()
  }
  for(let i=0;i<Math.floor((ball.cracks||0)/5);i++){
    let x=random()*2*n,y=90+random()*(n-180), angle=random()*6
    c.beginPath();c.moveTo(x,y)
    for(let j=0;j<13;j++){
      angle+=random()*1.9-.95
      x+=Math.cos(angle)*9;y+=Math.sin(angle)*9
      c.lineTo(x,y)
    }
    c.strokeStyle='#251409de';c.lineWidth=2.1;c.stroke()
  }
  const map=new THREE.CanvasTexture(canvas)
  map.colorSpace=THREE.SRGBColorSpace;map.wrapS=THREE.RepeatWrapping
  return map
}

export function createMud(ball){
  const group=new THREE.Group()
  const [,weight,round,shine]=ball.stats
  const smooth=Math.min(1,.0098*shine)
  const grain=surface(ball,smooth)
  const mat=new THREE.MeshStandardMaterial({
    map:grain, bumpMap:grain, bumpScale:.002+(.024*(1-smooth)**2),
    metalness:ball.pattern?.16:.025, roughness:Math.max(.21,.86-smooth*.73-(ball.water||0)*.001)
  })
  const geo=new THREE.SphereGeometry(1,96,64)
  const v=geo.attributes.position, p=ball.seed%40, irregular=(1-round*.0099)**2
  for(let i=0;i<v.count;i++){
    const x=v.getX(i), y=v.getY(i), z=v.getZ(i)
    const r=1+irregular*(Math.sin(5*x+p)*Math.cos(y*6.4)*Math.sin(7*z+1)*.17+
      Math.cos(x*17+z*3)*Math.sin(19*y+p)*.045+Math.cos(x*53+y*63+z*33)*.012)
    v.setXYZ(i,x*r,y*r*(1-irregular*.13),z*r)
  }
  geo.computeVertexNormals()
  const mesh=new THREE.Mesh(geo,mat)
  mesh.castShadow=true;mesh.receiveShadow=true
  group.add(mesh)
  return group
}

let renderer
function disposeBall(ball){
  ball.traverse(node=>{node.geometry?.dispose();node.material?.map?.dispose();node.material?.dispose()})
}

export function viewer(host,ball) {
  const [,,round,gloss]=ball.stats
  const scale=.76+ball.stats[1]*.0034
  let mesh,scene,camera,fallback
  let force=0,rx=-.1,ry=0,dx=0,dy=0,spin=0,dirty=true,drag,raf
  const shadow=document.createElement('div')
  shadow.className='ground';shadow.style.width=scale*41+'%'
  host.prepend(shadow)
  try{
    if(!renderer){
      const canvas=document.createElement('canvas')
      const context=canvas.getContext('webgl2',{alpha:true,antialias:true})
      if(!context)throw Error()
      renderer=new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true})
      renderer.setPixelRatio(Math.min(devicePixelRatio,2))
      canvas.addEventListener('webglcontextrestored',()=>{renderer.resetState()})
    }
    host.append(renderer.domElement)
    scene=new THREE.Scene()
    camera=new THREE.OrthographicCamera(-2,2,1.25,-1.25,.1,20)
    camera.position.set(0,0,5)
    const ambient=new THREE.HemisphereLight(0xe5f5ff,0xe29556,1.45)
    const sun=new THREE.DirectionalLight(0xfff8e2,3.25)
    sun.position.set(-4,5,3.6)
    const rim=new THREE.DirectionalLight(0xffdf93,4.4)
    rim.position.set(3,3,-3)
    scene.add(ambient,sun,rim)
    mesh=createMud(ball)
    scene.add(mesh)
  }catch{
    fallback=document.createElement('div')
    fallback.className='pebble fallback'
    fallback.style.setProperty('--color',ball.color)
    fallback.style.borderRadius=round<35?'42% 55% 46% 52%':'50%'
    host.append(fallback)
  }
  function resize(){
    const w=host.clientWidth,h=host.clientHeight
    if(!w||!h)return
    const dim=Math.min(h,w*.9)
    shadow.style.width=dim*.83*scale+'px'
    if(fallback) fallback.style.width=dim*.8+'px'
    else{
      const x=1.24*w/dim,y=1.24*h/dim
      Object.assign(camera,{left:-x,right:x,top:y,bottom:-y})
      camera.updateProjectionMatrix()
      renderer.setSize(w,h)
    }
    dirty=true
  }
  const observer=new ResizeObserver(resize); observer.observe(host);resize()
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches
  const frame=()=>{
    raf=requestAnimationFrame(frame)
    if(document.hidden||(!dirty&&still))return
    dirty=false
    ry+=spin+(still?0:.003);spin*=.936
    if(mesh){
      mesh.rotation.set(rx,ry,.04)
      mesh.position.set(dx,dy-.81*(1-scale),0)
      mesh.scale.set(scale*(1-force*.095),scale*(1+force*.065),scale)
      renderer.render(scene,camera)
    }else fallback.style.transform='translate(-50%,-50%) rotate('+ry+'rad) scale('+scale*(1-force*.09)+','+scale+')'
  }
  frame()
  const rotate=(x,y)=>{ry+=x*.013;rx+=y*.013;spin=x*.0006;dirty=true}
  if(!host.classList.contains('playzone')){
    host.onpointerdown=e=>{drag=e;host.setPointerCapture(e.pointerId)}
    host.onpointermove=e=>{if(drag){rotate(e.clientX-drag.clientX,e.clientY-drag.clientY);drag=e}}
    host.onpointerup=host.onpointercancel=()=>{drag=null}
  }
  return {
    rotate,
    pose(x=0,y=0,press=0,finish=0){
      dx=x;dy=y;force=press;dirty=true
      if(mesh) mesh.children[0].material.roughness=Math.max(.2,.83-.0072*gloss-finish*.34)
    },
    destroy(){
      cancelAnimationFrame(raf);observer.disconnect()
      if(mesh){disposeBall(mesh);renderer.renderLists.dispose();renderer.domElement.remove()}
    }
  }
}
