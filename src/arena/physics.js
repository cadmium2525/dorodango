import RAPIER from '@dimforge/rapier3d-compat';

export const RIM = 5;
export const STEP = 1 / 100;
export const LIMIT = 21;
export const START = 3.12;
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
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
    r: 0.50 + weight * 0.0025,
    mass: 1 + weight * 0.008,
    round: skill('奇跡の真球') ? 100 : sphere,
    drag: (0.025 - 0.00021 * gloss) * (skill('鏡面仕上げ') ? 0.48 : 1),
    // A smooth shell deflects impacts while unrepaired fissures concentrate stress.
    toughness: (0.78 + 0.0044 * tenacity) * (skill('衝撃吸収') ? 1.13 : 1)
      * (0.79 + gloss * 0.0038) * (1 - (ball.cracks || 0) * 0.003),
    bounce: 0.935 + 0.00056 * gloss,
    x: 0, z: index === 0 ? START : -START, hp: 100,
    vx: 0, vz: 0, spin: 0, saved: false, stood: false,
    wobble: Math.PI * 2 * randomSeries(ball.seed)(),
  };
}

export function lineup(player, opponent) {
  return [fighter(player, 0), fighter(opponent, 1)];
}

function release(p, aim) {
  const angle = aim.angle * Math.PI / 180;
  const speed = (3.4 + aim.power * 0.025) * (0.89 + p.round * 0.002)
    * (p.skill('ロケットスタート') ? 1.11 : 1) * (p.index === 0 ? 1 : -1);
  p.vx = Math.sin(angle) * speed;
  p.vz = -Math.cos(angle) * speed;
  p.spin = aim.spin * 0.004;
  p.power = aim.power;
}

// Approximate the slope of a shallow parabolic ring in the horizontal plane.
// Only the contact solver exchanges momentum between the two rigid bodies.
function roll(p, t, sinceImpact = 0) {
  // Intact clay grips the steep lip better than a fragmented outer shell.
  const lip = Math.max(0, Math.hypot(p.x, p.z) - 3.7);
  const bank = 2.58 + lip * 3.65 * clamp((p.hp - 45) / 35, 0, 1);
  const bend = p.spin * Math.exp(-t * 0.21)
    + Math.sin(p.wobble + t * 4.3) * (100 - p.round) * 0.0018;
  // Long isolated orbits lose lateral speed to the rough track.
  const drift = clamp(sinceImpact - 2.2, 0, 1.6) * (p.x * p.vz - p.z * p.vx)
    / (0.4 + p.x * p.x + p.z * p.z);
  const ax = -bank * p.x - p.drag * p.vx - bend * p.vz + drift * p.z;
  const az = -bank * p.z - p.drag * p.vz + bend * p.vx - drift * p.x;
  p.vx += ax * STEP;
  p.vz += az * STEP;
}

export function preview(p, aim) {
  const copy = { ...p };
  release(copy, aim);
  const path = [];
  for (let i = 0; i <= 60; ++i) {
    if (i % 5 === 0) path.push({ x: copy.x, z: copy.z });
    roll(copy, i * STEP);
    copy.x += copy.vx * STEP;
    copy.z += copy.vz * STEP;
  }
  return path;
}

function verdict(fighters, reason, hits, t) {
  // A simultaneous break or boundary crossing is settled by residual HP,
  // then by proximity to the centre at that exact physics tick.
  const [a, b] = fighters;
  const score = p => p.hp - Math.hypot(p.x, p.z) * 0.001;
  return { win: score(a) >= score(b), reason, hits, seconds: t };
}

export function duel(player, opponent, aim, seed) {
  const random = randomSeries(seed);
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  world.timestep = STEP;
  const queue = new RAPIER.EventQueue(true);
  const fighters = lineup(player, opponent);
  release(fighters[0], aim);
  release(fighters[1], {
    angle: (random() + random() - 1) * 23,
    spin: random() * 152 - 76,
    power: 55 + random() * 45,
  });
  const bodies = fighters.map(p => {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(p.x, 0, p.z).enabledTranslations(true, false, true)
      .setCanSleep(false));
    world.createCollider(RAPIER.ColliderDesc.ball(p.r)
      .setMass(p.mass).setFriction(0.09).setRestitution(p.bounce)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
    return body;
  });

  let tick = 0;
  let lastHit = 0;
  const state = { fighters, t: 0, hits: 0, result: null };

  function step() {
    if (state.result) return;
    const t = state.t = ++tick * STEP;
    fighters.forEach((p, i) => {
      roll(p, t, t - lastHit);
      bodies[i].setLinvel({ x: p.vx, y: 0, z: p.vz }, true);
    });
    const [a, b] = fighters;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const normalSpeed = Math.max(0, (dx * (a.vx - b.vx) + dz * (a.vz - b.vz))
      / (Math.hypot(dx, dz) || 1));
    const drive = (dx * (a.vx + b.vx) + dz * (a.vz + b.vz))
      / (Math.hypot(dx, dz) || 1);
    world.step(queue);
    let start = false;
    queue.drainCollisionEvents((_a, _b, began) => { if (began) start = true; });
    fighters.forEach((p, i) => {
      const pos = bodies[i].translation();
      const velocity = bodies[i].linvel();
      p.x = pos.x; p.z = pos.z;
      p.vx = velocity.x; p.vz = velocity.z;
    });

    let event;
    if (start && t - lastHit > 0.18 && normalSpeed > 0.07) {
      lastHit = t;
      ++state.hits;
      event = { type: 'impact', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, speed: normalSpeed };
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
        const damage = (3.1 + normalSpeed * 0.67) * (0.62 + other.hard * 0.007)
          * (0.78 + other.round * 0.004)
          * Math.sqrt(other.mass / p.mass) * giant / p.toughness * (1 + attack + momentum + weakSpot);
        p.hp -= damage;
        if (p.hp <= 0 && p.skill('不屈の泥魂') && !p.stood) {
          p.hp = 1; p.stood = true;
          event.skill = '不屈の泥魂'; event.index = i;
        }
        bodies[i].collider(0).setMass(p.mass * (0.62 + Math.max(0, p.hp) * 0.0038));
      });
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
          event = { type: 'save', skill: '土俵際の粘り', index: p.index };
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
    return event;
  }
  return { state, step, dispose() { queue.free(); world.free(); } };
}
