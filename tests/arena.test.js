import test from 'node:test';
import assert from 'node:assert/strict';
import { duel, lineup, preview, prepareArena, randomSeries, STEP, LIMIT, RIM } from '../src/arena/physics.js';

await prepareArena();
const player = Object.freeze({ seed: 1, stats: Object.freeze(Array(5).fill(55)), skills: Object.freeze([]) });
const cpu = { ...player, seed: 2 };
const straight = { angle: 0, power: 80, spin: 0 };

function fight(aim, seed, a = player, b = cpu) {
  const simulation = duel(a, b, aim, seed);
  const { state } = simulation;
  const impacts = [];
  const skills = [];
  try {
    for (let frame = 0; frame <= LIMIT / STEP && !state.result; frame++) {
      const event = simulation.step();
      if (event?.skill) skills.push(event.skill);
      if (event?.type === 'impact') {
        const [x, y] = state.fighters;
        assert.ok(Math.hypot(x.x - y.x, x.z - y.z) <= x.r + y.r + 0.22);
        impacts.push(state.fighters.map(f => f.hp));
      }
    }
    const { result } = state;
    assert.ok(result);
    assert.equal(result.hits, impacts.length);
    assert.equal(typeof result.win, 'boolean');
    assert.ok(result.seconds > 0 && result.seconds <= LIMIT);
    assert.ok(state.fighters.every(f => [f.x, f.z, f.hp].every(Number.isFinite)));
    if (result.reason === '場外') {
      const out = state.fighters[result.win ? 1 : 0];
      assert.ok(Math.hypot(out.x, out.z) >= RIM);
    } else if (result.reason === '破壊') {
      assert.ok(state.fighters[result.win ? 1 : 0].hp <= 0);
    } else {
      assert.equal(result.reason, '判定');
      assert.equal(result.seconds, LIMIT);
    }
    simulation.step();
    assert.equal(state.t, result.seconds);
    return { result, impacts, skills };
  } finally { simulation.dispose(); }
}

test('a fixed shot is repeatable and never changes the saved balls', () => {
  const first = fight(straight, 12345);
  assert.deepEqual(fight(straight, 12345), first);
  assert.ok(first.result.hits > 1);
  assert.deepEqual(player.stats, Array(5).fill(55));
  assert.notDeepEqual(fight({ ...straight, angle: 10 }, 12345).impacts, first.impacts);
});

test('the trajectory guide uses the real launch speed, angle and spin', () => {
  const p = lineup(player, cpu)[0];
  const start = { ...p };
  const aim = { angle: -8, power: 74, spin: 65 };
  const path = preview(p, aim);
  assert.deepEqual(p, start);
  assert.ok(path.at(-1).x < 0);
  assert.ok(preview(p, { ...aim, spin: -65 }).at(-1).x < path.at(-1).x);
  assert.ok(preview(p, { ...aim, power: 100 }).at(-1).z < path.at(-1).z);
  const simulation = duel(player, cpu, aim, 555);
  try {
    for (let step = 0; step < 20; ++step) simulation.step();
    const q = simulation.state.fighters[0];
    assert.ok(Math.hypot(q.x - path[4].x, q.z - path[4].z) < 0.001);
  } finally { simulation.dispose(); }
});

test('rim defence and shatter resistance trigger only once per match', () => {
  const rim = { angle: -5, spin: -54, power: 81 };
  assert.equal(fight(rim, 323741).result.reason, '場外');
  const save = fight(rim, 323741, { ...player, skills: ['土俵際の粘り'] });
  assert.deepEqual(save.skills, ['土俵際の粘り']);
  const smash = { angle: -13, spin: -83, power: 47 };
  assert.equal(fight(smash, 0).result.reason, '破壊');
  const stand = fight(smash, 0, { ...player, skills: ['不屈の泥魂'] });
  assert.deepEqual(stand.skills, ['不屈の泥魂']);
  assert.ok(stand.impacts.some(pair => pair[0] === 1));
  assert.equal(fight({ angle: 7, spin: 41, power: 55 }, 17039).result.reason, '判定');
});

test('passive skills and permanent training damage affect the collision model', () => {
  const skill = name => ({ ...player, skills: [name] });
  const p = lineup(player, cpu)[0];
  assert.ok(lineup(skill('鋼の外殻'), cpu)[0].hard > p.hard);
  assert.equal(lineup(skill('奇跡の真球'), cpu)[0].round, 100);
  assert.ok(lineup(skill('衝撃吸収'), cpu)[0].toughness > p.toughness);
  assert.ok(lineup(skill('鏡面仕上げ'), cpu)[0].drag < p.drag);
  assert.ok(lineup({ ...player, cracks: 20 }, cpu)[0].toughness < p.toughness);
  const rocket = lineup(skill('ロケットスタート'), cpu)[0];
  assert.ok(preview(rocket, straight).at(-1).z < preview(p, straight).at(-1).z);
  const heavy = { ...cpu, stats: [55, 80, 55, 55, 55] };
  const boosted = fight(straight, 11, skill('ジャイアントキラー'), heavy).impacts[0][1];
  assert.ok(boosted < fight(straight, 11, player, heavy).impacts[0][1]);
});

test('varied releases and stats produce all finish types without indefinite orbits', () => {
  const rand = randomSeries(19733);
  const ball = () => ({ seed: Math.floor(rand() * 99999), skills: [], stats: Array.from({ length: 5 }, () => Math.floor(rand() * 55 + 29)) });
  const results = Array.from({ length: 52 }, () => fight({
    angle: rand() * 48 - 24, power: 40 + 60 * rand(), spin: rand() * 200 - 100,
  }, rand() * 999999, ball(), ball()).result);
  assert.deepEqual(new Set(results.map(m => m.reason)), new Set(['破壊','場外','判定']));
  assert.ok(results.every(m => m.hits > 0));
  const mean = results.reduce((s, m) => s + m.seconds + Math.min(12, m.hits) * 0.33 + 1.25, 0) / results.length;
  assert.ok(mean > 15 && mean < 30);
});
