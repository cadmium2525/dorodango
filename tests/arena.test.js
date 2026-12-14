import test from 'node:test';
import assert from 'node:assert/strict';
import { duel, forecast, lineup, plan, preset, preview, prepareArena, randomSeries, STEP, LIMIT, RIM, TACTICS } from '../src/arena/physics.js';

await prepareArena();
const player = Object.freeze({ seed: 1, stats: Object.freeze(Array(5).fill(55)), skills: Object.freeze([]) });
const cpu = { ...player, seed: 2 };
const straight = { angle: 0, power: 80, spin: 0 };

function fight(aim, seed, a = player, b = cpu) {
  const simulation = duel(a, b, aim, seed);
  const { state } = simulation;
  const impacts = [];
  const times = [];
  const skills = [];
  try {
    for (let frame = 0; frame <= LIMIT / STEP && !state.result; frame++) {
      const event = simulation.step();
      if (event?.skill) skills.push(event.skill);
      if (event?.type === 'impact') {
        times.push(state.t);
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
    return { result, impacts, skills, times };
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
  assert.equal(fight(rim, 19).result.reason, '場外');
  const save = fight(rim, 19, { ...player, skills: ['土俵際の粘り'] });
  assert.deepEqual(save.skills, ['土俵際の粘り']);
  const smash = { angle: -13, spin: -83, power: 47 };
  assert.equal(fight(smash, 0).result.reason, '破壊');
  const stand = fight(smash, 0, { ...player, skills: ['不屈の泥魂'] });
  assert.deepEqual(stand.skills, ['不屈の泥魂']);
  assert.ok(stand.impacts.some(pair => pair[0] === 1));
  assert.equal(fight({ angle: 7, spin: 41, power: 55 }, 32).result.reason, '判定');
});

test('a rematch keeps the opening fixed but swapping tactics can reverse the outcome', () => {
  const seed = 6, opening = plan(seed, cpu);
  const match = tactic => fight(preset(tactic, Math.sign(opening.star.x)), seed).result;
  const rush = match(0), cut = match(1);
  assert.equal(rush.tactic, '正面突破');
  assert.equal(cut.tactic, '横回転');
  assert.equal(rush.rivalTactic, TACTICS[opening.cpu.tactic].name);
  assert.equal(rush.rivalTactic, cut.rivalTactic);
  assert.notEqual(rush.win, cut.win);
  assert.ok(cut.highlight);
  assert.deepEqual(plan(cut.seed, cpu), opening);
  assert.deepEqual(cut, match(1));
});

test('the forecast shows both paths, predicts a first star and does not mutate the fighters', () => {
  const seed = 6, opening = plan(seed, cpu);
  const fighters = lineup(player, cpu), aim = preset(1, Math.sign(opening.star.x));
  const prediction = forecast(fighters, aim, opening);
  assert.equal(prediction.first, 0);
  assert.equal(fighters[0].spin, 0);
  const sim = duel(player, cpu, aim, seed);
  try {
    for (let i = 0; i < 20; i++) sim.step();
    sim.state.fighters.forEach((f, i) => {
      const point = prediction.paths[i][20];
      assert.ok(Math.hypot(point.x - f.x, point.z - f.z) < 0.001);
    });
    const charged = [];
    while (!sim.state.result) {
      const event = sim.step();
      if (event?.type === 'impact') {
        charged.push(event.charged);
        assert.ok(sim.state.fighters.every(f => !f.charged));
      }
    }
    assert.equal(charged[0], prediction.first);
    assert.equal(charged[1], -1);
    assert.equal(charged.filter(index => index !== -1).length, 2);
  } finally { sim.dispose(); }
});

test('the same angle, spin and power can still exploit different contact techniques', () => {
  const impacts = [0, 1, 2].map(tactic => fight({ ...straight, tactic }, 12345).impacts[0]);
  assert.equal(new Set(impacts.map(pair => pair.join(','))).size, 3);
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

function checkPace({ times, result }) {
  assert.ok(times.length && times[0] < 2.5, 'launch to first hit');
  const timeline = [...times, result.seconds];
  for (let i = 1; i < timeline.length; ++i) {
    assert.ok(timeline[i] - timeline[i - 1] < 4, 'extended gap between hits or before the verdict');
  }
}

test('stats past 100 keep strengthening the ball without breaking the collision model', () => {
  const at = n => ({ seed: 7, skills: [], stats: Array(5).fill(n) });
  const [base, huge] = [at(100), at(300)].map(ball => lineup(ball, cpu)[0]);
  // Shape and surface coefficients saturate: drag stays positive, restitution below 1.
  for (const key of ['r', 'drag', 'bounce']) assert.equal(huge[key], base[key]);
  assert.ok(huge.drag > 0 && huge.bounce < 1);
  // Strength keeps growing beyond the old maximum.
  for (const key of ['hard', 'mass', 'toughness', 'round']) assert.ok(huge[key] > base[key], key);
  assert.equal(lineup({ ...at(100), stats: [55, 55, 180, 55, 55], skills: ['奇跡の真球'] }, cpu)[0].round, 180);
  assert.deepEqual(preview(huge, straight), preview(base, straight));
  // A guard for every tactic stays positive, and the stronger ball still wins.
  const rand = randomSeries(4242);
  for (let i = 0; i < 18; ++i) {
    const tactic = i % 3;
    const big = { seed: 11 + i, skills: ['鏡面仕上げ', '奇跡の真球'], stats: Array.from({ length: 5 }, () => Math.floor(rand() * 220 + 100)) };
    const match = fight({ ...preset(tactic, i % 2 ? 1 : -1) }, rand() * 999999, big, i % 2 ? at(400) : cpu);
    checkPace(match);
    assert.ok(match.impacts.flat().every(Number.isFinite));
  }
  const strong = [0, 1, 2].map(t => fight(preset(t, 1), 9001 + t, at(250), cpu).result);
  assert.ok(strong.filter(r => r.win).length >= 2);
});

test('crossing orbits recover and touching balls separate before the verdict', () => {
  // Previously missed for 21 s straight, missed for 19.75 s after a hit,
  // and rolled together without separating for the last 7 s, respectively.
  checkPace(fight(preset(1, 1), 23311854,
    { seed: 285896, skills: ['土俵際の粘り'], stats: [52, 56, 100, 100, 40] },
    { seed: 544377, skills: ['鋼の外殻'], stats: [85, 28, 56, 37, 86] }));
  checkPace(fight({ angle: 3, power: 61, spin: -19, tactic: 1 }, 2304292922,
    { seed: 448345, skills: ['不屈の泥魂', '鏡面仕上げ'], stats: [27, 77, 69, 62, 78] },
    { seed: 931078, skills: ['鏡面仕上げ'], stats: [94, 88, 64, 83, 26] }));
  checkPace(fight(preset(2, -1), 4105988230,
    { seed: 203011, skills: ['土俵際の粘り'], stats: [74, 42, 81, 64, 91] },
    { seed: 344290, skills: ['ロケットスタート', '衝撃吸収', '鏡面仕上げ'], stats: [98, 67, 62, 79, 73] }));
});

test('varied releases and stats produce all finish types without indefinite orbits', () => {
  const rand = randomSeries(19733);
  const ball = () => ({ seed: Math.floor(rand() * 99999), skills: [], stats: Array.from({ length: 5 }, () => Math.floor(rand() * 55 + 29)) });
  const matches = Array.from({ length: 52 }, () => fight({
    angle: rand() * 48 - 24, power: 40 + 60 * rand(), spin: rand() * 200 - 100,
  }, rand() * 999999, ball(), ball()));
  matches.forEach(checkPace);
  const results = matches.map(m => m.result);
  assert.deepEqual(new Set(results.map(m => m.reason)), new Set(['破壊','場外','判定']));
  assert.ok(results.every(m => m.hits > 0));
  const mean = results.reduce((s, m) => s + m.seconds + Math.min(12, m.hits) * 0.33 + 1.25, 0) / results.length;
  assert.ok(mean > 15 && mean < 30);
});
