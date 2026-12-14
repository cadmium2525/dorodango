import test from 'node:test'
import { loseTrainingCup } from './fixtures.js'
import assert from 'node:assert/strict'
import { actions, choose, evaluate, newRun, preview, rankForScore, skills, soils, tools, train } from '../src/grow.js'

const recipe = [0,0,1,2,2,3,3,5,4,4,1,2]
const reload = run => JSON.parse(JSON.stringify(run))

function play(run, commands=recipe, quality=0.7) {
  while (run.turn < 12) {
    train(run,commands[run.turn % commands.length],quality)
    if (run.event) choose(run,0,true)
    loseTrainingCup(run)
  }
  return run
}

test('initial selection, 2:1 blending and owned tools are isolated from subsequent inventory changes', () => {
  assert.equal(soils.filter(s => s.unlock === 0).length,3)
  const owned = [0,1]
  const run = newRun(1,0,owned,42)
  owned.push(3)
  assert.deepEqual(run.owned,[0,1])
  assert.deepEqual(run.stats,soils[1].stats.map((s,i) => Math.round((s*2+soils[0].stats[i])/3)))
  assert.notEqual(run.color,newRun(0,null,[],42).color)
  assert.notEqual(run.color,newRun(1,null,[],42).color)
  assert.deepEqual(newRun(1,null,[],42).stats,soils[1].stats)
})

test('previews do not mutate state, match the 70% action result, and include the correct equipment', () => {
  for (const action of actions.keys()) {
    const run = newRun(0,null,[],17)
    const before = reload(run)
    const delta = preview(run,action)
    const boost = preview(newRun(0,null,[action],17),action)
    assert.deepEqual(run,before)
    assert.ok(boost.stats.some((n,i) => n > delta.stats[i]),tools[action].name)
    train(run,action,0.7)
    assert.deepEqual(run.history,[action])
    assert.deepEqual(run.stats,before.stats.map((n,i) => n+delta.stats[i]))
    for (const key of ['water','dryness','cracks']) assert.equal(run[key],before[key]+delta[key])
  }
})

test('weather and moisture change the tradeoffs of training and repeated actions lose effectiveness', () => {
  const run = newRun(0,null,[],77)
  run.weather = {name:'快晴',temp:34,humidity:32}
  const sun = preview(run,5)
  run.weather = {name:'小雨',temp:20,humidity:88}
  const rain = preview(run,5)
  assert.ok(sun.water < rain.water && sun.dryness > rain.dryness)
  run.water = 10
  assert.ok(preview(run,5).cracks > 0)
  assert.ok(preview(run,2).stats[4] < 0)
  run.cracks = 24
  const repair = preview(run,1)
  assert.ok(repair.cracks < 0 && repair.water > 0)
  const wetGloss = preview(run,4).stats[3]
  run.water = 30
  run.dryness = 40
  assert.ok(preview(run,4).stats[3] > wetGloss)
  const shape = preview(run,3)
  run.history = [3,3]
  assert.ok(preview(run,3).stats[2] < shape.stats[2])
})

test('pending events survive JSON saves, prevent a second command and resolve exactly once', () => {
  const run = newRun(2,1,[2,4],59)
  for (let i=0; i<3 && !run.event; i++) train(run,2,0.8)
  assert.ok(run.event)
  const saved = reload(run)
  train(run,4,1)
  choose(run,23)
  assert.deepEqual(run,saved)
  choose(run,1)
  choose(run,0)
  choose(saved,1)
  assert.deepEqual(run,saved)
  assert.equal(run.event,null)
  assert.deepEqual(play(run),play(saved))
  const finished = reload(run)
  train(run,3,1)
  assert.deepEqual(run,finished)
})

test('a practice win, loss and declined challenge have separate, non-destructive results', () => {
  let practice
  for (let seed=0; seed<100 && !practice; seed++) {
    const run = newRun(0,null,[],seed)
    for (let turn=0; turn<3; turn++) {
      train(run,0,0.4)
      if (run.event?.practice) { practice = run; break }
      if (run.event) choose(run,1)
    }
  }
  assert.ok(practice)
  const win = reload(practice), loss = reload(practice), declined = reload(practice)
  choose(win,0,true)
  choose(loss,0,false)
  choose(declined,1)
  assert.ok(win.skills.includes('ロケットスタート'))
  assert.equal(loss.stats[4],practice.stats[4]+5)
  assert.equal(declined.stats[2],practice.stats[2]+6)
  for (const run of [win,loss,declined]) {
    assert.equal(run.turn,practice.turn)
    assert.equal(run.event,null)
    assert.equal(play(run).turn,12)
  }
})

test('seeded runs keep all resources in bounds and make every event, skill and rare pattern reachable', () => {
  const stories = new Set(), earned = new Set(), variants = new Set()
  const plans = [recipe,[4,4,4,1,5],[5,5,1,5,0],[2,2,3,3,5,1],[0,1,2,3,4,5]]
  for (let seed=0; seed<512; seed++) {
    const plan = plans[seed % plans.length]
    const run = newRun(seed%soils.length,(seed+1)%soils.length,[seed%tools.length],seed)
    for (let turn=0; turn<12; turn++) {
      train(run,plan[turn % plan.length],(seed%11)/10)
      if (run.event) {
        stories.add(run.event.title)
        choose(run,(turn+seed)%2,true)
      }
      loseTrainingCup(run)
      for (const n of run.stats) assert.ok(Number.isInteger(n) && n >= 0)
      for (const n of [run.water,run.dryness,run.cracks]) {
        assert.ok(Number.isInteger(n) && n >= 0 && n <= 100)
      }
      assert.match(run.color,/^#[\da-f]{6}$/)
    }
    assert.equal(run.turn,12)
    assert.equal(run.history.length,12)
    assert.ok(run.seenEvents.length >= 3 && run.seenEvents.length <= 4)
    assert.equal(new Set(run.seenEvents).size,run.seenEvents.length)
    assert.equal(new Set(run.skills).size,run.skills.length)
    run.skills.forEach(name => earned.add(name))
    if (run.pattern) variants.add(run.pattern)
    const { score,rank } = evaluate(run)
    assert.ok(score >= 0 && score <= 100)
    assert.equal(rank,rankForScore(score))
  }
  assert.equal(stories.size,7)
  assert.deepEqual(earned,new Set(skills.map(skill=>skill.name)))
  assert.equal(variants.size,4)
})

test('stats keep growing past 100 while water, dryness, cracks and the score stay within 0-100', () => {
  const run = newRun(4,null,[3,4],3)
  run.stats = [60,60,99,140,60]
  const shine = preview(run,4,1)
  assert.ok(shine.stats[3] > 0)
  train(run,4,1)
  assert.equal(run.stats[3],140+shine.stats[3])
  train(run,3,1)
  assert.ok(run.stats[2] > 100)
  run.stats = [400,400,400,400,400]
  run.cracks = 0
  assert.deepEqual(evaluate(run),{rank:'SS',score:100})
  play(run,[1,5,0])
  assert.ok(run.stats.some(n => n > 100))
  for (const n of [run.water,run.dryness,run.cracks]) assert.ok(n >= 0 && n <= 100)
})

test('well-executed balanced training beats poor inputs and grinding a single command over 100 seeds', () => {
  const mean = (plan,q) => Array.from({length:100},(_,i) =>
    evaluate(play(newRun(0,null,[],i),plan,q)).score).reduce((sum,n) => sum+n,0)/100
  const normal = mean(recipe,0.7)
  assert.ok(normal > mean(recipe,0)+8)
  assert.ok(mean(recipe,1) > normal)
  for (const i of actions.keys()) assert.ok(normal > mean([i],0.7),actions[i].name)
  assert.equal(rankForScore(100),'SS')
})
