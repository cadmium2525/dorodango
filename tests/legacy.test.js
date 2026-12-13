import test from 'node:test'
import { loseTrainingCup } from './fixtures.js'
import assert from 'node:assert/strict'
import {initial,complete,record,daily,dailyResult,titles} from '../src/career.js'
import {newRun,train,choose} from '../src/grow.js'
import {status,lineage,playable,powder,heirName} from '../src/legacy.js'
import {prepareArena,plan,preset,duel} from '../src/arena/physics.js'

const reload=s=>JSON.parse(JSON.stringify(s))
function finish(s,name=''){
  while(s.run.turn<12){
    train(s.run,s.run.turn%6,.87)
    if(s.run.event)choose(s.run,0,true)
    loseTrainingCup(s.run)
  }
  return complete(s,name)
}
function first(){
  const s=initial()
  s.run=newRun(0,1,[],88)
  const b=finish(s,'龍星')
  b.wins=3
  s.recipes.push(b.id)
  return s
}
test('existing works can donate powder, abandoning releases them with all stats intact',()=>{
  const s=first(),original=reload(s)
  const b=s.shelf[0]
  assert.equal(status(s,b),'')
  const l=powder(b)
  assert.equal(l.generation,2)
  assert.equal(l.seed,88)
  assert.throws(()=>powder(b,'unlearned'))
  const plain=newRun(2,null,[],123)
  s.run=newRun(2,null,[],123,l)
  assert.equal(s.run.stats[l.stat]-plain.stats[l.stat],l.bonus)
  assert.equal(l.bonus,7+Math.floor(Math.max(...b.stats)/16))
  assert.deepEqual(s.run.skills,[l.skill])
  assert.notEqual(s.run.color,plain.color)
  assert.equal(status(s,b),'継承中')
  assert.equal(playable(s).length,0)
  const restored=reload(s)
  restored.run=null
  assert.deepEqual(restored,original)
})
test('only saving a successor retires its parent, three generations share the original signature',()=>{
  let s=first()
  const b=s.shelf[0], l=powder(b,null)
  s.run=newRun(2,3,[],45,l)
  assert.equal(s.run.stats[l.second],newRun(2,3).stats[l.second]+6)
  assert.deepEqual(s.run.skills,[])
  assert.equal(heirName(s),'龍星・2代目')
  assert.equal(complete(s,'premature'),undefined)
  assert(!b.successorId)
  s=reload(s)
  const child=finish(s)
  assert.equal(child.name,'龍星・2代目')
  assert.equal(status(s,s.shelf[0]),'先代')
  assert.equal(s.shelf[0].successorId,2)
  assert.deepEqual(s.recipes,[1])
  assert.deepEqual(playable(s),[child])
  s.run=newRun(0,null,[],600,powder(child))
  const third=finish(s)
  assert.equal(third.name,'龍星・3代目')
  assert.equal(third.legacy.seed,88)
  assert.equal(third.legacy.color,child.color)
  for(const node of s.shelf)assert.deepEqual(lineage(s,node),s.shelf)
  assert(titles(s).find(([name])=>name==='代々の匠')[1])
  s.run=newRun(0,null,[],45,l)
  assert.equal(finish(s),undefined)
  assert.equal(s.shelf.length,3)
})
test('a cup entry cannot be retired and a retired parent can be faced without mutating it',()=>{
  const s=first(),b=s.shelf[0]
  s.series={id:b.id,tier:0,round:1}
  assert.equal(status(s,b),'大会出場中')
  s.run=newRun(2,null,[],45,powder(b))
  assert.equal(finish(s),undefined)
  assert.equal(b.successorId,undefined)
  s.series=null
  const c=finish(s),base=reload(b)
  const play=win=>record(s,c,b,{win,reason:'判定'})
  assert.equal(play(false).prize,15)
  assert.equal(play(true).prize,160)
  assert.equal(play(true).prize,60)
  assert.equal(s.record[0].stage,'先代の記憶')
  assert.deepEqual(b,base)
})
test('daily loan match is repeatable without duplicate rewards or career mutations',()=>{
  const s=initial(),day=daily(new Date(2026,11,14,1))
  assert.deepEqual(day,daily(new Date(2026,11,14,23)))
  assert.equal(dailyResult(s,day.key,false),0)
  assert.equal(dailyResult(s,day.key,true),40)
  assert.equal(dailyResult(s,day.key,true),0)
  assert.equal(s.daily.tries,3)
  assert.equal(dailyResult(s,day.key+1,true),40)
  assert.equal(dailyResult(s,day.key,true),0)
  assert.equal(s.coins,80)
  assert.equal(s.wins+s.losses+s.shelf.length+s.record.length,0)
})
test('every daily puzzle has winning and losing presets for the identical rival shot',async()=>{
  await prepareArena()
  const seeds=new Set()
  for(let i=0;i<36;i++){
    const {player,opponent,seed}=daily(new Date(2026,0,i+1))
    seeds.add(seed)
    const direction=Math.sign(plan(seed,opponent).star.x)
    const results=[0,1,2].map(tactic=>{
      const match=duel(player,opponent,preset(tactic,direction),seed)
      while(!match.state.result)match.step()
      const win=match.state.result.win
      match.dispose()
      return win
    })
    assert(results.some(Boolean)&&!results.every(Boolean),'opening '+seed)
  }
  assert.equal(seeds.size,36)
})
