import { randomSeries, RIM } from './physics.js';

export const EDGE = RIM + 0.45;
export const heightAt = (x, z) => (x * x + z * z) * 0.018;
export const teamColors = ['#19caf9', '#ff5732'];

// The same local clay, chalk and braided-straw texture feeds both renderers.
let surface;
export function ringTexture() {
  if (surface) return surface;
  const random = randomSeries(943);
  const n = 768;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const g = canvas.getContext('2d');
  const pixels = g.createImageData(n, n);
  const scales = [4, 12, 48, 160].map(s => {
    const table = Float32Array.from({ length: (s + 1) ** 2 }, () => random() - 0.5);
    return (x, y) => {
      x *= s / n; y *= s / n;
      const ix = Math.floor(x), iy = Math.floor(y);
      const u = x - ix, v = y - iy;
      const i = ix + iy * (s + 1);
      return (table[i] * (1 - u) + table[i + 1] * u) * (1 - v)
        + (table[i + s + 1] * (1 - u) + table[i + s + 2] * u) * v;
    };
  });
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const a = (x + y * n) * 4;
      const r = Math.hypot(x - n / 2, y - n / 2) * 2 / n;
      const f = scales[0](x, y) * 24 + scales[1](x, y) * 18
        + scales[2](x, y) * 17 + scales[3](x, y) * 20 + (random() - 0.5) * 45
        - r ** 3 * 28 - 38 * Math.exp(-((r - 0.95) ** 2) * 1300);
      pixels.data[a] = 211 + f;
      pixels.data[a + 1] = 158 + f;
      pixels.data[a + 2] = 105 + f * 0.9;
      pixels.data[a + 3] = 255;
    }
  }
  g.putImageData(pixels, 0, 0);
  g.translate(n / 2, n / 2);
  const scale = n / (EDGE * 2);
  g.scale(scale, scale);
  for (let i = 0; i < 640; i++) {
    const rad = 0.1 + random() * RIM;
    const start = random() * Math.PI * 2;
    g.lineWidth = 0.01 + random() * 0.02;
    g.strokeStyle = random() < 0.5 ? '#662b141a' : '#fff8d21e';
    g.beginPath(); g.arc(random() * 0.35, random() * 0.35, rad, start, start + random() * 0.64); g.stroke();
  }
  g.lineWidth = 0.085;
  g.strokeStyle = '#fff9e2d9';
  g.beginPath(); g.arc(0, 0, RIM, 0, 2 * Math.PI); g.stroke();
  for (let i = 0; i < 6000; ++i) {
    const a = random() * Math.PI * 2;
    const edge = i < 2600;
    const r = edge ? RIM + (random() + random() - 1) * 0.14 : Math.sqrt(random()) * RIM;
    g.fillStyle = edge ? '#fffce6a0' : (random() < 0.55 ? '#4b261c56' : '#fff3c54d');
    g.fillRect(r * Math.sin(a), r * Math.cos(a), random() * 0.05, random() * 0.05);
  }
  // Starting lines rubbed into the clay.
  for (const dir of [-1, 1]) {
    g.fillStyle = '#fff7e0bf';
    g.fillRect(-1.14, dir * 1.19 - 0.065, 2.28, 0.13);
    for (let i = 0; i < 250; ++i) {
      g.fillStyle = i % 2 ? '#9f6a3d70' : '#fff7e0bf';
      g.fillRect(random() * 2.32 - 1.16, dir * 1.19 + random() * 0.19 - 0.095, 0.024, 0.018);
    }
  }
  // Straw bundles at the rim, with wrapped bindings at regular intervals.
  for (let i = 0; i < 480; ++i) {
    g.rotate(2 * Math.PI / 480);
    const bound = i % 20 < 3;
    g.strokeStyle = bound ? '#70482d' : '#906234';
    g.lineWidth = 0.09;
    g.beginPath();
    g.moveTo(RIM + 0.13, -0.06); g.lineTo(RIM + 0.37, 0.06); g.stroke();
    g.strokeStyle = bound ? '#f1c576' : (i % 2 ? '#bd8740' : '#e7b35a');
    g.lineWidth = 0.056;
    g.stroke();
    g.strokeStyle = '#ffebac99';
    g.lineWidth = 0.018;
    g.beginPath(); g.moveTo(RIM + 0.18, -0.04); g.lineTo(RIM + 0.29, 0.01); g.stroke();
  }
  return surface = canvas;
}
