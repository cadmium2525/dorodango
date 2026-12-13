import * as THREE from 'three';
import { createMud } from '../mud.js';
import { randomSeries } from './physics.js';
import { EDGE, heightAt, ringTexture, teamColors } from './surface.js';

export const TILT = 0.874;
export const LIFT = Math.sqrt(1 - TILT ** 2);

function surfaceMesh() {
  const geometry = new THREE.RingGeometry(0.0001, EDGE, 144, 46);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; ++i) {
    const x = position.getX(i), z = -position.getY(i);
    const rope = Math.max(0, 1 - ((Math.hypot(x, z) - 5.25) / 0.125) ** 2);
    position.setXYZ(i, x, heightAt(x, z) + rope * 0.075, z);
    uv.setXY(i, 0.5 + x / (2 * EDGE), 0.5 - z / (2 * EDGE));
  }
  geometry.computeVertexNormals();
  const map = new THREE.CanvasTexture(ringTexture());
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, roughness: 0.91 }));
}

function shadowPlane() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, '#1d0902b0');
  grad.addColorStop(0.48, '#1d090280');
  grad.addColorStop(1, '#1d090200');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.Mesh(new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }));
}

function cracks(seed) {
  const random = randomSeries(seed);
  const vertices = [];
  const limits = [0];
  // Tapered fracture seams distributed around the sphere. Each impact
  // reveals more branches which remain fixed to the rolling surface.
  for (let n = 0; n < 12; ++n) {
    const a = n * Math.PI * 0.76393;
    const y = 0.94 - (n % 6) * 0.36;
    const radius = Math.sqrt(1 - y * y);
    let p = new THREE.Vector3(Math.sin(a) * radius, y, Math.cos(a) * radius);
    const dir = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5);
    let before;
    for (let i = 0; i < 20; ++i) {
      const axis = new THREE.Vector3().crossVectors(dir, p).normalize();
      const w = (0.015 + random() * 0.027) * Math.sin(i / 19 * Math.PI);
      const pair = [-1, 1].map(s => p.clone().addScaledVector(axis, w * s).setLength(1.025));
      if (before) {
        for (const v of [before[0], pair[0], before[1], before[1], pair[0], pair[1]]) {
          vertices.push(v.x, v.y, v.z);
        }
      }
      p = p.clone().addScaledVector(dir.clone().normalize(), 0.12)
        .addScaledVector(axis, random() * 0.155 - 0.077).normalize();
      before = pair;
    }
    limits.push(vertices.length / 3);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geom.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ color: 0x281810, side: THREE.DoubleSide }));
  mesh.userData.limits = limits;
  return mesh;
}

export function createWorld(canvas, fighters, onLost) {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
  canvas.addEventListener('webglcontextlost', onLost);
  const camera = new THREE.OrthographicCamera(-6, 6, 6, -6, 0.1, 80);
  camera.position.set(0, TILT * 20, LIFT * 20);
  camera.lookAt(0, 0, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfffbf3, 0x8c6041, 1.56));
  const sun = new THREE.DirectionalLight(0xfff0d5, 1.88);
  sun.position.set(-5, 7, -2);
  const rim = new THREE.DirectionalLight(0xc4e3ff, 1.05);
  rim.position.set(3, 2, -6);
  scene.add(sun, rim, surfaceMesh());
  const base = new THREE.Mesh(new THREE.CylinderGeometry(EDGE, EDGE * 0.98, 1.04, 144, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x8d5633, roughness: 1, side: THREE.DoubleSide }));
  base.position.y = heightAt(EDGE, 0) - 0.52;
  scene.add(base);
  const models = fighters.map((p, i) => {
    const object = createMud(p.ball);
    const body = new THREE.Group();
    const seams = cracks(p.ball.seed);
    body.add(object, seams);
    body.scale.setScalar(p.r);
    const disc = new THREE.Group();
    const shadow = shadowPlane();
    shadow.scale.set(1.5, 1.3, 1);
    shadow.position.set(0.22, -0.1, 0);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.18, 48),
      new THREE.MeshBasicMaterial({ color: teamColors[i] }));
    ring.position.z = 0.015;
    disc.add(shadow, ring);
    disc.scale.setScalar(p.r);
    scene.add(disc, body);
    return { body, disc, seams, x: p.x, z: p.z };
  });
  const up = new THREE.Vector3(0, 0, 1);
  const axis = new THREE.Vector3();
  const chip = new THREE.Object3D();
  const fragments = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1),
    new THREE.MeshStandardMaterial({ roughness: 0.96, flatShading: true }), 96);
  fragments.frustumCulled = false;
  scene.add(fragments);

  function render(view, points, debris, hits) {
    const { ox, oy, scale, w, h } = view;
    Object.assign(camera, {
      left: -ox / scale, right: (w - ox) / scale,
      bottom: (oy - h) / scale, top: oy / scale,
    });
    camera.updateProjectionMatrix();
    points.forEach((p, i) => {
      const m = models[i];
      const dx = p.x - m.x, dz = p.z - m.z;
      m.x = p.x; m.z = p.z;
      m.body.position.set(p.x, heightAt(p.x, p.z) + p.r + p.lift, p.z);
      if (dx || dz) m.body.rotateOnWorldAxis(axis.set(dz, 0, -dx).normalize(), Math.hypot(dx, dz) / p.r);
      m.disc.position.set(p.x, heightAt(p.x, p.z) + 0.035, p.z);
      m.disc.quaternion.setFromUnitVectors(up, axis.set(-p.x * 0.036, 1, -p.z * 0.036).normalize());
      m.body.visible = p.hp > 0;
      m.disc.visible = p.hp > 0 && !p.out;
      m.seams.geometry.setDrawRange(0, m.seams.userData.limits[Math.min(12, Math.max(hits, Math.ceil((100 - p.hp) / 9)))]);
    });
    fragments.count = Math.min(96, debris.length);
    for (let i = 0; i < fragments.count; i++) {
      const bit = debris[i];
      chip.position.set(bit.x, bit.height, bit.z);
      chip.scale.set(bit.size * 1.4, bit.size, bit.size * 0.73);
      chip.rotation.set(bit.twist, bit.twist * 0.8, bit.twist * 2);
      chip.updateMatrix();
      fragments.setMatrixAt(i, chip.matrix);
      fragments.setColorAt(i, new THREE.Color(bit.color));
    }
    fragments.instanceMatrix.needsUpdate = true;
    if (fragments.instanceColor) fragments.instanceColor.needsUpdate = true;
    renderer.render(scene, camera);
  }

  return {
    render,
    resize(w, h, ratio) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', onLost);
      const resources = new Set();
      scene.traverse(item => {
        if (item.geometry) resources.add(item.geometry);
        for (const material of [item.material].flat()) {
          if (!material) continue;
          resources.add(material);
          for (const prop of Object.values(material)) if (prop?.isTexture) resources.add(prop);
        }
      });
      for (const item of resources) item.dispose();
      fragments.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
