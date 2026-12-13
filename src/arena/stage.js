import { createWorld, TILT, LIFT } from './world.js';
import { EDGE, heightAt, ringTexture, teamColors } from './surface.js';
import { clamp, randomSeries, START } from './physics.js';

function fallback(g, view, balls, debris, hits) {
  const { ox, oy, scale, project } = view;
  const r = EDGE * scale, dy = oy - heightAt(EDGE, 0) * LIFT * scale;
  g.save();
  g.fillStyle = '#754424';
  g.beginPath();
  g.ellipse(ox, dy + scale * 0.44, r, r * TILT, 0, 0, 2 * Math.PI);
  g.fill();
  g.beginPath();
  g.ellipse(ox, dy, r, r * TILT, 0, 0, 2 * Math.PI);
  g.clip();
  g.drawImage(ringTexture(), ox - r, dy - r * TILT, r * 2, r * TILT * 2);
  g.restore();

  for (const p of balls) {
    if (p.hp <= 0) continue;
    const { x, y } = project(p, p.r + p.lift);
    const radius = p.r * scale;
    g.save();
    g.translate(x, y);
    g.scale(radius, radius);
    if (!p.out) {
      g.fillStyle = '#1c0d0166';
      g.strokeStyle = teamColors[p.index];
      g.lineWidth = 0.12;
      g.beginPath(); g.ellipse(0, LIFT, 1.1, TILT * 1.1, 0, 0, Math.PI * 2);
      g.fill(); g.stroke();
    }
    g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = p.ball.color; g.fill();
    const shade = g.createRadialGradient(-0.4, -0.61, 0, 0, 0, 1);
    shade.addColorStop(0, '#fffce5da');
    shade.addColorStop(0.3, '#fffce52e');
    shade.addColorStop(0.68, '#2a0a0070');
    shade.addColorStop(1, '#120b06d9');
    g.fillStyle = shade; g.fill();
    g.rotate((p.x + p.z) / p.r);
    const seed = randomSeries(p.ball.seed);
    for (let i = 0; i < 72; ++i) {
      g.fillStyle = i % 3 ? '#27160344' : '#ffdfa558';
      g.fillRect(seed() * 2 - 1, seed() * 2 - 1, seed() * 0.09, 0.04);
    }
    for (let i = 0; i < hits; ++i) {
      g.rotate(2.4);
      g.strokeStyle = '#29140ac0';
      g.lineWidth = 0.05;
      g.beginPath(); g.moveTo(0, -1);
      g.lineTo(seed() * 0.6, -0.7); g.lineTo(0.14, -0.55); g.lineTo(seed() * 0.4, -0.16); g.stroke();
    }
    g.restore();
  }
  for (const bit of debris) {
    const { x, y } = project(bit, bit.height - heightAt(bit.x, bit.z));
    g.save(); g.translate(x, y); g.rotate(bit.twist);
    g.fillStyle = bit.color; g.fillRect(0, 0, bit.size * scale * 2, bit.size * scale * 1.4);
    g.restore();
  }
}

function guide(g, view, path, side) {
  const points = path.map(point => view.project(point, 0.04));
  const last = points.at(-1), prev = points.at(-2);
  const size = view.scale;
  g.save();
  g.shadowColor = '#6a370b';
  g.shadowBlur = 3;
  g.shadowOffsetY = 2;
  const color = teamColors[side];
  g.lineCap = 'round';
  g.setLineDash([size * 0.14, size * 0.24]);
  g.beginPath();
  for (const point of points.slice(14, -3)) g.lineTo(point.x, point.y);
  g.strokeStyle = 'white'; g.lineWidth = size * 0.17; g.stroke();
  g.shadowColor = 'transparent';
  g.strokeStyle = color; g.lineWidth = size * 0.1; g.stroke();
  g.setLineDash([]);
  g.translate(last.x, last.y);
  g.scale(size, size);
  g.rotate(Math.atan2(last.y - prev.y, last.x - prev.x));
  g.beginPath();
  g.moveTo(0.35, 0); g.lineTo(-0.3, -0.35); g.lineTo(-0.18, 0); g.lineTo(-0.3, 0.35);
  g.closePath();
  g.fillStyle = color; g.strokeStyle = 'white'; g.lineWidth = 0.1; g.stroke(); g.fill();
  g.restore();
}

function star(g, view, p, t) {
  const { x, y } = view.project(p, 0.04);
  g.save(); g.translate(x, y);
  const s = view.scale * (1 + Math.sin(t * 8) * 0.08);
  g.scale(s, s);
  const glow = g.createRadialGradient(0, 0, 0.2, 0, 0, 0.97);
  glow.addColorStop(0, '#fff6a5'); glow.addColorStop(1, '#ffe34900');
  g.fillStyle = glow; g.fillRect(-1, -1, 2, 2);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    const r = i % 2 ? 0.255 : 0.53;
    g.lineTo(r * Math.sin(a), -r * Math.cos(a));
  }
  g.closePath(); g.lineJoin = 'round';
  g.strokeStyle = 'white'; g.lineWidth = 0.17; g.stroke();
  g.strokeStyle = '#a14b00'; g.lineWidth = 0.1; g.stroke();
  g.fillStyle = '#ffda17'; g.fill();
  g.restore();
}

function damageNumbers(g, view, burst) {
  const { x, y } = view.project(burst, 0.5);
  const size = clamp(view.scale * 0.62, 15, 32);
  const q = burst.life / 0.93;
  g.save(); g.textAlign = 'center'; g.lineJoin = 'round';
  g.globalAlpha = clamp((1 - q) * 3, 0, 1);
  burst.damage.forEach((loss, i) => {
    const special = burst.charged === 1 - i;
    const txt = (special ? '★' : '') + '−' + loss;
    const px = clamp(x + (i ? 1 : -1) * size * (1.8 + q), size * 1.6, view.w - size * 1.6);
    const py = clamp(y - size * (1.4 + q * 1.4), size * 1.3, view.h - size * 0.5);
    g.font = 'italic 900 ' + size * (special ? 1.29 : 1) + 'px Arial, sans-serif';
    g.lineWidth = size * 0.23; g.strokeStyle = '#14233a'; g.strokeText(txt, px, py);
    g.fillStyle = special ? '#ffdc39' : i ? '#ff9778' : '#83efff';
    g.fillText(txt, px, py);
  });
  g.restore();
}

export function createStage(host, fighters, reduceMotion) {
  const ground = document.createElement('canvas');
  const overlay = document.createElement('canvas');
  const g = overlay.getContext('2d');
  host.append(ground, overlay);
  const random = randomSeries(fighters[0].ball.seed);
  const debris = [];
  let world;
  function loseWorld() {
    ground.hidden = true;
    const old = world;
    world = null;
    old?.dispose();
  }
  try { world = createWorld(ground, fighters, loseWorld); }
  catch { loseWorld(); }

  const view = {
    w: 1, h: 1, ox: 0, oy: 0, scale: 1,
    project(p, y = 0) {
      return {
        x: this.ox + p.x * this.scale,
        y: this.oy + (p.z * TILT - (heightAt(p.x, p.z) + y) * LIFT) * this.scale,
      };
    },
  };
  function resize() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    view.w = w; view.h = h;
    overlay.width = Math.round(w * ratio);
    overlay.height = Math.round(h * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    world?.resize(w, h, ratio);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  let burst, zoom = 0;

  function shatter(x, z, color, count, scale = 1) {
    for (let i = 0; i < count; ++i) {
      const angle = 2 * Math.PI * random();
      const v = (1 + random() * 3.2) * scale;
      debris.push({
        x, z, height: heightAt(x, z) + random() * 0.9,
        vx: v * Math.cos(angle), vz: v * Math.sin(angle),
        vy: 1 + random() * 4.5, twist: angle,
        color: random() < 0.65 ? color : '#ba8650', size: (0.035 + random() * 0.085) * scale,
      });
    }
  }
  function impact(event, state) {
    const { x, z } = event;
    burst = { ...event, life: 0 };
    for (const p of state.fighters) {
      if (p.hp <= 0) shatter(p.x, p.z, p.ball.color, 36, 1.55);
      else shatter(x, z, p.ball.color, 8);
    }
  }
  function render(state, aim, dt, simulationDelta, endTime) {
    for (let i = debris.length - 1; i >= 0; --i) {
      const b = debris[i];
      b.x += b.vx * simulationDelta; b.z += b.vz * simulationDelta;
      b.height += b.vy * simulationDelta; b.vy -= simulationDelta * 14;
      b.twist += simulationDelta * 5;
      if (b.height < heightAt(b.x, b.z)) debris.splice(i, 1);
    }

    const balls = state.fighters.map(p => {
      const out = state.result?.reason === '場外' && state.result.win === Boolean(p.index);
      const drop = out ? endTime : 0;
      return {
        ...p, out, x: p.x * (1 + drop * 0.62), z: p.z * (1 + drop * 0.62),
        lift: drop * (2 - drop * 8),
      };
    });

    if (burst) burst.life += dt;
    const punch = reduceMotion || !burst ? 0 : Math.max(0, 1 - burst.life / 0.76);
    const intensity = state.result?.reason === '破壊' ? 0.78 : burst?.charged >= 0 ? 0.67 : 0.36;
    zoom += ((punch * intensity) - zoom) * Math.min(1, dt * 16);
    const { w, h } = view;
    const scale = Math.min(w / 11.52, h / 10.61);
    view.scale = scale * (1 + zoom);
    const shake = reduceMotion ? 0 : Math.max(0, punch - 0.57) ** 2 * 22;
    view.ox = w / 2 - (burst?.x || 0) * zoom * scale + Math.cos(punch * 61) * shake;
    view.oy = h / 2 - (burst?.z || 0) * zoom * scale + Math.sin(punch * 79) * shake;
    g.clearRect(0, 0, w, h);
    if (world) world.render(view, balls, debris, state.hits);
    else fallback(g, view, balls, debris, state.hits);
    if (aim) {
      aim.paths.forEach((path, i) => guide(g, view, path, i));
      if (aim.clash) {
        const contact = view.project(aim.clash, 0.04);
        g.save(); g.translate(contact.x, contact.y);
        g.rotate(Math.PI / 4); g.scale(view.scale, view.scale);
        g.beginPath(); g.moveTo(-0.2, 0); g.lineTo(0.2, 0);
        g.moveTo(0,-0.2); g.lineTo(0,0.2);
        g.lineWidth = 0.16; g.strokeStyle = '#662900'; g.stroke();
        g.lineWidth = 0.09; g.strokeStyle = '#fff4ac'; g.stroke();
        g.restore();
      }
    }
    if (state.star) star(g, view, state.star, reduceMotion ? 0 : state.t);
    for (const p of balls) {
      if (!p.charged || p.out) continue;
      const point = view.project(p, p.r);
      g.save(); g.translate(point.x, point.y); g.scale(view.scale, view.scale);
      g.lineWidth = 0.10; g.shadowColor = '#ffb600'; g.shadowBlur = 12;
      g.strokeStyle = '#ffff7d'; g.beginPath(); g.arc(0, 0, p.r + 0.11, 0, Math.PI * 2); g.stroke();
      g.restore();
    }

    if (burst && burst.life < 0.35 && !reduceMotion) {
      const point = view.project(burst, 0.6);
      g.save(); g.translate(point.x, point.y);
      const q = burst.life / 0.35;
      g.globalAlpha = 1 - q;
      g.scale(view.scale * (0.4 + q * 1.8), view.scale * (0.4 + q * 1.8));
      g.lineWidth = 0.09;
      g.strokeStyle = '#fff7aa';
      g.beginPath(); g.arc(0, 0, 0.92, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 12; ++i) {
        g.rotate(Math.PI / 6);
        g.fillStyle = i % 2 ? '#fffbd1' : '#ffd134';
        g.beginPath(); g.moveTo(-0.055, 0.89); g.lineTo(0, i % 2 ? 1.6 : 1.22); g.lineTo(0.055, 0.89); g.fill();
      }
      g.restore();
    }
    if (burst && burst.life < 0.93) damageNumbers(g, view, burst);
  }
  return {
    render, impact,
    aimAt(clientX, clientY) {
      const rect = host.getBoundingClientRect();
      const point = view.project({ x: 0, z: START }, fighters[0].r);
      const dx = (clientX - rect.left - point.x) / view.scale;
      const dz = (point.y - clientY + rect.top) / (view.scale * TILT);
      return {
        angle: clamp(Math.round(Math.atan2(dx, Math.max(0.1, dz)) * 180 / Math.PI), -26, 26),
        power: clamp(Math.round(Math.hypot(dx, dz) * 17 + 22), 40, 100),
      };
    },
    dispose() { observer.disconnect(); world?.dispose(); },
  };
}
