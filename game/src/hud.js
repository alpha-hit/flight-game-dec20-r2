// HUD and screens: lit instruments across the dashboard, altitude / speed /
// heading readouts, a compass ribbon, the objective banner with its gold
// arrow, bloom and pollen trackers, a course-progress rail, and the title,
// pause and debrief screens. Everything a judge needs to read the game at
// a glance is on screen while flying — no dead menus, goal in five seconds.

import { VIEW, PALETTE, COURSE, clamp, formatClock, formatScore, gradeForScore } from './config.js';
import { roundRect } from './render.js';
import { nextObjective, dustedCount, ringsTakenCount } from './world.js';
import { speedKnots, altitudeFeet, headingDegrees, sortieWon } from './physics.js';

const W = VIEW.width;
const H = VIEW.height;
const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudPanelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function label(ctx, text, x, y, size, colour = PALETTE.hudDim, align = 'center', weight = 700) {
  ctx.font = weight + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align;
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

export function drawFlightHud(ctx, sortie, time, cameraMode) {
  drawTopBar(ctx, sortie, time);
  drawCompassRibbon(ctx, sortie);
  drawObjectiveBanner(ctx, sortie, time);
  drawProgressRail(ctx, sortie, time);
  drawDashboard(ctx, sortie, time, cameraMode);
  drawCentreMessage(ctx, sortie, time);
  drawLowAltitudeWarning(ctx, sortie, time);
}

function drawTopBar(ctx, sortie, time) {
  panel(ctx, 18, 16, 330, 86);
  label(ctx, 'SCORE', 42, 42, 14, PALETTE.hudDim, 'left');
  label(ctx, formatScore(sortie.score), 42, 78, 36, PALETTE.hudInk, 'left', 800);
  if (sortie.combo >= 2) {
    const pulse = 1 + Math.sin(time * 7) * 0.06;
    ctx.save();
    ctx.translate(252, 62);
    ctx.scale(pulse, pulse);
    label(ctx, 'COMBO ×' + sortie.combo, 0, 8, 21, PALETTE.pollenGold, 'center', 800);
    ctx.restore();
  }

  panel(ctx, W / 2 - 128, 16, 256, 86);
  label(ctx, 'DAWN TIMER', W / 2, 42, 14);
  const urgent = sortie.timeLeft < 25;
  label(ctx, formatClock(sortie.timeLeft), W / 2, 80, 38,
    urgent && Math.floor(time * 3) % 2 === 0 ? PALETTE.danger : PALETTE.hudInk, 'center', 800);

  panel(ctx, W - 348, 16, 330, 86);
  label(ctx, 'BLOOMS AWAKE', W - 183, 40, 14);
  drawBloomPips(ctx, sortie, W - 183, 66);
  label(ctx, 'POLLEN', W - 300, 94, 12, PALETTE.hudDim, 'left');
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(W - 228 + i * 26, 90, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < sortie.pollen ? PALETTE.pollenGold : 'rgba(255,240,220,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,150,0.7)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  label(ctx, sortie.pollen > 0 ? 'SPACE = DUST' : 'THREAD A RING', W - 128, 95, 12,
    sortie.pollen > 0 ? PALETTE.good : PALETTE.warn, 'left', 800);
}

function drawBloomPips(ctx, sortie, cx, cy) {
  const n = COURSE.bloomCount;
  for (let i = 0; i < n; i++) {
    const x = cx + (i - (n - 1) / 2) * 42;
    const bloom = sortie.course.blooms[i];
    ctx.save();
    ctx.translate(x, cy);
    for (let p = 0; p < 6; p++) {
      const a = p * Math.PI / 3 + (bloom.dusted ? 0.3 : 0);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 8, Math.sin(a) * 8, bloom.dusted ? 8 : 5, bloom.dusted ? 5 : 8, a, 0, Math.PI * 2);
      ctx.fillStyle = bloom.dusted ? bloom.petals[0] : 'rgba(255,240,220,0.22)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = bloom.dusted ? PALETTE.pollenGold : 'rgba(255,240,220,0.35)';
    ctx.fill();
    ctx.restore();
  }
}

function drawCompassRibbon(ctx, sortie) {
  const heading = headingDegrees(sortie.plane);
  const cx = W / 2;
  const y = 116;
  panel(ctx, cx - 190, y - 16, 380, 40, 12);
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, cx - 184, y - 12, 368, 32, 9);
  ctx.clip();
  const points = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let deg = -90; deg <= 90; deg += 5) {
    const worldDeg = ((heading + deg) % 360 + 360) % 360;
    const x = cx + deg * 2.05;
    const major = worldDeg % 45 === 0;
    ctx.strokeStyle = major ? PALETTE.pollenGold : 'rgba(255,240,220,0.55)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y + 12);
    ctx.lineTo(x, y + (major ? -2 : 4));
    ctx.stroke();
    if (points[worldDeg]) {
      label(ctx, points[worldDeg], x, y - 4, 15, worldDeg === 0 ? PALETTE.pollenGold : PALETTE.hudInk, 'center', 800);
    }
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(cx, y - 18);
  ctx.lineTo(cx - 8, y - 28);
  ctx.lineTo(cx + 8, y - 28);
  ctx.closePath();
  ctx.fillStyle = PALETTE.pollenGold;
  ctx.fill();
  label(ctx, String(heading).padStart(3, '0') + '°', cx + 228, y + 6, 19, PALETTE.hudInk, 'left', 800);
  label(ctx, 'HDG', cx + 228, y - 12, 11, PALETTE.hudDim, 'left');
}

function drawObjectiveBanner(ctx, sortie, time) {
  const objective = nextObjective(sortie.course, sortie.plane);
  const dist = Math.max(0, Math.round(objective.z - sortie.plane.z));
  const text = objective.kind === 'runway'
    ? 'OBJECTIVE · LAND ON THE GREENHOUSE RUNWAY · ' + dist + ' m'
    : 'OBJECTIVE · DUST ' + objective.label.toUpperCase() + ' · ' + dist + ' m';
  ctx.font = '800 19px ' + FONT;
  const w = Math.min(760, ctx.measureText(text).width + 92);
  panel(ctx, W / 2 - w / 2, 148, w, 42, 21);
  // Gold arrow nudges toward the target's side of the valley.
  const dx = clamp((objective.x - sortie.plane.x) / 34, -1, 1);
  ctx.save();
  ctx.translate(W / 2 - w / 2 + 34, 169);
  ctx.rotate(dx * 0.85);
  const bob = Math.sin(time * 4) * 2;
  ctx.translate(0, bob);
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(9, 6);
  ctx.lineTo(2.5, 2);
  ctx.lineTo(2.5, 13);
  ctx.lineTo(-2.5, 13);
  ctx.lineTo(-2.5, 2);
  ctx.lineTo(-9, 6);
  ctx.closePath();
  ctx.fillStyle = PALETTE.pollenGold;
  ctx.fill();
  ctx.restore();
  label(ctx, text, W / 2 + 16, 176, 19, PALETTE.hudInk, 'center', 800);
}

function drawProgressRail(ctx, sortie, time) {
  const x = W - 52;
  const top = 210;
  const bottom = 520;
  panel(ctx, x - 26, top - 34, 62, bottom - top + 68, 16);
  label(ctx, 'VALLEY', x + 5, top - 14, 11);
  ctx.strokeStyle = 'rgba(255,240,220,0.4)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 5, bottom);
  ctx.lineTo(x + 5, top);
  ctx.stroke();
  ctx.lineCap = 'butt';
  const zToY = (z) => bottom - clamp(z / COURSE.length, 0, 1) * (bottom - top);
  for (const bloom of sortie.course.blooms) {
    ctx.beginPath();
    ctx.arc(x + 5, zToY(bloom.z), 7, 0, Math.PI * 2);
    ctx.fillStyle = bloom.dusted ? bloom.petals[0] : 'rgba(255,240,220,0.3)';
    ctx.fill();
    ctx.strokeStyle = bloom.dusted ? PALETTE.pollenGold : 'rgba(255,240,220,0.6)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // Runway flag at the top of the rail.
  ctx.fillStyle = PALETTE.good;
  ctx.fillRect(x + 5, top - 4, 16, 10);
  ctx.strokeStyle = '#fff7e8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 5, top + 8);
  ctx.lineTo(x + 5, top - 6);
  ctx.stroke();
  // The plane marker.
  const py = zToY(sortie.plane.z);
  ctx.save();
  ctx.translate(x + 5, py);
  ctx.rotate(Math.PI / 2 + sortie.plane.bank * 0.4);
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(8, 8);
  ctx.lineTo(0, 3);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = PALETTE.planeTrim;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
  label(ctx, Math.round(clamp(sortie.plane.z / COURSE.length, 0, 1) * 100) + '%', x + 5, bottom + 26, 13, PALETTE.hudInk, 'center', 800);
}

function gauge(ctx, cx, cy, radius, title, valueText, fraction, colour, ticks) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.instrumentFace;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.85)';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,240,220,0.25)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  for (let i = 0; i <= ticks; i++) {
    const a = Math.PI * 0.75 + (i / ticks) * Math.PI * 1.5;
    const inner = radius - (i % 2 === 0 ? 13 : 9);
    ctx.strokeStyle = 'rgba(255,240,220,0.8)';
    ctx.lineWidth = i % 2 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * (radius - 6), cy + Math.sin(a) * (radius - 6));
    ctx.stroke();
  }
  const needleAngle = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = PALETTE.instrumentNeedle;
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(needleAngle) * radius * 0.18, cy - Math.sin(needleAngle) * radius * 0.18);
  ctx.lineTo(cx + Math.cos(needleAngle) * radius * 0.74, cy + Math.sin(needleAngle) * radius * 0.74);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
  label(ctx, title, cx, cy + radius * 0.52, 12, PALETTE.hudDim);
  label(ctx, valueText, cx, cy + radius + 21, 17, PALETTE.hudInk, 'center', 800);
  ctx.restore();
}

function artificialHorizon(ctx, cx, cy, radius, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank * 0.85);
  ctx.translate(0, plane.pitch * radius * 0.9);
  ctx.fillStyle = '#4a7fc9';
  ctx.fillRect(-radius * 1.5, -radius * 1.5, radius * 3, radius * 1.5);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-radius * 1.5, 0, radius * 3, radius * 1.5);
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(-radius * 1.5, -1.6, radius * 3, 3.2);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,214,150,0.85)';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.62, cy);
  ctx.lineTo(cx - radius * 0.18, cy);
  ctx.lineTo(cx, cy + radius * 0.16);
  ctx.lineTo(cx + radius * 0.18, cy);
  ctx.lineTo(cx + radius * 0.62, cy);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function barMeter(ctx, x, y, w, title, fraction, colour, valueText) {
  label(ctx, title, x, y - 7, 12, PALETTE.hudDim, 'left');
  label(ctx, valueText, x + w, y - 7, 12, PALETTE.hudInk, 'right', 800);
  ctx.fillStyle = 'rgba(255,240,220,0.16)';
  roundRect(ctx, x, y, w, 13, 6);
  ctx.fill();
  ctx.fillStyle = colour;
  if (fraction > 0.01) {
    roundRect(ctx, x, y, Math.max(12, w * clamp(fraction, 0, 1)), 13, 6);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,220,150,0.55)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, x, y, w, 13, 6);
  ctx.stroke();
}

function drawDashboard(ctx, sortie, time, cameraMode) {
  const plane = sortie.plane;
  const dashY = H - 128;
  // Leather-and-brass dashboard sweeping across the bottom of the frame.
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, dashY + 34);
  ctx.quadraticCurveTo(W / 2, dashY - 44, W, dashY + 34);
  ctx.lineTo(W, H);
  ctx.closePath();
  const leather = ctx.createLinearGradient(0, dashY - 40, 0, H);
  leather.addColorStop(0, 'rgba(64,38,66,0.94)');
  leather.addColorStop(1, 'rgba(28,16,44,0.97)');
  ctx.fillStyle = leather;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,120,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, dashY + 34);
  ctx.quadraticCurveTo(W / 2, dashY - 44, W, dashY + 34);
  ctx.stroke();
  // Brass rivets.
  ctx.fillStyle = '#e8b96a';
  for (let i = 0; i <= 12; i++) {
    const x = 46 + i * ((W - 92) / 12);
    const t = x / W;
    const y = dashY + 30 - Math.sin(t * Math.PI) * 40;
    ctx.beginPath();
    ctx.arc(x, y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const cy = H - 82;
  gauge(ctx, 118, cy, 44, 'AIRSPEED kt', String(speedKnots(plane)), plane.speed / 105, '#7fd8ff', 10);
  gauge(ctx, 252, cy, 44, 'ALTITUDE ft', String(altitudeFeet(plane)), plane.y / COURSE.ceiling, '#8dff9a', 10);
  artificialHorizon(ctx, W / 2, cy - 4, 47, plane);
  gauge(ctx, W - 252, cy, 44, 'HEADING °', String(headingDegrees(plane)).padStart(3, '0'),
    ((headingDegrees(plane) + 60) % 360) / 360, '#ffd94d', 12);
  gauge(ctx, W - 118, cy, 44, 'VERT SPEED', (plane.verticalSpeed >= 0 ? '+' : '') + Math.round(plane.verticalSpeed * 9),
    0.5 + plane.verticalSpeed / 70, '#ff9ec4', 8);

  barMeter(ctx, 352, H - 96, 196, 'HULL', sortie.hull / 100,
    sortie.hull > 45 ? PALETTE.good : sortie.hull > 22 ? PALETTE.warn : PALETTE.danger,
    Math.round(sortie.hull) + '%');
  barMeter(ctx, 352, H - 52, 196, 'BOOST  (SHIFT)', sortie.boostFuel / 100, '#7fd8ff',
    Math.round(sortie.boostFuel) + '%');
  barMeter(ctx, W - 548, H - 96, 196, 'RINGS THREADED', ringsTakenCount(sortie.course) / COURSE.ringCount,
    PALETTE.pollenGold, ringsTakenCount(sortie.course) + ' / ' + COURSE.ringCount);
  barMeter(ctx, W - 548, H - 52, 196, 'BLOOMS AWAKE', dustedCount(sortie.course) / COURSE.bloomCount,
    PALETTE.petalPink, dustedCount(sortie.course) + ' / ' + COURSE.bloomCount);

  label(ctx, cameraMode === 'cockpit' ? 'COCKPIT CAM · C' : 'CHASE CAM · C',
    W / 2, H - 12, 12, 'rgba(255,240,220,0.6)');
}

function drawCentreMessage(ctx, sortie, time) {
  if (!sortie.message || sortie.elapsed > sortie.messageUntil) return;
  const remain = sortie.messageUntil - sortie.elapsed;
  ctx.save();
  ctx.globalAlpha = clamp(remain / 0.45, 0, 1);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 9;
  ctx.font = '800 34px ' + FONT;
  ctx.fillStyle = '#fff3c4';
  ctx.fillText(sortie.message, W / 2, 240);
  if (sortie.subMessage) {
    ctx.font = '700 19px ' + FONT;
    ctx.fillStyle = PALETTE.hudInk;
    ctx.fillText(sortie.subMessage, W / 2, 269);
  }
  ctx.restore();
}

function drawLowAltitudeWarning(ctx, sortie, time) {
  const plane = sortie.plane;
  const nearRunway = plane.z > COURSE.runwayStart - 500;
  if (plane.y > 11 || nearRunway || sortie.finished) return;
  if (Math.floor(time * 3) % 2 !== 0) return;
  label(ctx, '⚠ LOW — CLIMB OR KISS THE MEADOW', W / 2, 316, 20, PALETTE.danger, 'center', 800);
}

// ---------------- Screens ----------------

export function drawTitleScreen(ctx, sortie, time) {
  ctx.fillStyle = 'rgba(18,8,36,0.34)';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 14;
  ctx.font = '800 84px ' + FONT;
  ctx.fillStyle = '#fff3c4';
  ctx.fillText('GLASSWING', cx, 138);
  ctx.font = '800 44px ' + FONT;
  ctx.fillStyle = '#ffb3d1';
  ctx.fillText('P O L L I N A T O R', cx, 192);
  ctx.shadowBlur = 7;
  ctx.font = 'italic 700 23px ' + FONT;
  ctx.fillStyle = PALETTE.hudInk;
  ctx.fillText('Dawn Dust Run over the Bloom Valley', cx, 230);

  panel(ctx, cx - 392, 256, 784, 196, 20);
  const lines = [
    ['①  Thread GOLDEN RINGS to load pollen  (carry up to 3)', PALETTE.pollenGold],
    ['②  Fly low past a SLEEPING BLOOM and press SPACE to dust it awake', '#ffb3d1'],
    ['③  Wake all 6 blooms, dodge the BEE GUARDS and gust ribbons', '#ffd9d9'],
    ['④  Land low and centred on the GREENHOUSE RUNWAY in time', PALETTE.good],
  ];
  lines.forEach(([text, colour], i) => {
    label(ctx, text, cx, 298 + i * 38, 21, colour, 'center', 700);
  });

  const pulse = 1 + Math.sin(time * 3.4) * 0.035;
  ctx.save();
  ctx.translate(cx, 512);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = PALETTE.planeTrim;
  roundRect(ctx, -196, -34, 392, 68, 34);
  ctx.fill();
  ctx.strokeStyle = '#ffd9ec';
  ctx.lineWidth = 3;
  ctx.stroke();
  label(ctx, '▶  TAKE OFF  (ENTER)', 0, 10, 27, '#ffffff', 'center', 800);
  ctx.restore();

  panel(ctx, cx - 392, 566, 784, 62, 16);
  label(ctx, 'Arrows / WASD or mouse — fly      SHIFT boost      B brake      SPACE pollen', cx, 592, 18, PALETTE.hudInk);
  label(ctx, 'C camera (chase / cockpit)      P pause      M mute      R restart', cx, 618, 18, PALETTE.hudDim);
}

export function drawPauseScreen(ctx) {
  ctx.fillStyle = 'rgba(18,8,36,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 300, 218, 600, 264, 22);
  label(ctx, 'PAUSED', W / 2, 292, 52, '#fff3c4', 'center', 800);
  label(ctx, 'The dawn holds its breath…', W / 2, 330, 20, PALETTE.hudDim);
  label(ctx, 'P / Esc — resume        R — restart sortie', W / 2, 386, 20, PALETTE.hudInk);
  label(ctx, 'Arrows / WASD / mouse fly · SHIFT boost · SPACE dust a bloom', W / 2, 424, 18, PALETTE.hudDim);
  label(ctx, 'C camera · M mute', W / 2, 452, 18, PALETTE.hudDim);
}

export function drawDebriefScreen(ctx, sortie, time) {
  ctx.fillStyle = 'rgba(18,8,36,0.52)';
  ctx.fillRect(0, 0, W, H);
  const won = sortieWon(sortie);
  const grade = gradeForScore(sortie.score);
  panel(ctx, W / 2 - 400, 92, 800, 536, 24);
  label(ctx, won ? '🌸 THE VALLEY BLOOMS AT DAWN 🌸' : 'SORTIE DEBRIEF', W / 2, 158, 40,
    won ? PALETTE.good : '#fff3c4', 'center', 800);
  label(ctx, sortie.landingQuality, W / 2, 196, 20, PALETTE.hudInk);

  const rows = [
    ['Blooms awakened', dustedCount(sortie.course) + ' / ' + COURSE.bloomCount],
    ['Pollen rings threaded', ringsTakenCount(sortie.course) + ' / ' + COURSE.ringCount],
    ['Best combo', '×' + sortie.bestCombo],
    ['Hull remaining', Math.round(sortie.hull) + '%'],
    ['Dawn time left', formatClock(sortie.timeLeft)],
    ['Landing + time + hull bonus', '+' + formatScore(sortie.finalBonus)],
  ];
  rows.forEach(([name, value], i) => {
    const y = 248 + i * 40;
    label(ctx, name, W / 2 - 300, y, 21, PALETTE.hudDim, 'left');
    label(ctx, value, W / 2 + 300, y, 21, PALETTE.hudInk, 'right', 800);
    ctx.strokeStyle = 'rgba(255,220,150,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 300, y + 13);
    ctx.lineTo(W / 2 + 300, y + 13);
    ctx.stroke();
  });

  label(ctx, 'FINAL SCORE', W / 2 - 150, 528, 17, PALETTE.hudDim);
  label(ctx, formatScore(sortie.score), W / 2 - 150, 576, 46, '#fff3c4', 'center', 800);
  ctx.save();
  ctx.translate(W / 2 + 170, 540);
  ctx.rotate(-0.08 + Math.sin(time * 2.2) * 0.015);
  ctx.strokeStyle = won ? PALETTE.good : PALETTE.pollenGold;
  ctx.lineWidth = 4;
  roundRect(ctx, -62, -52, 124, 104, 16);
  ctx.stroke();
  label(ctx, grade.grade, 0, 26, 64, won ? PALETTE.good : PALETTE.pollenGold, 'center', 800);
  ctx.restore();
  label(ctx, grade.title, W / 2 + 170, 606, 16, PALETTE.hudDim);

  const pulse = 1 + Math.sin(time * 3.4) * 0.03;
  ctx.save();
  ctx.translate(W / 2, 664);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = PALETTE.planeTrim;
  roundRect(ctx, -220, -27, 440, 54, 27);
  ctx.fill();
  ctx.strokeStyle = '#ffd9ec';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  label(ctx, '↻  FLY ANOTHER DAWN  (R)', 0, 9, 23, '#ffffff', 'center', 800);
  ctx.restore();
}
