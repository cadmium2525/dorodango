import RAPIER from '@dimforge/rapier3d-compat';

export const RIM = 5;
export const STEP = 1 / 100;
export const LIMIT = 21;
export const START = 3.12;
export const TACTICS = [
  { name: '正面突破', hint: '硬度と重量を活かして横回転の相手に正面から突撃', angle: 5, power: 94, spin: 30 },
  { name: '横回転', hint: '光沢と真球度で遅い相手を横から削る。正面に弱い', angle: 17, power: 75, spin: 86 },
  { name: '受け流し', hint: '勢いを60％まで抑え、粘りで正面の強打を吸収', angle: 13, power: 60, spin: -22 },
];
export const SUPER_AT = 10;
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
// Stats have no upper limit. Size, launch speed, wobble, drag, restitution and
// the deflection guard saturate at 100, the old maximum. This keeps drag positive,
// restitution below 1 and the ball inside the ring. Mass, hardness, toughness
// and attack keep growing.
const tuned = v => Math.min(v, 100);
let ready;
export function prepareArena() {
  return ready ??= RAPIER.init();
}

export function randomSeries(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function fighter(ball, index) {
  const [hard, weight, sphere, gloss, tenacity] = ball.stats;
  const skill = s => ball.skills.includes(s);
  return {
    index, ball, skill,
    hard: hard + (skill('鋼の外殻') ? 20 : 0),
    r: 0.50 + tuned(weight) * 0.0025,
    mass: 1 + weight * 0.008,
    round: skill('奇跡の真球') ? Math.max(100, sphere) : sphere,
    drag: (0.025 - 0.00021 * tuned(gloss)) * (skill('鏡面仕上げ') ? 0.48 : 1),
    // A smooth shell deflects impacts while unrepaired fissures concentrate stress.
    toughness: (0.78 + 0.0044 * tenacity) * (skill('衝撃吸収') ? 1.13 : 1)
      * (0.79 + gloss * 0.0038) * (1 - (ball.cracks || 0) * 0.003),
    bounce: 0.935 + 0.00056 * tuned(gloss),
    x: 0, z: index === 0 ? START : -START, hp: 100,
    vx: 0, vz: 0, spin: 0, saved: false, stood: false,
    wobble: Math.PI * 2 * randomSeries(ball.seed)(),
  };
}

export function lineup(player, opponent) {
  return [fighter(player, 0), fighter(opponent, 1)];
}

// The CPU commits to a shot before the player aims. The same numbers drive
// both the prediction and Rapier, including after a rematch.
export function preset(tactic, direction) {
  const { angle, power, spin } = TACTICS[tactic];
  return { tactic, angle: angle * direction, power, spin: spin * direction };
}
export function plan(seed, opponent) {
  const rand = randomSeries(seed);
  // Discard correlated low-index LCG draws for neighbouring match seeds.
  rand(); rand();
  const [hard, weight, round, shine, grit] = opponent.stats;
  const strengths = [(hard + weight) / 2, (round + shine) / 2, grit];
  const mode = rand() < 0.36 ? strengths.indexOf(Math.max(...strengths)) : Math.floor(rand() * 3);
  const star = { x: (rand() < 0.5 ? -1 : 1) * (1.13 + rand() * 0.55), z: rand() * 0.54 - 0.27 };
  const cpu = preset(mode, Math.sign(star.x) * (rand() < 0.69 ? -1 : 1));
  cpu.angle += Math.round((rand() - 0.5) * 12);
  cpu.power += Math.round((rand() - 0.5) * 10);
  cpu.spin += Math.round((rand() - 0.5) * 26);
  return { cpu, star };
}

function release(p, aim) {
  const angle = aim.angle * Math.PI / 180;
  const speed = (3.4 + aim.power * 0.025) * (0.89 + tuned(p.round) * 0.002)
    * (p.skill('ロケットスタート') ? 1.11 : 1) * (p.index === 0 ? 1 : -1);
  p.vx = Math.sin(angle) * speed;
  p.vz = -Math.cos(angle) * speed;
  p.spin = aim.spin * 0.004;
  p.power = aim.power;
  p.tactic = aim.tactic ?? 0;
  p.charged = false;
}

// Approximate the slope of a shallow parabolic ring in the horizontal plane.
const SLOPE = 2.58;
function roll(p, t) {
  // Intact clay grips the steep lip better than a fragmented outer shell.
  const lip = Math.max(0, Math.hypot(p.x, p.z) - 3.7);
  const bank = SLOPE + lip * 3.65 * clamp((p.hp - 45) / 35, 0, 1);
  const bend = p.spin * Math.exp(-t * 0.21)
    + Math.sin(p.wobble + t * 4.3) * (100 - tuned(p.round)) * 0.0018;
  const ax = -bank * p.x - p.drag * p.vx - bend * p.vz;
  const az = -bank * p.z - p.drag * p.vz + bend * p.vx;
  p.vx += ax * STEP;
  p.vz += az * STEP;
}

// Split a change in relative velocity so neither ball gains a free push
// across the ring. The heavier ball resists a bigger fraction of the change.
function relativeImpulse(a, b, x, z) {
  const share = b.mass / (a.mass + b.mass);
  a.vx -= x * share;
  a.vz -= z * share;
  b.vx += x * (1 - share);
  b.vz += z * (1 - share);
}

// Opposite orbits can miss each other even after both balls lose their own
// spin. Bleed excess sideways motion in their relative frame, leaving the
// approach speed and shared motion intact. The launch forecast ends at 0.8 s.
function settleOrbit(a, b, gap) {
  if (gap <= 0.9) return;
  const dx = b.x - a.x, dz = b.z - a.z;
  const vx = b.vx - a.vx, vz = b.vz - a.vz;
  const d2 = dx * dx + dz * dz;
  const angular = dx * vz - dz * vx;
  // The bowl converts potential energy back into speed near the centre.
  const speed = Math.sqrt(vx * vx + vz * vz + SLOPE * d2);
  const clearance = 1 - clamp((gap - 1.12) * 0.44, 0, 0.44);
  const excess = Math.abs(angular) - speed * (a.r + b.r) * clearance;
  if (excess <= 0 || d2 < 0.01) return;
  const drag = Math.min(6, (gap - 0.9) * 16);
  const friction = Math.sign(angular) * excess * drag * STEP / d2;
  relativeImpulse(a, b, dz * friction, -dx * friction);
}

export function preview(p, aim, ticks = 60, interval = 5) {
  const copy = { ...p };
  release(copy, aim);
  const path = [];
  for (let i = 0; i <= ticks; ++i) {
    if (i % interval === 0) path.push({ x: copy.x, z: copy.z });
    roll(copy, (i + 1) * STEP);
    copy.x += copy.vx * STEP;
    copy.z += copy.vz * STEP;
  }
  return path;
}

function reach(star, points, fighters) {
  const d = points.map((p, i) => Math.hypot(star.x - p.x, star.z - p.z) - fighters[i].r);
  if (Math.min(...d) > 0.21) return null;
  return Number(d[0] > d[1]);
}

// A prediction only extends to first contact. Secondary bounces remain unknown.
export function forecast(fighters, aim, opening) {
  const paths = fighters.map((p, i) => preview(p, i ? opening.cpu : aim, 80, 1));
  const [a, b] = paths;
  const radius = fighters[0].r + fighters[1].r;
  let first = null, clash = null, kind = 'すれ違い';
  for (let i = 1; i < a.length; ++i) {
    first ??= reach(opening.star, [a[i], b[i]], fighters);
    const x = a[i].x - b[i].x, z = a[i].z - b[i].z;
    if (Math.hypot(x, z) <= radius) {
      const dx = (a[i].x - a[i - 1].x) - (b[i].x - b[i - 1].x);
      const dz = (a[i].z - a[i - 1].z) - (b[i].z - b[i - 1].z);
      const speed = -(x * dx + z * dz) / (Math.hypot(x, z) * STEP);
      kind = speed >= 10 ? '正面衝突' : 'かすめ打ち';
      clash = { x: (a[i].x + b[i].x) / 2, z: (a[i].z + b[i].z) / 2 };
      a.length = b.length = i + 1;
      break;
    }
  }
  return { paths, first, kind, clash };
}

// A heavy straight rush favours high normal speed. Side spin instead
// converts tangential contact to damage. Deflection gives up attack power
// to cushion head-on hits when the launch speed is kept low.
function stance(p, other, speed) {
  const [hard, weight, round, shine, grit] = p.ball.stats;
  const headOn = clamp((speed - 7) / 5, 0, 1);
  if (p.tactic === 1) {
    const cut = (1 - headOn) * Math.abs(p.spin) / 0.4;
    const slowTarget = clamp((80 - other.power) / 20, 0, 1);
    return { attack: 0.77 + (0.27 + (round + shine) * 0.0022 + 0.22 * slowTarget) * cut,
      guard: 1.02 + 0.19 * headOn };
  }
  if (p.tactic === 2) {
    const rush = clamp((other.power - 75) / 20, 0, 1);
    const soften = Math.max(headOn, rush * 0.65) * clamp((100 - p.power) / 40, 0, 1);
    return { attack: 0.93, guard: 1.06 - soften * (0.26 + tuned(grit) * 0.0021) };
  }
  const ram = headOn * (p.power / 100);
  return { attack: 0.89 + ram * (0.16 + (hard + weight) * 0.0011), guard: 1.12 - 0.13 * headOn };
}

function verdict(fighters, reason, hits, t) {
  // A simultaneous break or boundary crossing is settled by residual HP,
  // then by proximity to the centre at that exact physics tick.
  const [a, b] = fighters;
  const score = p => p.hp - Math.hypot(p.x, p.z) * 0.001;
  return { win: score(a) >= score(b), reason, hits, seconds: t };
}

export function duel(player, opponent, aim, seed) {
  const opening = plan(seed, opponent);
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  world.timestep = STEP;
  const queue = new RAPIER.EventQueue(true);
  const fighters = lineup(player, opponent);
  release(fighters[0], aim);
  release(fighters[1], opening.cpu);
  const bodies = fighters.map(p => {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(p.x, 0, p.z).enabledTranslations(true, false, true)
      .setCanSleep(false));
    world.createCollider(RAPIER.ColliderDesc.ball(p.r)
      .setMass(p.mass).setFriction(0.09).setRestitution(p.bounce)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
    return body;
  });

  let tick = 0, secondStar = false;
  let lastHit = 0, contactAt = null;
  const state = { fighters, t: 0, hits: 0, result: null, star: opening.star };
  const best = fighters.map(() => ({ damage: 0 }));

  function step() {
    if (state.result) return;
    const t = state.t = ++tick * STEP;
    const [a, b] = fighters;
    roll(a, t);
    roll(b, t);
    settleOrbit(a, b, t - lastHit);
    fighters.forEach((p, i) => {
      bodies[i].setLinvel({ x: p.vx, y: 0, z: p.vz }, true);
    });
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const normalSpeed = Math.max(0, (dx * (a.vx - b.vx) + dz * (a.vz - b.vz))
      / (Math.hypot(dx, dz) || 1));
    const drive = (dx * (a.vx + b.vx) + dz * (a.vz + b.vz))
      / (Math.hypot(dx, dz) || 1);
    world.step(queue);
    let start = false;
    queue.drainCollisionEvents((_a, _b, began) => {
      contactAt = began ? t : null;
      if (began) start = true;
    });
    fighters.forEach((p, i) => {
      const pos = bodies[i].translation();
      const velocity = bodies[i].linvel();
      p.x = pos.x; p.z = pos.z;
      p.vx = velocity.x; p.vz = velocity.z;
    });

    // Very shallow contacts can otherwise roll together until timeout.
    // Once compressed for 0.16 s the shells spring apart without a free hit.
    if (contactAt !== null && t - contactAt >= 0.16) {
      const recoil = 3.6 / Math.hypot(dx, dz);
      relativeImpulse(a, b, dx * recoil, dz * recoil);
      contactAt = null;
    }

    let event;
    // Reward a first pass through the marker, then reopen the contest on
    // the opposite side in the second half. A charge lasts for one impact.
    if (!secondStar && t >= SUPER_AT && !fighters.some(p => p.charged)) {
      secondStar = true;
      state.star = { x: -opening.star.x * 0.75, z: -opening.star.z };
      event = { type: 'appear' };
    }
    if (state.star) {
      const winner = reach(state.star, fighters, fighters);
      if (winner !== null) {
        fighters[winner].charged = true;
        event = { type: 'charge', index: winner };
        state.star = null;
      }
    }
    if (start && t - lastHit > 0.18 && normalSpeed > 0.07) {
      lastHit = t;
      ++state.hits;
      const modes = fighters.map((p, i) => stance(p, fighters[1 - i], normalSpeed));
      event = { type: 'impact', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, speed: normalSpeed,
        charged: fighters.findIndex(p => p.charged), damage: [] };
      const before = a.hp - b.hp;
      fighters.forEach((p, i) => {
        const other = fighters[1 - i];
        const giant = other.mass < p.mass && other.skill('ジャイアントキラー') ? 1.22 : 1;
        // Driving into a retreating ball hurts more. A high spin favours
        // grazing blows, while a direct line rewards release speed.
        const glancing = clamp(1 - normalSpeed / 11, 0, 1);
        const attack = (other.power - 75) * 0.0026 * (1 - glancing)
          + Math.abs(other.spin) * (glancing - 0.26) * 0.64;
        const momentum = (i ? 1 : -1) * clamp(drive * 0.14, -0.42, 0.42);
        const weakSpot = Math.sin(p.wobble + p.x * 7 - p.z * 5 + p.vx * 3 + p.vz) * 0.26;
        const base = (3 + normalSpeed * 0.63) * (0.62 + other.hard * 0.007)
          * (0.78 + other.round * 0.004)
          * Math.sqrt(other.mass / p.mass) * giant / p.toughness * (1 + attack + momentum + weakSpot);
        const damage = base * modes[1 - i].attack * modes[i].guard + (other.charged ? 8 : 0);
        const prior = p.hp;
        p.hp -= damage;
        if (p.hp <= 0 && p.skill('不屈の泥魂') && !p.stood) {
          p.hp = 1; p.stood = true;
          event.skill = '不屈の泥魂'; event.index = i;
        }
        const loss = event.damage[i] = Math.ceil(prior) - Math.max(0, Math.ceil(p.hp));
        if (loss > best[1 - i].damage) best[1 - i] = { damage: loss, charged: other.charged, hit: state.hits };
        bodies[i].collider(0).setMass(p.mass * (0.62 + Math.max(0, p.hp) * 0.0038));
      });
      for (const p of fighters) p.charged = false;
      if (before * (a.hp - b.hp) < 0) event.lead = Number(a.hp < b.hp);
      if (a.hp <= 0 || b.hp <= 0) state.result = verdict(fighters, '破壊', state.hits, t);
    }

    if (!state.result) {
      const out = fighters.filter(p => {
        const d = Math.hypot(p.x, p.z);
        if (d < RIM) return false;
        if (p.skill('土俵際の粘り') && !p.saved) {
          p.saved = true;
          const v = (p.x * p.vx + p.z * p.vz) / d;
          p.vx -= 1.68 * v * p.x / d;
          p.vz -= 1.68 * v * p.z / d;
          if (event?.type !== 'impact') event = { type: 'save' };
          event.skill = '土俵際の粘り';
          event.index = p.index;
          return false;
        }
        return true;
      });
      if (out.length) {
        state.result = verdict(fighters, '場外', state.hits, t);
        if (out.length === 1) state.result.win = out[0].index === 1;
      } else if (t >= LIMIT) {
        state.result = verdict(fighters, '判定', state.hits, t);
      }
    }
    if (state.result) {
      const result = state.result;
      const winner = result.win ? 0 : 1, side = result.win ? '自分' : '相手';
      const strike = best[winner];
      result.tactic = TACTICS[a.tactic].name;
      result.rivalTactic = TACTICS[b.tactic].name;
      result.seed = seed >>> 0;
      result.highlight = result.reason === '場外'
        ? (state.hits ? side + 'が' + state.hits + '回目の激突で押し出した！' : '勢い余って土俵の外へ！')
        : strike.damage ? strike.hit + '回目、' + side + 'の' + (strike.charged ? '★必殺' : '一撃') + 'で耐久を' + strike.damage + '削った！'
        : '最後は土俵の中心までの距離で決着！';
    }
    return event;
  }
  return { state, step, dispose() { queue.free(); world.free(); } };
}
