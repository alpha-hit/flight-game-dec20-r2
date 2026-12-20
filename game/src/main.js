// Glasswing Pollinator — Dawn Dust Run over the Bloom Valley.
// Boot, game states (title / flying / paused / debrief), the render loop,
// autopilot for the title-screen demo flight, and wiring between input,
// physics events, particles and the synthesised dawn soundscape.
//
// Design notes — three candidate concepts were drafted for this round:
//  1. "Kite Mail over the Shattered Coast" — ring-courier over islands.
//     Rejected: the field is saturated with courier/ring entries; it would
//     read as one more of the same in a side-by-side screenshot comparison.
//  2. "Storm Shepherd" — herd rain clouds to dry villages with slipstream.
//     Rejected: the herding verb is hard to read in a still frame and the
//     aircraft/HUD requirements would fight the fantasy.
//  3. "Glasswing Pollinator" (built) — a dragonfly-winged biplane dusts
//     six giant sleeping blooms awake at dawn. Freshest angle, instantly
//     readable goal (rings load pollen, Space wakes a bloom, then land),
//     and a pink/gold/green palette that stands apart from the usual
//     blue-and-orange flight screenshots.

import { COURSE, clamp } from './config.js';
import { FlightInput } from './input.js';
import { DawnAudio } from './audio.js';
import { createSortie, updateFlight, releasePollen, say } from './physics.js';
import { drawWorld, ParticleField } from './render.js';
import { drawFlightHud, drawTitleScreen, drawPauseScreen, drawDebriefScreen } from './hud.js';
import { nextObjective, dustedCount } from './world.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const input = new FlightInput(canvas);
const audio = new DawnAudio();
const particles = new ParticleField();

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');

let state = 'title';            // title | flying | paused | debrief
let sortie = createSortie();
let cameraMode = 'chase';       // chase | cockpit
let clock = 0;
let lastTimestamp = null;
let trailAccumulator = 0;
let bestScore = loadBestScore();

function loadBestScore() {
  try {
    return Number(window.localStorage.getItem('glasswing-best') || 0);
  } catch {
    return 0;
  }
}

function saveBestScore(score) {
  if (score <= bestScore) return;
  bestScore = score;
  try {
    window.localStorage.setItem('glasswing-best', String(score));
  } catch {
    // Private mode: the dawn still counts, it just is not remembered.
  }
}

function startSortie() {
  sortie = createSortie();
  state = 'flying';
  cameraMode = 'chase';
  say(sortie, 'Dawn patrol — wake the six blooms!',
    'Thread a golden ring, then dust a sleeping bloom with SPACE', 3.6);
  audio.ensureStarted();
  audio.uiClick();
}

function autopilotAxes(demo) {
  // Title-screen demo pilot: aims at the next ring, then the next bloom,
  // so the valley behind the title is always alive and showing the goal.
  const plane = demo.plane;
  const ring = demo.course.rings.find((r) => !r.taken && !r.missed && r.z > plane.z);
  const objective = nextObjective(demo.course, plane);
  const target = ring && ring.z < objective.z
    ? { x: ring.x, y: ring.y }
    : { x: objective.x, y: Math.max(16, objective.y) };
  return {
    roll: clamp((target.x - plane.x) / 26, -1, 1),
    climb: clamp((target.y - plane.y) / 18, -1, 1),
    boost: false,
    brake: false,
  };
}

function handleSortieEvents() {
  for (const event of sortie.events) {
    switch (event.type) {
      case 'score-pop':
        particles.scorePop(event.points, event.x, event.y, event.z, event.label);
        break;
      case 'ring':
        audio.ringChime(event.combo);
        particles.burst(event.x, event.y, event.z, 42, ['#ffd94d', '#fff3c4', '#ffb3d1'], 11, 1.1, -2);
        break;
      case 'ring-centre':
        audio.centreRingChime(event.combo);
        particles.burst(event.x, event.y, event.z, 70, ['#ffd94d', '#ffffff', '#8dff9a'], 14, 1.3, -2);
        break;
      case 'ring-missed':
        particles.burst(event.x, event.y, event.z, 12, ['#b8b0c8'], 5, 0.7, -4);
        break;
      case 'pollen-release':
        audio.pollenRelease();
        particles.burst(event.x, event.y, event.z, 55, ['#ffd94d', '#ffe89b', '#fff7e8'], 8, 1.6, -5);
        break;
      case 'bloom-wake':
        audio.bloomWakeChord();
        particles.burst(event.x, event.y + 4, event.z, 130,
          [...event.bloom.petals, '#ffd94d', '#ffffff'], 15, 1.9, -3.5);
        break;
      case 'sting':
        audio.beeSting();
        particles.burst(event.x, event.y, event.z, 34, ['#f7c948', '#ff6b6b', '#2b2118'], 10, 0.9, -6);
        break;
      case 'near-miss':
        audio.nearMissWhoosh();
        break;
      case 'gust-warning':
        audio.gustWarning();
        break;
      case 'finish':
        if (event.outcome.startsWith('landed')) audio.landingThump(event.outcome === 'landed-gentle');
        else if (event.outcome === 'crashed') audio.crashClatter();
        saveBestScore(sortie.score);
        break;
      default:
        break;
    }
  }
  sortie.events = [];
}

function spawnWingTrails(dt) {
  trailAccumulator += dt;
  const plane = sortie.plane;
  while (trailAccumulator > 0.045) {
    trailAccumulator -= 0.045;
    const colour = sortie.pollen > 0 && Math.random() < 0.4 ? '#ffd94d' : 'rgba(220,245,255,0.9)';
    particles.trailPuff(plane.x - 13, plane.y - 1, plane.z - 4, colour);
    particles.trailPuff(plane.x + 13, plane.y - 1, plane.z - 4, colour);
  }
}

function animateBlooms(dt) {
  for (const bloom of sortie.course.blooms) {
    const target = bloom.dusted ? 1 : 0.08;
    bloom.openAmount += clamp(target - bloom.openAmount, -dt * 0.55, dt * 0.55);
  }
}

function handleInputEvents() {
  for (const event of input.drainEvents()) {
    const type = typeof event === 'string' ? event : event.type;
    if (type === 'mute') {
      audio.ensureStarted();
      const muted = audio.toggleMute();
      if (state === 'flying') say(sortie, muted ? 'Sound off' : 'Sound on', '', 1.2);
      continue;
    }
    if (state === 'title') {
      if (type === 'confirm' || type === 'click' || type === 'pollen') startSortie();
      continue;
    }
    if (state === 'debrief') {
      if (type === 'restart' || type === 'confirm' || type === 'click') startSortie();
      continue;
    }
    if (type === 'pause') {
      state = state === 'paused' ? 'flying' : 'paused';
      audio.uiClick();
      continue;
    }
    if (state === 'paused') {
      if (type === 'restart') startSortie();
      continue;
    }
    // Flying.
    if (type === 'pollen') releasePollen(sortie);
    if (type === 'camera') {
      cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
      say(sortie, cameraMode === 'cockpit' ? 'Cockpit view — instruments lit' : 'Chase view',
        'Press C to swap cameras', 1.6);
      audio.uiClick();
    }
    if (type === 'restart') startSortie();
    if (type === 'click') audio.ensureStarted();
  }
}

function update(dt) {
  clock += dt;
  handleInputEvents();
  particles.update(dt);
  animateBlooms(dt);

  if (shotMode) {
    // Screenshot framing: hold the composed moment, keep the world alive.
    sortie.plane.propellerAngle += dt * 42;
    spawnWingTrails(dt);
    return;
  }

  if (state === 'title') {
    updateFlight(sortie, autopilotAxes(sortie), dt);
    const objective = nextObjective(sortie.course, sortie.plane);
    if (objective.kind === 'bloom' && objective.z - sortie.plane.z < 70 && sortie.pollen > 0) {
      releasePollen(sortie);
    }
    sortie.events = [];
    spawnWingTrails(dt);
    if (sortie.finished || sortie.plane.z > COURSE.runwayStart - 200) {
      sortie = createSortie();
    }
    audio.setFlightSound(0.35, false, false);
    return;
  }

  if (state === 'flying') {
    const axes = input.readAxes();
    updateFlight(sortie, axes, dt);
    handleSortieEvents();
    spawnWingTrails(dt);
    const speedRatio = clamp((sortie.plane.speed - 36) / 66, 0, 1);
    audio.setFlightSound(speedRatio, axes.boost, true);
    if (sortie.finished) {
      state = 'debrief';
      audio.setFlightSound(0, false, false);
    }
    return;
  }

  audio.setFlightSound(0, false, false);
}

function draw() {
  drawWorld(ctx, sortie, clock, particles, cameraMode);
  if (state === 'title') {
    drawTitleScreen(ctx, sortie, clock);
    if (bestScore > 0) {
      ctx.font = '700 17px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,243,196,0.9)';
      ctx.fillText('Best dawn so far: ' + bestScore.toLocaleString('en-US') + ' pts', 640, 662);
    }
    return;
  }
  drawFlightHud(ctx, sortie, clock, cameraMode);
  if (state === 'paused') drawPauseScreen(ctx);
  if (state === 'debrief') drawDebriefScreen(ctx, sortie, clock);
}

function frame(timestamp) {
  if (lastTimestamp === null) lastTimestamp = timestamp;
  const dt = clamp((timestamp - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = timestamp;
  update(dt);
  draw();
  window.requestAnimationFrame(frame);
}

// ---- Screenshot compositions (real renders of the game, posed moments).
function poseForScreenshot(shot) {
  state = 'flying';
  const plane = sortie.plane;
  const course = sortie.course;
  if (shot === '1') {
    // Cover: chase view, golden ring dead ahead, next bloom beyond it.
    const ring = course.rings[3];
    for (const r of course.rings) if (r.z < ring.z) r.taken = true;
    course.blooms[0].dusted = true; course.blooms[0].openAmount = 1;
    plane.z = ring.z - 118;
    plane.x = ring.x - 6;
    plane.y = ring.y + 1;
    plane.bank = 0.24;
    sortie.score = 3980;
    sortie.combo = 3;
    sortie.pollen = 2;
    sortie.timeLeft = 104;
    say(sortie, 'Thread the ring — load pollen!', 'Then dust Velvet Anemone with SPACE', 99);
  } else if (shot === '2') {
    // Cockpit: the moment a bloom wakes in a burst of petals.
    cameraMode = 'cockpit';
    const bloom = course.blooms[2];
    bloom.dusted = true;
    bloom.openAmount = 0.92;
    course.blooms[0].dusted = true; course.blooms[0].openAmount = 1;
    course.blooms[1].dusted = true; course.blooms[1].openAmount = 1;
    plane.z = bloom.z - 150;
    plane.x = bloom.x + 7;
    plane.y = bloom.stemHeight + 7;
    plane.bank = -0.3;
    plane.pitch = 0.1;
    for (const r of course.rings) if (r.z < plane.z + 175) r.taken = true;
    sortie.score = 7180;
    sortie.combo = 5;
    sortie.pollen = 2;
    sortie.timeLeft = 84;
    particles.burst(bloom.x, bloom.stemHeight + 5, bloom.z, 120,
      [...bloom.petals, '#ffd94d', '#ffffff'], 15, 2.4, -2);
    particles.scorePop(1500, bloom.x, bloom.stemHeight + 12, bloom.z, bloom.name + ' wakes!');
    say(sortie, bloom.name + ' opens to the dawn!  (3 / 6)', 'Follow the gold arrow to the next sleeping bloom', 99);
  } else if (shot === '3') {
    // Low over the river: bee guards and a gust ribbon ahead.
    const swarm = course.beeSwarms[4];
    course.blooms[0].dusted = true; course.blooms[0].openAmount = 1;
    course.blooms[1].dusted = true; course.blooms[1].openAmount = 1;
    course.blooms[2].dusted = true; course.blooms[2].openAmount = 1;
    plane.z = swarm.z - 108;
    plane.x = swarm.baseX - 15;
    plane.y = swarm.baseY + 3;
    plane.bank = 0.55;
    plane.pitch = -0.08;
    for (const r of course.rings) if (r.z < plane.z + 310) r.taken = true;
    sortie.score = 8940;
    sortie.combo = 4;
    sortie.pollen = 1;
    sortie.hull = 84;
    sortie.timeLeft = 63;
    say(sortie, 'Bee guards ahead — slip past, don\'t sting!', 'A near miss earns +120 and keeps the combo', 99);
  } else if (shot === '4') {
    // Finale: all six awake, greenhouse runway dead ahead, low and centred.
    for (const bloom of course.blooms) { bloom.dusted = true; bloom.openAmount = 1; }
    plane.z = COURSE.runwayStart - 195;
    plane.x = 3;
    plane.y = 11.5;
    plane.bank = -0.12;
    plane.pitch = -0.14;
    plane.speed = 54;
    for (const r of course.rings) if (r.z < plane.z + 210) r.taken = true;
    sortie.score = 12460;
    sortie.combo = 6;
    sortie.pollen = 2;
    sortie.hull = 92;
    sortie.timeLeft = 41;
    say(sortie, 'All six blooms awake!', 'Land low and centred on the greenhouse runway', 99);
  }
  sortie.elapsed = 20;
  sortie.messageUntil = 999;
}

if (shotMode) poseForScreenshot(shotMode);

// Small handle for automated play-testing; harmless in normal play.
window.__glasswing = {
  get state() { return state; },
  get sortie() { return sortie; },
  get bloomsAwake() { return dustedCount(sortie.course); },
  start: startSortie,
};

canvas.focus();
window.requestAnimationFrame(frame);
