import test from 'node:test'
import { loseTrainingCup } from './fixtures.js'
import assert from 'node:assert/strict'
import { choose, evaluate, newRun, skills, soils, tools, train } from '../src/grow.js'
import { complete, cpu, cups, initial, record, rounds, strongest, titles } from '../src/career.js'

const plan = [0,0,1,2,2,3,3,5,4,4,1,2]
const restore = state => JSON.parse(JSON.stringify(state))
const unlocked = state => titles(state).filter(([,earned]) => earned).map(([name]) => name)
const win = { win:true, reason:'場外' }
const loss = { win:false, reason:'破壊' }

function grow(state, seed=88, soil=0, second=1, quality=0.7) {
  state.run = newRun(soil,second,state.owned,seed)
  state.run.guide = [...plan]
  for (const action of plan) {
    train(state.run,action,quality)
    if (state.run.event) choose(state.run,0,true)
    loseTrainingCup(state.run)
  }
  return state.run
}

function enter(state, tier) {
  state.series = { tier,round:0,id:state.selected }
}

function compete(state, result) {
  const { tier,round,id } = state.series
  const player = state.shelf.find(b => b.id === id)
  return record(state,player,cpu(cups[tier].level,tier,round),result,true)
}

test('a run can be saved once at turn 12 with its name, rank and actual command history', () => {
  const state = initial()
  assert.deepEqual(unlocked(state),['見習い職人'])
  assert.equal(complete(state,'未着手'),undefined)
  state.run = newRun(0,null,[],3)
  train(state.run,1,1)
  const pending = restore(state)
  assert.equal(complete(state,'未完成'),undefined)
  assert.deepEqual(state,pending)

  const run = grow(state)
  const ball = complete(state,'  星のかけら  ')
  assert.equal(ball.name,'星のかけら')
  assert.equal(ball.id,1)
  assert.equal(ball.rank,evaluate(run).rank)
  assert.equal(ball.score,evaluate(run).score)
  assert.deepEqual(ball.history,plan)
  assert.deepEqual(ball.stats,run.stats)
  assert.equal(ball.pattern,'金砂')
  assert.ok(!('guide' in ball))
  assert.equal(state.run,null)
  assert.equal(state.selected,ball.id)
  assert.equal(state.coins,120)
  assert.ok(unlocked(state).includes('泥団子職人'))
  assert.ok(unlocked(state).includes('奇跡の職人'))
  assert.equal(complete(state,'重複'),undefined)
  assert.equal(state.coins,120)
  assert.deepEqual(state.shelf,[ball])
  assert.deepEqual(initial().shelf,[])
})

test('four CPU cups progress from the park to the world final across save/reload boundaries', () => {
  let state = initial()
  grow(state)
  const original = restore(complete(state,'挑戦者'))
  const accolades = ['公園のエース','街のチャンピオン','日本一の泥魂','世界の覇者']
  const opponents = new Set()
  let coins = 120
  for (const [tier,cup] of cups.entries()) {
    assert.equal(state.open,tier)
    assert.ok(!unlocked(state).includes(accolades[tier]))
    enter(state,tier)
    for (const [round,label] of rounds.entries()) {
      state = restore(state)
      const final = round === rounds.length - 1
      const opponent = cpu(cup.level,tier,round)
      opponents.add(opponent.name)
      assert.ok(opponent.stats.every(v => Number.isInteger(v) && v >= 0 && v <= 100))
      assert.ok(opponent.skills.every(name => skills.some(skill => skill.name === name)))
      assert.equal(opponent.score,evaluate(opponent).score)
      const report = compete(state,win)
      assert.equal(report.stage,cup.name+' '+label)
      assert.equal(report.champion,final)
      assert.equal(report.next,final ? cups[tier+1]?.name ?? null : null)
      const prize = 60 + (final ? (tier+1)*100 : 0)
      coins += prize
      assert.equal(report.prize,prize)
      assert.equal(state.coins,coins)
      assert.equal(state.open,Math.min(3,tier+(final ? 1 : 0)))
      assert.equal(state.crowns[tier],final ? 1 : 0)
      assert.equal(unlocked(state).includes(accolades[tier]),final)
      if (final) assert.equal(state.series,null)
      else assert.equal(state.series.round,round+1)
      const log = state.record[0]
      assert.equal(log.id,original.id)
      assert.equal(log.who,opponent.name)
      assert.equal(log.stage,report.stage)
      assert.equal(log.win,true)
      assert.equal(log.reason,win.reason)
    }
  }
  assert.equal(opponents.size,12)
  assert.equal(state.wins,12)
  assert.equal(state.losses,0)
  assert.equal(state.record.length,12)
  assert.deepEqual(state.crowns,[1,1,1,1])
  assert.deepEqual(state.shelf,[{...original,wins:12}])
})

test('a loss ends a cup without destroying the ball and replaying a cleared cup cannot skip a tier', () => {
  const state = initial()
  grow(state)
  const original = restore(complete(state,'不死鳥'))
  enter(state,0)
  compete(state,win)
  compete(state,win)
  const result = compete(state,loss)
  assert.deepEqual(result,{prize:15,champion:false,next:null,stage:'公園大会 決勝'})
  assert.equal(state.series,null)
  assert.equal(state.open,0)
  assert.equal(state.losses,1)
  assert.equal(state.coins,120+120+15)
  assert.deepEqual(state.crowns,[0,0,0,0])
  assert.deepEqual(state.shelf,[{...original,wins:2,losses:1}])
  assert.ok(!unlocked(state).includes('公園のエース'))
  for (let n=0; n<2; n++) {
    enter(state,0)
    compete(state,win)
    compete(state,win)
    assert.equal(compete(state,win).next,n===0 ? '地区大会' : null)
  }
  assert.equal(state.open,1)
  assert.deepEqual(state.crowns,[2,0,0,0])
})

test('the strongest past ball excludes the active ball and only the player records a free match', () => {
  const state = initial()
  assert.equal(strongest(state),undefined)
  grow(state)
  const first = complete(state,'初代')
  assert.equal(strongest(state,first.id),undefined)
  grow(state)
  const second = complete(state,'  ')
  assert.equal(second.name,'泥団子 2')
  assert.equal(second.score,first.score)
  const untouched = restore(first)
  const report = record(state,second,first,win)
  assert.deepEqual(report,{prize:60,champion:false,next:null,stage:'自由対戦'})
  assert.deepEqual(first,untouched)
  assert.equal(second.wins,1)
  assert.equal(state.wins,1)
  grow(state,45,0,null,0)
  const third = complete(state,'三代目')
  assert.ok(third.score < first.score)
  assert.equal(strongest(state,third.id),second)
  assert.equal(strongest(state,second.id),first)
  assert.deepEqual(state.shelf.map(b=>b.id),[1,2,3])
  const former = restore(second)
  enter(state,0)
  const bracket = restore(state.series)
  record(state,third,second,loss)
  assert.deepEqual(state.series,bracket)
  assert.deepEqual(second,former)
  assert.equal(third.losses,1)
  assert.equal(state.losses,1)
  assert.equal(state.record[0].who,second.name)
  assert.equal(state.record[1].who,first.name)
  assert.equal(state.coins,3*120 + 60 + 15)
})

test('all locations unlock before the rare-soil SS title, while older works remain intact', () => {
  const state = initial()
  const lastUnlock = Math.max(...soils.map(s=>s.unlock))
  const total = tools.reduce((sum,tool) => sum + tool.price,0)
  const required = Math.max(lastUnlock,Math.ceil(total/120))
  for (let i=0; i<required; i++) {
    assert.equal(unlocked(state).includes('土の探究者'),state.shelf.length >= lastUnlock)
    grow(state,state.shelf.length)
    complete(state,'')
  }
  assert.ok(state.coins >= total)
  assert.ok(unlocked(state).includes('土の探究者'))
  assert.ok(!unlocked(state).includes('伝説の名人'))
  const collection = restore(state.shelf)
  state.coins -= total
  state.owned = tools.map((_,i) => i)
  grow(state,7,7,null,1)
  const best = complete(state,'雲母の星')
  assert.equal(best.rank,'SS')
  assert.ok(unlocked(state).includes('伝説の名人'))
  assert.deepEqual(state.shelf.slice(0,-1),collection)
  assert.equal(strongest(state),best)
})

test('finishing a second work from a recipe does not replace the active cup entrant', () => {
  const state = initial()
  grow(state)
  const original = complete(state,'初代')
  state.recipes.push(original.id)
  enter(state,0)
  compete(state,win)
  state.run = newRun(original.soil,original.second,state.owned,20)
  state.run.guide = [...original.history]
  for (const action of state.run.guide) {
    train(state.run,action,1)
    if (state.run.event) choose(state.run,1)
    loseTrainingCup(state.run)
  }
  const fresh = complete(state,'二代目')
  const saved = restore(state)
  assert.equal(saved.selected,fresh.id)
  assert.equal(saved.series.id,original.id)
  assert.equal(saved.series.round,1)
  assert.deepEqual(saved.recipes,[original.id])
  compete(saved,win)
  compete(saved,win)
  assert.equal(saved.crowns[0],1)
  assert.equal(saved.shelf[0].wins,3)
  assert.deepEqual(saved.shelf[1],fresh)
  assert.ok(saved.record.every(r => r.id === original.id))
})

test('only the last 100 matches are kept, while lifetime win titles and per-ball totals persist', () => {
  const state = initial()
  grow(state)
  const player = complete(state,'百勝丸')
  const opponent = cpu(45,0,0,'練習相手')
  record(state,player,opponent,loss)
  for (let i=0; i<99; i++) record(state,player,opponent,win)
  assert.equal(state.record.length,100)
  assert.equal(state.record.at(-1).win,false)
  assert.ok(!unlocked(state).includes('百戦錬磨'))
  record(state,player,opponent,win)
  const saved = restore(state)
  assert.ok(unlocked(saved).includes('百戦錬磨'))
  assert.equal(saved.record.length,100)
  assert.ok(saved.record.every(r => r.win))
  assert.equal(saved.wins,100)
  assert.equal(saved.losses,1)
  assert.equal(saved.shelf[0].wins,100)
  assert.equal(saved.shelf[0].losses,1)
  assert.equal(saved.coins,120+15+60*100)
})
