// Rendering: a painterly pseudo-3D dawn valley on a 2D canvas.
// Chase camera behind the glasswing, patchwork fields and a river below,
// flower cliffs at the walls, giant blooms, golden rings, bee guards,
// and the greenhouse runway waiting at the far end. No image assets —
// every petal, gauge and wing vein is drawn from code.

import { VIEW, PALETTE, COURSE, clamp, lerp } from './config.js';
import { riverCentreX, beeSwarmCentre } from './world.js';

const W = VIEW.width;
const H = VIEW.height;

export function makeCamera(plane, time) {
  return {
    x: plane.x * 0.62,
    y: plane.y + 6.5,
    z: plane.z - 16,
    horizonY: 296 + plane.pitch * 120 + Math.sin(time * 0.7) * 2,
  };
}

export function project(camera, x, y, z) {
  const dz = z - camera.z;
  if (dz < 6) return null;
  const scale = VIEW.focal / dz;
  return {
    x: W / 2 + (x - camera.x) * scale,
    y: camera.horizonY - (y - camera.y) * scale,
    scale,
    dz,
  };
}

function hexToRgb(hex) {
  if (hex.startsWith('rgb')) return hex.match(/\d+/g).slice(0, 3).map(Number);
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixColour(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const r = Math.round(lerp(ca[0], cb[0], t));
  const g = Math.round(lerp(ca[1], cb[1], t));
  const bl = Math.round(lerp(ca[2], cb[2], t));
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}

function fogAmount(dz) {
  return clamp((dz - 260) / 1500, 0, 0.82);
}

export function drawSky(ctx, camera, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, camera.horizonY + 130);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.42, PALETTE.skyMid);
  grad.addColorStop(0.74, PALETTE.skyLow);
  grad.addColorStop(1, PALETTE.horizonGlow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Last stars of the night, fading as the sun climbs.
  ctx.save();
  for (let i = 0; i < 90; i++) {
    const sx = ((i * 173.3) % W);
    const sy = ((i * 97.7) % 210);
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.4 + i));
    ctx.globalAlpha = (1 - sy / 230) * 0.75 * twinkle;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
  }
  ctx.restore();

  drawSun(ctx, camera, time);
}

function drawSun(ctx, camera, time) {
  const sx = W * 0.74 - camera.x * 1.1;
  const sy = camera.horizonY - 104;
  const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 240);
  halo.addColorStop(0, 'rgba(255,240,190,0.95)');
  halo.addColorStop(0.25, PALETTE.sunHalo);
  halo.addColorStop(1, 'rgba(255,150,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 260, sy - 260, 520, 520);
  ctx.beginPath();
  ctx.arc(sx, sy, 40, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sx, sy, 47 + Math.sin(time * 2) * 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,220,150,0.7)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

export function drawCloudLayer(ctx, camera, course, time) {
  const sorted = [...course.clouds].sort((a, b) => b.z - a.z);
  for (const cloud of sorted) {
    const driftZ = cloud.z;
    const p = project(camera, cloud.x + Math.sin(time * 0.05 + cloud.tone * 9) * 6, cloud.y, driftZ);
    if (!p || p.dz > 2200 || p.dz < 240) continue;
    const w = Math.min(235, cloud.width * p.scale);
    if (p.y < 92) continue;
    if (w < 8 || p.x < -w || p.x > W + w) continue;
    const h = w * 0.26;
    ctx.save();
    ctx.globalAlpha = clamp(1.0 - p.dz / 2200, 0.12, 0.68);
    const tones = ['rgba(255,190,205,0.85)', 'rgba(255,215,190,0.9)', 'rgba(220,180,235,0.8)'];
    ctx.fillStyle = tones[Math.floor(cloud.tone * 3) % 3];
    for (const [ox, oy, r] of [[-0.32, 0.08, 0.34], [0, -0.1, 0.46], [0.34, 0.06, 0.36], [0.08, 0.14, 0.4]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * h, r * w, r * h * 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function ridgePoints(baseY, amplitude, seed, parallaxX) {
  const points = [];
  for (let x = -60; x <= W + 60; x += 36) {
    const wx = x + parallaxX;
    const peak = Math.abs(Math.sin(wx * 0.004 + seed)) * 0.62
      + Math.abs(Math.sin(wx * 0.011 + seed * 2.3)) * 0.38;
    points.push([x, baseY - peak * amplitude]);
  }
  return points;
}

export function drawMountainRidges(ctx, camera) {
  const layers = [
    { base: camera.horizonY + 6, amp: 108, colour: PALETTE.farRidge, seed: 1.7, par: camera.x * 2.2, cap: 'rgba(255,205,225,0.85)' },
    { base: camera.horizonY + 16, amp: 80, colour: '#4a5d7d', seed: 4.1, par: camera.x * 4.5, cap: 'rgba(255,225,210,0.75)' },
    { base: camera.horizonY + 30, amp: 52, colour: PALETTE.nearRidge, seed: 7.9, par: camera.x * 8, cap: null },
  ];
  for (const layer of layers) {
    const pts = ridgePoints(layer.base, layer.amp, layer.seed, layer.par);
    ctx.beginPath();
    ctx.moveTo(-60, layer.base + 40);
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(W + 60, layer.base + 40);
    ctx.closePath();
    ctx.fillStyle = layer.colour;
    ctx.fill();
    if (layer.cap) {
      ctx.fillStyle = layer.cap;
      for (let i = 1; i < pts.length - 1; i++) {
        const [x, y] = pts[i];
        if (y < pts[i - 1][1] && y < pts[i + 1][1] && y < layer.base - layer.amp * 0.55) {
          ctx.beginPath();
          ctx.moveTo(x - 17, y + 15);
          ctx.lineTo(x, y);
          ctx.lineTo(x + 17, y + 15);
          ctx.lineTo(x + 6, y + 10);
          ctx.lineTo(x, y + 16);
          ctx.lineTo(x - 7, y + 10);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }
}

// Ground strips from far to near: patchwork fields, the river ribbon and
// the flower-cliff walls, all fogged toward the dawn horizon.
export function drawValleyFloor(ctx, camera, course, time) {
  const bands = [-170, -104, -78, -46, -18, 8, 34, 62, 78, 104, 170];
  const fieldColours = [PALETTE.fieldA, PALETTE.fieldB, PALETTE.fieldC, PALETTE.fieldD, PALETTE.fieldE, '#69b06a'];
  const rows = [];
  let dz = 13;
  while (dz < 1900) {
    rows.push(dz);
    dz *= 1.145;
  }
  for (let r = rows.length - 2; r >= 0; r--) {
    const dzNear = rows[r];
    const dzFar = rows[r + 1];
    const zNear = camera.z + dzNear;
    const zFar = camera.z + dzFar;
    const fog = fogAmount(dzFar);
    const segment = Math.floor(zFar / 78);

    for (let b = 0; b < bands.length - 1; b++) {
      const x0 = bands[b];
      const x1 = bands[b + 1];
      const isWall = Math.abs(x0) >= 78 || Math.abs(x1) >= 104;
      const y0 = wallHeightAt(x0);
      const y1 = wallHeightAt(x1);
      const a = project(camera, x0, y0, zFar);
      const c = project(camera, x1, y1, zFar);
      const d = project(camera, x1, y1, zNear);
      const e = project(camera, x0, y0, zNear);
      if (!a || !c || !d || !e) continue;
      let colour;
      if (isWall) {
        colour = ['#2e6b4f', '#3a7d5c', '#2a5f52', '#478a63'][Math.abs(segment + b) % 4];
      } else {
        colour = fieldColours[Math.abs(segment * 3 + b * 7) % fieldColours.length];
        if ((segment + b) % 5 === 0) colour = '#c9d66a';
      }
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.lineTo(e.x, e.y);
      ctx.closePath();
      ctx.fillStyle = mixColour(colour, PALETTE.horizonGlow, fog * 0.75);
      ctx.globalAlpha = 1;
      ctx.fill();
    }

    drawRiverSlice(ctx, camera, zNear, zFar, fog, time);
    if (zFar > COURSE.runwayStart - 60 && zNear < COURSE.runwayEnd + 80) {
      drawRunwaySlice(ctx, camera, course, zNear, zFar, time);
    }
  }
  drawMeadowFlowers(ctx, camera, course, time);
}

function wallHeightAt(x) {
  const over = Math.max(0, Math.abs(x) - COURSE.valleyHalfWidth);
  return Math.min(56, over * 0.85 + over * over * 0.008);
}

function drawRiverSlice(ctx, camera, zNear, zFar, fog, time) {
  const half = 8.5;
  const a = project(camera, riverCentreX(zFar) - half, 0.15, zFar);
  const b = project(camera, riverCentreX(zFar) + half, 0.15, zFar);
  const c = project(camera, riverCentreX(zNear) + half, 0.15, zNear);
  const d = project(camera, riverCentreX(zNear) - half, 0.15, zNear);
  if (!a || !b || !c || !d) return;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fillStyle = mixColour(PALETTE.river, PALETTE.horizonGlow, fog * 0.8);
  ctx.fill();
  if (Math.floor(zFar / 90) % 2 === 0 && a.dz < 900) {
    ctx.strokeStyle = 'rgba(220,250,255,0.55)';
    ctx.lineWidth = Math.max(1, a.scale * 0.7);
    ctx.beginPath();
    ctx.moveTo((a.x + b.x) / 2, a.y);
    ctx.lineTo((c.x + d.x) / 2 + Math.sin(time * 3 + zFar) * 3, c.y);
    ctx.stroke();
  }
}

function drawRunwaySlice(ctx, camera, course, zNear, zFar, time) {
  const rw = course.runway;
  const z0 = Math.max(zNear, rw.zStart);
  const z1 = Math.min(zFar, rw.zEnd);
  if (z1 <= z0) return;
  const a = project(camera, rw.x - rw.halfWidth, 0.3, z1);
  const b = project(camera, rw.x + rw.halfWidth, 0.3, z1);
  const c = project(camera, rw.x + rw.halfWidth, 0.3, z0);
  const d = project(camera, rw.x - rw.halfWidth, 0.3, z0);
  if (!a || !b || !c || !d) return;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fillStyle = '#4a4458';
  ctx.fill();
  // Centreline dashes and glowing edge lights.
  const dashOn = Math.floor(z0 / 46) % 2 === 0;
  if (dashOn) {
    const ca = project(camera, rw.x - 0.8, 0.4, z1);
    const cb = project(camera, rw.x + 0.8, 0.4, z1);
    const cc = project(camera, rw.x + 0.8, 0.4, z0);
    const cd = project(camera, rw.x - 0.8, 0.4, z0);
    if (ca && cb && cc && cd) {
      ctx.beginPath();
      ctx.moveTo(ca.x, ca.y); ctx.lineTo(cb.x, cb.y); ctx.lineTo(cc.x, cc.y); ctx.lineTo(cd.x, cd.y);
      ctx.closePath();
      ctx.fillStyle = '#fff6da';
      ctx.fill();
    }
  }
  if (Math.floor(z0 / 58) !== Math.floor(z1 / 58) || z0 % 58 < 14) {
    for (const side of [-1, 1]) {
      const lamp = project(camera, rw.x + side * (rw.halfWidth + 1.6), 1.1, z0);
      if (!lamp || lamp.dz > 1300) continue;
      const pulse = 0.7 + 0.3 * Math.sin(time * 5 + z0 * 0.1);
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, Math.max(1.6, lamp.scale * 0.85), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,214,110,' + pulse + ')';
      ctx.fill();
    }
  }
}

function drawMeadowFlowers(ctx, camera, course, time) {
  for (const flower of course.meadowFlowers) {
    const dz = flower.z - camera.z;
    if (dz < 30 || dz > 620) continue;
    const p = project(camera, flower.x, wallHeightAt(flower.x) + 0.6, flower.z);
    if (!p || p.x < -10 || p.x > W + 10) continue;
    const size = Math.min(6, Math.max(1, flower.size * p.scale * 0.55));
    const tones = ['#ff9ec4', '#ffd94d', '#ffffff', '#c9a0ff', '#ff9a6b'];
    ctx.globalAlpha = clamp(1.2 - dz / 620, 0.1, 0.95);
    ctx.fillStyle = tones[Math.floor(flower.tone * tones.length) % tones.length];
    ctx.beginPath();
    ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawTrees(ctx, camera, course) {
  for (const tree of course.trees) {
    const dz = tree.z - camera.z;
    if (dz < 46 || dz > 1150) continue;
    const base = project(camera, tree.x, wallHeightAt(tree.x), tree.z);
    if (!base || base.x < -90 || base.x > W + 90) continue;
    const trunkH = tree.height * base.scale;
    const canopyR = Math.min(52, tree.canopy * base.scale);
    if (canopyR < 1.2) continue;
    ctx.strokeStyle = mixColour('#5d4037', PALETTE.horizonGlow, fogAmount(dz) * 0.7);
    ctx.lineWidth = Math.max(1, base.scale * 0.55);
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(base.x, base.y - trunkH);
    ctx.stroke();
    const canopyColours = ['#3f8f57', '#ff9ec4', '#57a65c', '#ffb3d1', '#2e7d5b'];
    const colour = canopyColours[Math.floor(tree.hue * canopyColours.length) % canopyColours.length];
    ctx.fillStyle = mixColour(colour, PALETTE.horizonGlow, fogAmount(dz) * 0.72);
    for (const [ox, oy, r] of [[0, -1, 1], [-0.55, -0.72, 0.68], [0.55, -0.72, 0.68]]) {
      ctx.beginPath();
      ctx.arc(base.x + ox * canopyR, base.y - trunkH + oy * canopyR * 0.55, r * canopyR, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawGreenhouse(ctx, camera, time) {
  // The glass dome and windsock beside the runway's far end.
  const base = project(camera, 34, 0, COURSE.runwayEnd - 120);
  if (!base || base.dz > 1700) return;
  const w = 30 * base.scale;
  const h = 19 * base.scale;
  if (w < 6) return;
  ctx.save();
  ctx.translate(base.x, base.y);
  ctx.beginPath();
  ctx.ellipse(0, 0, w, h, 0, Math.PI, 0);
  ctx.closePath();
  const glass = ctx.createLinearGradient(0, -h, 0, 0);
  glass.addColorStop(0, 'rgba(190,240,255,0.75)');
  glass.addColorStop(1, 'rgba(110,200,170,0.55)');
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,220,0.9)';
  ctx.lineWidth = Math.max(1, base.scale * 0.35);
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.abs(i) / 3 * w, h, 0, Math.PI, 0);
    ctx.stroke();
  }
  for (const t of [0.35, 0.65, 0.88]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, w * Math.sqrt(1 - t * t), h * 0.22, 0, 0, Math.PI * 2);
    ctx.save();
    ctx.translate(0, -h * t);
    ctx.stroke();
    ctx.restore();
  }
  // Warm lamplight inside, and a little keeper's cottage.
  ctx.beginPath();
  ctx.arc(-w * 0.25, -h * 0.32, Math.max(2, w * 0.07), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,214,110,0.95)';
  ctx.fill();
  ctx.fillStyle = '#7a4a3a';
  ctx.fillRect(w * 0.72, -h * 0.34, w * 0.42, h * 0.34);
  ctx.beginPath();
  ctx.moveTo(w * 0.66, -h * 0.34);
  ctx.lineTo(w * 0.93, -h * 0.58);
  ctx.lineTo(w * 1.2, -h * 0.34);
  ctx.closePath();
  ctx.fillStyle = '#a34a5e';
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(w * 0.86, -h * 0.24, w * 0.12, h * 0.14);
  ctx.restore();

  const sock = project(camera, -22, 0, COURSE.runwayStart + 90);
  if (sock && sock.dz < 1400) {
    const poleH = 13 * sock.scale;
    ctx.strokeStyle = '#e8e0d0';
    ctx.lineWidth = Math.max(1, sock.scale * 0.3);
    ctx.beginPath();
    ctx.moveTo(sock.x, sock.y);
    ctx.lineTo(sock.x, sock.y - poleH);
    ctx.stroke();
    const flutter = Math.sin(time * 7) * sock.scale * 0.8;
    ctx.beginPath();
    ctx.moveTo(sock.x, sock.y - poleH);
    ctx.lineTo(sock.x + 7 * sock.scale, sock.y - poleH + sock.scale * 1.1 + flutter);
    ctx.lineTo(sock.x, sock.y - poleH + sock.scale * 2.1);
    ctx.closePath();
    ctx.fillStyle = '#ff8c42';
    ctx.fill();
  }
}

export function drawBloom(ctx, camera, bloom, time, isObjective) {
  const base = project(camera, bloom.x, 0, bloom.z);
  const head = project(camera, bloom.x, bloom.stemHeight, bloom.z);
  if (!base || !head || head.dz > 1600) return;
  const sway = Math.sin(time * 0.9 + bloom.swayPhase) * head.scale * 1.6;
  const headX = head.x + sway;
  const headY = head.y;
  const radius = bloom.headRadius * head.scale;
  if (radius < 1.5) return;
  const fog = fogAmount(head.dz);

  // Stem with two broad leaves.
  ctx.strokeStyle = mixColour('#2e7d4f', PALETTE.horizonGlow, fog * 0.7);
  ctx.lineWidth = Math.max(1.2, head.scale * 1.1);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.quadraticCurveTo(base.x + sway * 0.3, (base.y + headY) / 2, headX, headY + radius * 0.5);
  ctx.stroke();
  ctx.fillStyle = mixColour('#3f9e5f', PALETTE.horizonGlow, fog * 0.7);
  for (const side of [-1, 1]) {
    const leafY = lerp(base.y, headY, 0.38);
    const leafW = radius * 1.15;
    ctx.beginPath();
    ctx.ellipse(base.x + side * leafW * 0.55, leafY, leafW * 0.62, radius * 0.26, side * -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const open = bloom.openAmount;
  if (open > 0.02) {
    // Woken bloom: a halo of light and drifting pollen motes.
    const halo = ctx.createRadialGradient(headX, headY, radius * 0.2, headX, headY, radius * 2.6);
    halo.addColorStop(0, 'rgba(255,225,140,' + (0.55 * open) + ')');
    halo.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(headX, headY, radius * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Petals: closed bud points up; open bloom spreads into a star.
  const petalCount = 8;
  for (let i = 0; i < petalCount; i++) {
    const spread = (i / petalCount) * Math.PI * 2 + bloom.swayPhase;
    const closedAngle = -Math.PI / 2 + Math.sin(spread) * 0.42;
    const openAngle = spread;
    const angle = lerp(closedAngle, openAngle, open);
    const length = radius * lerp(1.25, 1.5, open);
    const width = radius * lerp(0.34, 0.52, open);
    const px = headX + Math.cos(angle) * length * 0.62;
    const py = headY + Math.sin(angle) * length * 0.62 - (1 - open) * radius * 0.35;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle + Math.PI / 2);
    const petalGrad = ctx.createLinearGradient(0, -length / 2, 0, length / 2);
    petalGrad.addColorStop(0, mixColour(bloom.petals[1], PALETTE.horizonGlow, fog * 0.65));
    petalGrad.addColorStop(1, mixColour(bloom.petals[0], PALETTE.horizonGlow, fog * 0.65));
    ctx.fillStyle = petalGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, width / 2, length / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = Math.max(0.6, head.scale * 0.18);
    ctx.beginPath();
    ctx.moveTo(0, -length / 2);
    ctx.lineTo(0, length / 2);
    ctx.stroke();
    ctx.restore();
  }

  // Golden heart.
  ctx.beginPath();
  ctx.arc(headX, headY - (1 - open) * radius * 0.2, radius * lerp(0.3, 0.46, open), 0, Math.PI * 2);
  ctx.fillStyle = mixColour(bloom.petals[2], PALETTE.horizonGlow, fog * 0.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,90,20,0.55)';
  ctx.lineWidth = Math.max(0.8, head.scale * 0.25);
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + time * (bloom.dusted ? 1.6 : 0.2);
    const rr = radius * 0.3;
    ctx.beginPath();
    ctx.arc(headX + Math.cos(a) * rr, headY + Math.sin(a) * rr * 0.7, Math.max(0.8, radius * 0.055), 0, Math.PI * 2);
    ctx.fillStyle = '#fff3c4';
    ctx.fill();
  }

  if (isObjective && !bloom.dusted && head.dz < 235) {
    const bob = Math.sin(time * 3.2) * 6;
    ctx.save();
    ctx.translate(headX, headY - radius * 2.15 + bob);
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(-11, -4);
    ctx.lineTo(11, -4);
    ctx.closePath();
    ctx.fillStyle = PALETTE.pollenGold;
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,0,0.8)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = '700 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff7e8';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 5;
    ctx.fillText(bloom.name.toUpperCase(), 0, -16);
    ctx.restore();
  }
}

export function drawRing(ctx, camera, ring, time, isNext) {
  const p = project(camera, ring.x, ring.y, ring.z);
  if (!p || p.dz > 1500) return;
  const radius = ring.radius * p.scale;
  if (radius < 2) return;
  const fog = fogAmount(p.dz);
  ctx.save();
  ctx.translate(p.x, p.y);
  if (ring.taken) {
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = PALETTE.good;
    ctx.lineWidth = Math.max(1.5, p.scale * 0.7);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-radius * 0.4, 0);
    ctx.lineTo(-radius * 0.1, radius * 0.35);
    ctx.lineTo(radius * 0.45, -radius * 0.35);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (ring.missed) ctx.globalAlpha = 0.28;

  const pulse = isNext ? 1 + Math.sin(time * 4.5) * 0.045 : 1;
  const r = radius * pulse;
  const glow = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r * 1.45);
  glow.addColorStop(0, 'rgba(255,215,80,0)');
  glow.addColorStop(0.72, 'rgba(255,205,60,' + (isNext ? 0.5 : 0.28) + ')');
  glow.addColorStop(1, 'rgba(255,205,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = mixColour(PALETTE.pollenGold, PALETTE.horizonGlow, fog * 0.6);
  ctx.lineWidth = Math.max(2, p.scale * 1.15);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1, p.scale * 0.4);
  ctx.beginPath();
  ctx.arc(0, 0, r - Math.max(2, p.scale * 0.9), 0, Math.PI * 2);
  ctx.stroke();

  // Orbiting pollen sparks and inward chevrons say "fly through me".
  for (let i = 0; i < 10; i++) {
    const a = ring.spin + time * 1.8 + i * (Math.PI * 2 / 10);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, Math.max(1, p.scale * 0.42), 0, Math.PI * 2);
    ctx.fillStyle = '#fff3c4';
    ctx.fill();
  }
  if (isNext && p.dz < 560) {
    ctx.fillStyle = 'rgba(255,240,200,0.95)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      const cx = side * r * 0.72;
      ctx.moveTo(cx - side * r * 0.16, -r * 0.18);
      ctx.lineTo(cx + side * r * 0.05, 0);
      ctx.lineTo(cx - side * r * 0.16, r * 0.18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.font = '700 ' + Math.max(12, Math.min(20, p.scale * 3.2)) + 'px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 5;
    ctx.fillText('POLLEN RING · ' + Math.round(p.dz) + ' m', 0, -r - 14);
  }
  ctx.restore();
}

export function drawBeeSwarm(ctx, camera, swarm, time) {
  const centre = beeSwarmCentre(swarm, time);
  const p = project(camera, centre.x, centre.y, centre.z);
  if (!p || p.dz > 1200) return;
  const radius = 8.5 * p.scale;
  if (radius < 3) return;
  ctx.save();
  ctx.globalAlpha = swarm.stung ? 0.45 : 0.9;
  ctx.strokeStyle = 'rgba(255,107,107,0.75)';
  ctx.setLineDash([7, 7]);
  ctx.lineDashOffset = -time * 26;
  ctx.lineWidth = Math.max(1.4, p.scale * 0.4);
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < swarm.beeCount; i++) {
    const a = time * (2.1 + i * 0.23) + i * 1.256;
    const bx = p.x + Math.cos(a) * radius * 0.62;
    const by = p.y + Math.sin(a * 1.6) * radius * 0.42;
    drawSingleBee(ctx, bx, by, Math.max(3.5, p.scale * 2.7), time, i);
  }
  if (p.dz < 300 && p.dz > 80 && !swarm.stung) {
    ctx.font = '700 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd9d9';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 5;
    ctx.fillText('BEE GUARDS', p.x, p.y + radius + 20);
  }
  ctx.restore();
}

function drawSingleBee(ctx, x, y, size, time, index) {
  ctx.save();
  ctx.translate(x, y);
  const flap = Math.sin(time * 42 + index * 2.1) * 0.7;
  ctx.fillStyle = 'rgba(230,250,255,0.75)';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.55 + flap * 0.4));
    ctx.beginPath();
    ctx.ellipse(side * size * 0.62, -size * 0.42, size * 0.62, size * 0.3, side * -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.95, size * 0.72, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.beeBody;
  ctx.fill();
  ctx.fillStyle = PALETTE.beeStripe;
  for (const ox of [-0.38, 0.02, 0.42]) {
    ctx.fillRect(ox * size - size * 0.13, -size * 0.66, size * 0.26, size * 1.32);
  }
  ctx.beginPath();
  ctx.arc(size * 0.95, -size * 0.08, size * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = '#3a2a18';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(size * 1.08, -size * 0.2, size * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

export function drawGustRibbons(ctx, camera, course, time, planeZ) {
  for (const gust of course.gusts) {
    if (planeZ > gust.zEnd + 60 || planeZ < gust.zStart - 900) continue;
    for (let i = 0; i < 4; i++) {
      const z = gust.zStart + i * 62 + ((time * 46) % 62);
      const y = 18 + i * 13;
      const x = Math.sin(z * 0.01 + i) * 26;
      const p = project(camera, x, y, z);
      if (!p || p.dz > 1000 || p.dz < 115) continue;
      const len = 15 * p.scale;
      const dir = Math.sign(gust.push);
      ctx.save();
      ctx.globalAlpha = clamp(1 - p.dz / 1000, 0.08, 0.75);
      ctx.strokeStyle = '#eafcff';
      ctx.lineWidth = Math.max(1.2, p.scale * 0.5);
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const sx = p.x + dir * (s / 4 - 0.5) * len;
        const sy = p.y + Math.sin(s * 1.7 + time * 6 + i) * p.scale * 1.6;
        if (s === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      // Arrowhead showing which way the wind will shove you.
      ctx.beginPath();
      const tipX = p.x + dir * len * 0.62;
      ctx.moveTo(tipX, p.y);
      ctx.lineTo(tipX - dir * p.scale * 3.2, p.y - p.scale * 2);
      ctx.lineTo(tipX - dir * p.scale * 3.2, p.y + p.scale * 2);
      ctx.closePath();
      ctx.fillStyle = '#eafcff';
      ctx.fill();
      ctx.restore();
    }
  }
}

// ---- Particles: pollen sparkles, petal bursts, wing-tip trails, sting stars.
export class ParticleField {
  constructor() {
    this.particles = [];
    this.scorePops = [];
  }

  burst(x, y, z, count, colours, speed = 9, life = 1.1, gravity = -3) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const up = Math.random() * 0.9;
      this.particles.push({
        x, y, z,
        vx: Math.cos(a) * speed * Math.random(),
        vy: up * speed * 0.8,
        vz: Math.sin(a) * speed * 0.5,
        life: life * (0.55 + Math.random() * 0.7),
        age: 0,
        size: 0.35 + Math.random() * 0.75,
        colour: colours[Math.floor(Math.random() * colours.length)],
        gravity,
      });
    }
  }

  trailPuff(x, y, z, colour) {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 1.4,
      y: y + (Math.random() - 0.5) * 0.8,
      z,
      vx: (Math.random() - 0.5) * 2, vy: 1.2, vz: -4,
      life: 0.85, age: 0, size: 0.5 + Math.random() * 0.6,
      colour, gravity: 1.5,
    });
  }

  scorePop(points, x, y, z, label) {
    this.scorePops.push({ points, x, y, z, label, age: 0, life: 1.7 });
  }

  update(dt) {
    for (const p of this.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy += p.gravity * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const pop of this.scorePops) pop.age += dt;
    this.scorePops = this.scorePops.filter((pop) => pop.age < pop.life);
  }

  draw(ctx, camera) {
    for (const p of this.particles) {
      const proj = project(camera, p.x, p.y, p.z);
      if (!proj || proj.dz > 900) continue;
      const fade = 1 - p.age / p.life;
      ctx.globalAlpha = fade * 0.95;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, Math.max(1, p.size * proj.scale), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const pop of this.scorePops) {
      const proj = project(camera, pop.x, pop.y + pop.age * 7, pop.z);
      if (!proj) continue;
      const fade = 1 - pop.age / pop.life;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 6;
      ctx.font = '800 30px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ffd94d';
      ctx.fillText('+' + pop.points.toLocaleString('en-US'), proj.x, proj.y);
      ctx.font = '700 16px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#fff7e8';
      ctx.fillText(pop.label, proj.x, proj.y + 22);
      ctx.restore();
    }
  }
}

// ---- The glasswing herself, drawn from a rear three-quarter chase view.
export function drawGlasswingPlane(ctx, sortie, time, cameraMode) {
  const plane = sortie.plane;
  if (cameraMode === 'cockpit') {
    drawCockpitView(ctx, sortie, time);
    return;
  }
  const bobY = Math.sin(time * 2.1) * 3;
  const cx = W / 2 - plane.bank * 26;
  const cy = 500 + bobY - plane.pitch * 46;
  const scale = 0.84;

  // Ground shadow keeps altitude readable at a glance.
  const shadow = project(
    { x: plane.x * 0.62, y: plane.y + 6.5, z: plane.z - 16, horizonY: 296 + plane.pitch * 120 },
    plane.x, 0.2, plane.z + 26,
  );
  if (shadow && plane.y < 58) {
    ctx.save();
    ctx.globalAlpha = clamp(0.42 - plane.y * 0.005, 0.05, 0.4);
    ctx.fillStyle = '#14301f';
    ctx.beginPath();
    ctx.ellipse(shadow.x, shadow.y, 86 * (1 - plane.y / 140), 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.72);
  ctx.scale(scale, scale);

  const invulnFlash = sortie.invulnerableFor > 0 && Math.floor(time * 14) % 2 === 0;
  if (invulnFlash) ctx.globalAlpha = 0.55;

  drawGlassWing(ctx, -1, plane, time, 30);   // lower wing, left
  drawGlassWing(ctx, 1, plane, time, 30);    // lower wing, right

  // Tailplane and striped rudder.
  ctx.fillStyle = PALETTE.planeBody;
  ctx.beginPath();
  ctx.ellipse(0, 34, 74, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.beginPath();
  ctx.moveTo(-7, 38);
  ctx.quadraticCurveTo(-9, -8, 0, -22);
  ctx.quadraticCurveTo(10, -8, 8, 38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(-8, 6, 17, 7);
  ctx.fillRect(-8, 22, 17, 7);

  // Fuselage: cream teardrop tapering to the nose ahead.
  const bodyGrad = ctx.createLinearGradient(-34, 0, 34, 0);
  bodyGrad.addColorStop(0, '#e8dcc8');
  bodyGrad.addColorStop(0.5, PALETTE.planeBody);
  bodyGrad.addColorStop(1, '#d9c9ae');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(30, -86, 33, -28);
  ctx.quadraticCurveTo(34, 26, 15, 52);
  ctx.quadraticCurveTo(0, 62, -15, 52);
  ctx.quadraticCurveTo(-34, 26, -33, -28);
  ctx.quadraticCurveTo(-30, -86, 0, -118);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,60,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Pink cheatline and pollen hopper with its golden fill level.
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.beginPath();
  ctx.ellipse(0, 18, 31, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(90,50,30,0.9)';
  roundRect(ctx, -17, 30, 34, 22, 7);
  ctx.fill();
  const pollenFrac = sortie.pollen / 3;
  if (pollenFrac > 0) {
    ctx.fillStyle = PALETTE.pollenGold;
    roundRect(ctx, -14, 49 - pollenFrac * 16, 28, pollenFrac * 16, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#fff7e8';
  ctx.font = '700 10px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POLLEN', 0, 27);

  drawGlassWing(ctx, -1, plane, time, -34);  // upper wing, left
  drawGlassWing(ctx, 1, plane, time, -34);   // upper wing, right
  // Wing struts.
  ctx.strokeStyle = 'rgba(90,60,40,0.85)';
  ctx.lineWidth = 3.4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 22, -30);
    ctx.lineTo(side * 88, -44);
    ctx.moveTo(side * 22, 24);
    ctx.lineTo(side * 84, 16);
    ctx.stroke();
  }

  // Canopy, pilot and fluttering scarf.
  const canopyGrad = ctx.createRadialGradient(-8, -66, 4, 0, -56, 34);
  canopyGrad.addColorStop(0, 'rgba(225,250,255,0.95)');
  canopyGrad.addColorStop(0.55, 'rgba(150,220,245,0.72)');
  canopyGrad.addColorStop(1, 'rgba(90,160,210,0.55)');
  ctx.fillStyle = canopyGrad;
  ctx.beginPath();
  ctx.ellipse(0, -52, 24, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,110,150,0.8)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -58, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#8a5a3b';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -63, 11.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fillStyle = '#5d3a24';
  ctx.fill();
  ctx.strokeStyle = '#ff8c42';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6, -46);
  const scarfWave = Math.sin(time * 11) * 7;
  ctx.quadraticCurveTo(30, -34 + scarfWave, 52, -22 - scarfWave);
  ctx.stroke();
  ctx.lineCap = 'butt';

  // Nose, spinner and the blurred propeller disc ahead.
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.beginPath();
  ctx.ellipse(0, -112, 17, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(0, -122);
  ctx.globalAlpha *= 0.32;
  ctx.fillStyle = '#fff7e8';
  ctx.beginPath();
  ctx.ellipse(0, 0, 78, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = invulnFlash ? 0.5 : 0.85;
  ctx.rotate(Math.sin(plane.propellerAngle) * 0.16);
  ctx.fillStyle = 'rgba(70,45,30,0.9)';
  ctx.beginPath();
  ctx.ellipse(-44, 0, 44, 6.5, -0.1, 0, Math.PI * 2);
  ctx.ellipse(44, 0, 44, 6.5, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Landing gear with flower-petal wheel spats.
  ctx.strokeStyle = 'rgba(70,50,40,0.9)';
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 16, 34);
    ctx.lineTo(side * 40, 66);
    ctx.stroke();
    ctx.fillStyle = PALETTE.planeTrim;
    ctx.beginPath();
    ctx.ellipse(side * 42, 70, 13, 17, side * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.ellipse(side * 42, 76, 9, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Navigation lights: red left, green right, strobing tail.
  const blink = Math.floor(time * 2.4) % 2 === 0;
  glowDot(ctx, -196, -52, '#ff5252', blink ? 7 : 4);
  glowDot(ctx, 196, -52, '#52ff8a', blink ? 7 : 4);
  if (Math.floor(time * 3) % 3 === 0) glowDot(ctx, 0, 56, '#ffffff', 6);

  ctx.restore();
}

function drawGlassWing(ctx, side, plane, time, rootY) {
  // Translucent dragonfly wing with veins and a pink tip — the namesake.
  const flex = Math.sin(time * 6 + side) * 3 - Math.abs(plane.bank) * 9;
  const tipX = side * 198;
  const tipY = rootY - 22 + flex;
  const grad = ctx.createLinearGradient(0, rootY, tipX, tipY);
  grad.addColorStop(0, 'rgba(215,248,255,0.78)');
  grad.addColorStop(0.75, PALETTE.planeWing);
  grad.addColorStop(1, 'rgba(255,170,205,0.65)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(side * 14, rootY - 15);
  ctx.quadraticCurveTo(side * 112, rootY - 38 + flex * 0.5, tipX, tipY);
  ctx.quadraticCurveTo(side * 150, rootY + 20 + flex * 0.4, side * 96, rootY + 22);
  ctx.quadraticCurveTo(side * 44, rootY + 20, side * 14, rootY + 13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.planeWingEdge;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140,220,245,0.75)';
  ctx.lineWidth = 1.4;
  for (const t of [0.3, 0.55, 0.8]) {
    ctx.beginPath();
    ctx.moveTo(side * 18, rootY - 4);
    ctx.quadraticCurveTo(side * (60 + t * 70), rootY - 16 + flex * t, side * (30 + t * 162), tipY + 14 * t);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(232,79,122,0.9)';
  ctx.beginPath();
  ctx.ellipse(tipX - side * 12, tipY + 3, 15, 7, side * -0.25, 0, Math.PI * 2);
  ctx.fill();
}

function drawCockpitView(ctx, sortie, time) {
  const plane = sortie.plane;
  // Nose and propeller low in frame; the dashboard is drawn by the HUD.
  ctx.save();
  ctx.translate(W / 2 - plane.bank * 18, H - 118 + plane.pitch * 26);
  ctx.rotate(plane.bank * 0.34);
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = '#fff7e8';
  ctx.beginPath();
  ctx.ellipse(0, -66, 185, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = 'rgba(70,45,30,0.72)';
  ctx.save();
  ctx.translate(0, -66);
  ctx.rotate(Math.sin(plane.propellerAngle) * 0.12);
  ctx.beginPath();
  ctx.ellipse(-84, 0, 84, 9, -0.06, 0, Math.PI * 2);
  ctx.ellipse(84, 0, 84, 9, 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const noseGrad = ctx.createLinearGradient(-70, 0, 70, 0);
  noseGrad.addColorStop(0, '#e8dcc8');
  noseGrad.addColorStop(0.5, PALETTE.planeBody);
  noseGrad.addColorStop(1, '#d9c9ae');
  ctx.fillStyle = noseGrad;
  ctx.beginPath();
  ctx.moveTo(-72, 130);
  ctx.quadraticCurveTo(-58, -30, 0, -62);
  ctx.quadraticCurveTo(58, -30, 72, 130);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.beginPath();
  ctx.ellipse(0, -58, 30, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(0, -66, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Canopy frame struts at the screen edges.
  ctx.strokeStyle = 'rgba(46,30,54,0.92)';
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(-8, H);
  ctx.quadraticCurveTo(66, H * 0.42, 150, -12);
  ctx.moveTo(W + 8, H);
  ctx.quadraticCurveTo(W - 66, H * 0.42, W - 150, -12);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,140,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(4, H);
  ctx.quadraticCurveTo(76, H * 0.42, 158, -12);
  ctx.moveTo(W - 4, H);
  ctx.quadraticCurveTo(W - 76, H * 0.42, W - 158, -12);
  ctx.stroke();
  // The pilot's scarf snapping in the slipstream, bottom corner.
  ctx.strokeStyle = '#ff8c42';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(W - 128, H - 44);
  ctx.quadraticCurveTo(W - 196, H - 78 + Math.sin(time * 10) * 12, W - 272, H - 58 - Math.sin(time * 10) * 14);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function glowDot(ctx, x, y, colour, radius) {
  const halo = ctx.createRadialGradient(x, y, 1, x, y, radius * 2.6);
  halo.addColorStop(0, colour);
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function drawWorld(ctx, sortie, time, particles, cameraMode) {
  const plane = sortie.plane;
  const course = sortie.course;
  const camera = makeCamera(plane, time);
  if (sortie.shake > 0) {
    camera.x += (Math.random() - 0.5) * sortie.shake * 2.4;
    camera.horizonY += (Math.random() - 0.5) * sortie.shake * 13;
  }

  drawSky(ctx, camera, time);
  drawCloudLayer(ctx, camera, course, time);
  drawMountainRidges(ctx, camera);
  drawValleyFloor(ctx, camera, course, time);
  drawGreenhouse(ctx, camera, time);
  drawTrees(ctx, camera, course);

  // Depth-sorted course furniture: blooms, rings, bees, gust ribbons.
  const objective = course.blooms.find((b) => !b.dusted && b.z > plane.z - 60);
  const nextRing = course.rings.find((r) => !r.taken && !r.missed && r.z > plane.z - 10);
  const drawables = [];
  for (const bloom of course.blooms) drawables.push({ z: bloom.z, draw: () => drawBloom(ctx, camera, bloom, time, bloom === objective) });
  for (const ring of course.rings) drawables.push({ z: ring.z, draw: () => drawRing(ctx, camera, ring, time, ring === nextRing) });
  for (const swarm of course.beeSwarms) drawables.push({ z: swarm.z, draw: () => drawBeeSwarm(ctx, camera, swarm, time) });
  drawables.sort((a, b) => b.z - a.z);
  for (const item of drawables) item.draw();

  drawGustRibbons(ctx, camera, course, time, plane.z);
  particles.draw(ctx, camera);
  drawGlasswingPlane(ctx, sortie, time, cameraMode);
  return camera;
}
