import test from 'node:test'
import assert from 'node:assert/strict'
import {newRun,train,choose,cupSeed,settleCup,skipBonus,trainingSteps,preview} from '../src/grow.js'
import {initial,complete} from '../src/career.js'

const reload = run => JSON.parse(JSON.stringify(run))
const win = {win:true,reason:'場外'}
const loss = {win:false,reason:'判定'}
function advance(run,stop) {
  for(let i=run.turn;i<stop;i++){
    train(run,i%6)
    assert.equal(run.turn,i+1)
    if(run.event)choose(run,1)
  }
  return run
}

test('a turn-six practice event resolves before the cup, even after reloading',()=>{
  const run=advance(newRun(0,null,[],10),5)
  train(run,5)
  assert.equal(run.event.practice,true)
  assert.equal(cupSeed(run),null)
  const saved=reload(run)
  choose(saved,0,true)
  const seed=cupSeed(saved)
  assert.ok(Number.isInteger(seed))
  const before=reload(run)
  settleCup(run,seed,win)
  train(run,0)
  assert.deepEqual(run,before)
  choose(run,0,false)
  assert.equal(cupSeed(run),seed)
  assert.equal(run.matches.length,0)
})

test('both brackets give one bonus command between rounds, leaving all 12 recipe slots intact',()=>{
  let run=newRun(0,null,[],42)
  const seeds=new Set()
  for(const index of [0,1]){
    const turn=index===0?6:12
    advance(run,turn)
    for(const round of [0,1,2]){
      const seed=cupSeed(run)
      assert.ok(Number.isInteger(seed))
      seeds.add(seed)
      const before=reload(run)
      train(run,3)
      settleCup(run,seed+1,win)
      assert.deepEqual(run,before)
      const gain=round<2?1:index===0?2:3
      const result=settleCup(run,seed,win)
      assert.equal(result.champion,round===2)
      assert.equal(result.gain,gain)
      assert.deepEqual(run.stats,before.stats.map(n=>Math.min(n+gain,100)))
      assert.equal(cupSeed(run),null)
      const saved=reload(run)
      settleCup(run,seed,win)
      assert.deepEqual(run,saved)
      run=saved
      if(round<2){
        const expected=preview(run,round)
        const stats=run.stats.slice()
        train(run,round)
        assert.deepEqual(run.stats,stats.map((v,i)=>v+expected.stats[i]))
        assert.equal(run.turn,turn)
        assert.equal(run.matches.at(-1).extra,round)
        assert.deepEqual(run.weather,before.weather)
        assert.deepEqual(run.seenEvents,before.seenEvents)
        const next=reload(run)
        settleCup(run,seed,win)
        assert.deepEqual(run,next)
      }else assert.equal(run.tour,undefined)
    }
  }
  assert.equal(seeds.size,6)
  assert.equal(run.matches.length,6)
  const cycle=[0,1,2,3,4,5]
  assert.deepEqual(run.history,[...cycle,...cycle])
  assert.deepEqual(trainingSteps(run).map(s=>s.action),[...cycle,0,1,...cycle,0,1])
})

test('a loss ends only the current cup and skipping a bonus leaves no command in history',()=>{
  const run=advance(newRun(0,null,[],45),6)
  settleCup(run,cupSeed(run),win)
  const stats=run.stats.slice()
  skipBonus(run)
  assert.equal(trainingSteps(run).length,6)
  assert.equal(settleCup(run,cupSeed(run),loss).gain,0)
  assert.deepEqual(run.stats,stats)
  advance(run,12)
  const s={...initial(),run}
  assert.equal(complete(s,'未完成'),undefined)
  settleCup(run,cupSeed(run),loss)
  const ball=complete(s,'完走')
  assert.deepEqual(ball.matches.map(m=>[m.index,m.round,m.win]),[[0,0,true],[0,1,false],[1,0,false]])
  assert.equal(trainingSteps(ball).length,12)
  assert.equal(ball.wins+ball.losses,0)
})

test('the last title grants capped gains and completion skills without advancing an exhibition cup',()=>{
  const run=advance(newRun(0,null,[],42),6)
  settleCup(run,cupSeed(run),loss)
  advance(run,12)
  const s={...initial(),run,series:{tier:0,round:1,id:1,seed:123}}
  const current=reload(s.series)
  for(let i=0;i<2;i++){
    settleCup(run,cupSeed(run),win)
    assert.equal(complete(s,'まだ試合中'),undefined)
    skipBonus(run)
  }
  run.skills=[]
  run.stats=[77,98,99,100,42]
  assert.deepEqual(settleCup(run,cupSeed(run),win).delta,[3,2,1,0,3])
  const ball=complete(s,'二冠への道')
  assert.deepEqual(ball.stats,[80,100,100,100,45])
  assert.ok(ball.skills.includes('鋼の外殻'))
  assert.deepEqual(s.series,current)
  assert.equal(s.wins+s.losses+s.record.length,0)
  assert.equal(s.coins,120)
})

test('old saves enter only future cups and already completed runs stay complete',()=>{
  const run=advance(newRun(0,null,[],1),6)
  delete run.tour
  delete run.matches
  assert.equal(trainingSteps(run).length,6)
  advance(run,12)
  assert.equal(run.tour.index,1)
  assert.deepEqual(run.matches,[])
  delete run.tour
  delete run.matches
  const ball=complete({...initial(),run},'旧作')
  assert.equal(trainingSteps(ball).length,12)
})
