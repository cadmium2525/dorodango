import {test} from 'node:test'
import assert from 'node:assert/strict'
import {circle,clods,drops,dryStep,grade,randomFor,roll,rub,squeeze} from '../src/mini/rules.js'
import {water} from '../src/mini/workshop.js'

test('each mix board has three clods and two stones with distinct grab areas',()=>{
  for(let seed=0;seed<100;seed++){
    const rand=()=>randomFor({seed,turn:7},0)
    const pieces=clods(rand())
    assert.deepEqual(pieces,clods(rand()))
    assert.equal(pieces.filter(p=>!p.stone).length,3)
    for(const a of pieces)for(const b of pieces)if(a!==b)assert(Math.hypot(a.x-b.x,a.y-b.y)>.23)
  }
  assert(grade(1,2)<grade(1,0))
  assert(grade(1,100)>=0)
})

test('water memory uses four positions and never repeats adjacent flashes',()=>{
  for(let i=0;i<100;i++){
    const sequence=drops(randomFor({seed:i,turn:4},1),5)
    assert.equal(sequence.length,5)
    assert(sequence.every((n,k)=>n>=0&&n<=3&&n!==sequence[k-1]))
  }
})

test('all three water sequences can be repeated without a new deadline during the demo',()=>{
  let now=0,deadline=0,result
  const flashes=[]
  const zone={dataset:{}},noop=()=>{}
  const game=water({
    zone,random:randomFor({seed:75,turn:3},1),clock:()=>now,
    node:(_,point)=>({dataset:{},classList:{toggle(c,on){if(c==='lit'&&on)flashes.push(point)}}}),
    sound:{play:noop},view:{pose:noop},end:q=>{result=q},
    limit:n=>{deadline=n},fx:noop,hand:noop,pop:noop,spray:noop,gauge:noop
  })
  // Play back the displayed locations without reading the hidden sequence.
  game.down({x:0,y:0})
  for(let i=3;i<=5;i++){
    assert.equal(zone.dataset.phase,'watch')
    assert.equal(deadline,0)
    for(let j=0;j<=i;j++){now+=1;game.tick()}
    assert.equal(zone.dataset.phase,'repeat')
    assert.equal(deadline,12)
    assert.equal(flashes.length,i)
    for(const point of flashes.splice(0))game.down(point)
  }
  assert.equal(result,1)
})

test('the squeeze sweet spot, early release and overpressure differ',()=>{
  assert.equal(squeeze(.58,.60,.08),1)
  assert(squeeze(.18,.60,.08)<squeeze(.45,.60,.08))
  assert(squeeze(1,.60,.08)<.25)
  assert(squeeze(.72,.60,.1)>squeeze(.72,.60,.08))
})

test('a circular stroke scores higher on the guide, and backtracking cancels progress',()=>{
  const a=circle(0,.31),b=circle(Math.PI/4,.31)
  const forward=roll(a,b,.31,.05)
  const backward=roll(b,a,.31,.05)
  assert.equal(forward.angle+backward.angle,0)
  assert.equal(forward.quality,1)
  assert(roll(a,b,.16,.05).quality<forward.quality)
  assert.equal(roll(a,{x:0,y:0},.31,.05).angle,0)
  assert.equal(roll(a,circle(Math.PI,.31),.31,.05).angle,0)
})

test('a polish stroke is measured only on the spot even at low event rates',()=>{
  const a={x:-.3,y:0},b={x:.3,y:0},m={x:0,y:0}
  assert.equal(rub(m,m,m,.1),0)
  assert.equal(rub(a,b,{x:0,y:.16},.1),0)
  const full=rub(a,b,m,.1)
  assert(Math.abs(full-.2)<.00001)
  assert(Math.abs(full-rub(a,m,m,.1)-rub(m,b,m,.1))<.00001)
})

test('sun and shade have opposite effects in all temperatures, staying in bounds',()=>{
  for(const temp of [19,24,28,34]){
    for(let i=0;i<14;i++){
      assert(dryStep(.5,1,i,.1,{temp})>.5)
      assert(dryStep(.5,-1,i,.1,{temp})<.5)
    }
    assert.equal(dryStep(1,1,0,1,{temp}),1)
    assert.equal(dryStep(0,-1,0,1,{temp}),0)
  }
})
