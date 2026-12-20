// Flight model and sortie rules. The glasswing is a forgiving little
// biplane: bank to slide sideways, pitch to climb or sink, boost to hurry,
// brake to line up a bloom. Rules that matter: rings load pollen (max 3),
// Space dusts a nearby sleeping bloom for one charge, bees sting hull,
// gusts shove you sideways, and the sortie ends on the greenhouse runway,
// in the flowers, or when the dawn timer runs out.

import { COURSE, PLANE, SCORE, clamp, lerp } from './config.js';
import { buildCourse, beeSwarmCentre, terrainHeightAt, dustedCount } from './world.js';

export function createSortie(seed = 20261221) {
  return {
    course: buildCourse(seed),
    plane: {
      x: PLANE.startX, y: PLANE.startY, z: PLANE.startZ,
      speed: PLANE.cruiseSpeed,
      bank: 0, pitch: 0, heading: 0, verticalSpeed: 0,
      propellerAngle: 0,
    },
    timeLeft: COURSE.sortieSeconds,
    elapsed: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    pollen: 1,               // one free charge so the first bloom can wake
    hull: PLANE.hull,
    boostFuel: 100,
    invulnerableFor: 0,
    shake: 0,
    gustPush: 0,
    gustWarnedId: -1,
    message: '',
    messageUntil: 0,
    subMessage: '',
    events: [],              // sound / particle cues for the renderer
    finished: false,
    outcome: null,           // 'landed-gentle' | 'landed-firm' | 'crashed' | 'time'
    landingQuality: '',
    finalBonus: 0,
  };
}

export function say(sortie, message, subMessage = '', seconds = 2.6) {
  sortie.message = message;
  sortie.subMessage = subMessage;
  sortie.messageUntil = sortie.elapsed + seconds;
}

function award(sortie, points, x, y, z, label) {
  sortie.score += points;
  sortie.events.push({ type: 'score-pop', points, x, y, z, label });
}

export function updateFlight(sortie, axes, dt) {
  const p = sortie.plane;
  const course = sortie.course;
  sortie.elapsed += dt;
  sortie.timeLeft -= dt;
  sortie.invulnerableFor = Math.max(0, sortie.invulnerableFor - dt);
  sortie.shake = Math.max(0, sortie.shake - dt * 2.2);

  // --- speed: boost burns fuel, braking helps aim, fuel refills slowly.
  const wantBoost = axes.boost && sortie.boostFuel > 1;
  const targetSpeed = wantBoost ? PLANE.boostSpeed
    : axes.brake ? PLANE.brakeSpeed : PLANE.cruiseSpeed;
  p.speed = lerp(p.speed, targetSpeed, 1 - Math.exp(-dt * 1.6));
  if (wantBoost) sortie.boostFuel = Math.max(0, sortie.boostFuel - dt * 16);
  else sortie.boostFuel = Math.min(100, sortie.boostFuel + dt * 5.5);

  // --- attitude: bank and pitch ease toward the pilot's input, then the
  // plane slides and climbs in proportion. Heading is derived for the HUD.
  p.bank = lerp(p.bank, axes.roll * PLANE.maxBank, 1 - Math.exp(-dt * 5));
  p.pitch = lerp(p.pitch, axes.climb * PLANE.maxPitch, 1 - Math.exp(-dt * 5));
  const lateral = (p.bank / PLANE.maxBank) * PLANE.lateralRate;
  p.verticalSpeed = (p.pitch / PLANE.maxPitch) * PLANE.climbRate
    - Math.max(0, (PLANE.cruiseSpeed - p.speed)) * 0.06; // slow = sink a touch

  // --- gusts: sideways shove inside a gust ribbon, with a warning first.
  sortie.gustPush = 0;
  for (const gust of course.gusts) {
    if (p.z > gust.zStart - 320 && p.z < gust.zStart && sortie.gustWarnedId !== gust.id) {
      sortie.gustWarnedId = gust.id;
      say(sortie, gust.push > 0 ? 'Gust ribbon ahead — wind pushes RIGHT' : 'Gust ribbon ahead — wind pushes LEFT',
        'Lean into it or ride it toward the next ring', 2.4);
      sortie.events.push({ type: 'gust-warning' });
    }
    if (p.z >= gust.zStart && p.z <= gust.zEnd) {
      sortie.gustPush = gust.push * (0.75 + 0.25 * Math.sin(sortie.elapsed * 6));
    }
  }

  const prevZ = p.z;
  p.x += (lateral + sortie.gustPush) * dt;
  p.y += p.verticalSpeed * dt;
  p.z += p.speed * dt;
  p.heading = ((Math.atan2(lateral + sortie.gustPush, p.speed) * 180 / Math.PI) + 360) % 360;
  p.propellerAngle += dt * (18 + p.speed * 0.55);

  // Valley walls and ceiling are soft: the flower cliffs push you back.
  const wallLimit = COURSE.valleyHalfWidth + 14;
  if (Math.abs(p.x) > wallLimit) {
    p.x = Math.sign(p.x) * wallLimit;
    if (sortie.invulnerableFor <= 0) {
      damageHull(sortie, 6, 'Scraped the flower cliff!');
    }
  }
  p.y = Math.min(p.y, COURSE.ceiling);

  checkRings(sortie, prevZ);
  checkBees(sortie);
  checkGround(sortie);
  checkRunway(sortie);

  if (!sortie.finished && sortie.timeLeft <= 0) {
    finishSortie(sortie, 'time', 'The sun is up — the blooms close for the day.');
  }
  if (!sortie.finished && sortie.hull <= 0) {
    finishSortie(sortie, 'crashed', 'Too many stings — the glasswing settles into the meadow.');
  }
}

function checkRings(sortie, prevZ) {
  const p = sortie.plane;
  for (const ring of sortie.course.rings) {
    if (ring.taken || ring.missed) continue;
    if (prevZ < ring.z && p.z >= ring.z) {
      const dx = p.x - ring.x;
      const dy = p.y - ring.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= ring.radius) {
        ring.taken = true;
        sortie.combo += 1;
        sortie.bestCombo = Math.max(sortie.bestCombo, sortie.combo);
        const centre = dist <= ring.radius * 0.38;
        const points = (SCORE.ring + (centre ? SCORE.ringCentreBonus : 0))
          + (sortie.combo - 1) * 60;
        award(sortie, points, ring.x, ring.y, ring.z, centre ? 'CENTRE!' : 'Pollen ring');
        sortie.pollen = Math.min(3, sortie.pollen + 1);
        sortie.events.push({ type: centre ? 'ring-centre' : 'ring', combo: sortie.combo, x: ring.x, y: ring.y, z: ring.z });
        say(sortie, centre ? 'Dead centre — pollen loaded!' : 'Pollen ring — charge loaded',
          'Pollen charges: ' + sortie.pollen + ' / 3 · combo ×' + sortie.combo, 1.8);
      } else {
        ring.missed = true;
        if (sortie.combo >= 3) {
          say(sortie, 'Ring missed — combo lost', 'The next ring is already glinting ahead', 1.8);
        }
        sortie.combo = 0;
        sortie.events.push({ type: 'ring-missed', x: ring.x, y: ring.y, z: ring.z });
      }
    }
  }
}

function checkBees(sortie) {
  const p = sortie.plane;
  for (const swarm of sortie.course.beeSwarms) {
    const c = beeSwarmCentre(swarm, sortie.elapsed);
    const dz = Math.abs(p.z - c.z);
    if (dz > 26) continue;
    const dist = Math.hypot(p.x - c.x, p.y - c.y, (p.z - c.z) * 0.7);
    if (dist < 7.5 && sortie.invulnerableFor <= 0 && !swarm.stung) {
      swarm.stung = true;
      sortie.combo = 0;
      damageHull(sortie, 16, 'Bee guards sting the glasswing!');
      sortie.events.push({ type: 'sting', x: c.x, y: c.y, z: c.z });
    } else if (dist >= 7.5 && dist < 15 && dz < 5 && !swarm.nearMissAwarded && !swarm.stung) {
      swarm.nearMissAwarded = true;
      award(sortie, SCORE.nearBeeBonus, c.x, c.y, c.z, 'Near miss!');
      sortie.events.push({ type: 'near-miss', x: c.x, y: c.y, z: c.z });
    }
  }
}

export function damageHull(sortie, amount, message) {
  sortie.hull = Math.max(0, sortie.hull - amount);
  sortie.invulnerableFor = 1.6;
  sortie.shake = 1;
  say(sortie, message, 'Hull ' + Math.round(sortie.hull) + '% — keep her gentle', 2.2);
}

function checkGround(sortie) {
  const p = sortie.plane;
  const ground = terrainHeightAt(p.x, p.z);
  const onRunway = p.z >= COURSE.runwayStart && Math.abs(p.x) <= sortie.course.runway.halfWidth + 4;
  if (p.y <= ground + COURSE.floor && !onRunway) {
    if (p.y < ground + 2.2 || p.verticalSpeed < -16) {
      finishSortie(sortie, 'crashed', 'Down in the flower beds. The valley forgives; try again at dawn.');
    } else {
      p.y = ground + COURSE.floor;
      if (sortie.invulnerableFor <= 0) damageHull(sortie, 8, 'Skimmed the meadow!');
    }
  }
}

function checkRunway(sortie) {
  const p = sortie.plane;
  if (sortie.finished) return;
  if (p.z >= COURSE.runwayStart + 40 && p.z <= COURSE.runwayEnd) {
    const centred = Math.abs(p.x) <= sortie.course.runway.halfWidth;
    if (centred && p.y <= 9) {
      const gentle = p.y <= 6.5 && Math.abs(p.verticalSpeed) < 13 && p.speed < 78;
      finishSortie(sortie, gentle ? 'landed-gentle' : 'landed-firm',
        gentle ? 'Feather landing on the greenhouse strip.' : 'A firm arrival — the gardener winces, then applauds.');
    }
  }
  if (p.z > COURSE.runwayEnd + 60) {
    finishSortie(sortie, 'time', 'You overshot the greenhouse and circle home empty-handed.');
  }
}

// Space: release one pollen charge. Dusts the nearest sleeping bloom in
// range; otherwise the pollen just sparkles away (and the pilot learns).
export function releasePollen(sortie) {
  const p = sortie.plane;
  if (sortie.finished) return;
  if (sortie.pollen <= 0) {
    say(sortie, 'No pollen aboard', 'Thread a golden ring to load a charge', 2.0);
    sortie.events.push({ type: 'pollen-empty' });
    return;
  }
  let best = null;
  let bestDist = Infinity;
  for (const bloom of sortie.course.blooms) {
    if (bloom.dusted) continue;
    const dz = bloom.z - p.z;
    if (dz < -30 || dz > 130) continue;
    const dist = Math.hypot(p.x - bloom.x, p.y - bloom.stemHeight, dz * 0.55);
    if (dist < bestDist) { bestDist = dist; best = bloom; }
  }
  sortie.pollen -= 1;
  sortie.events.push({ type: 'pollen-release', x: p.x, y: p.y - 2, z: p.z + 6 });
  if (best && bestDist <= 46) {
    best.dusted = true;
    award(sortie, SCORE.bloomDusted, best.x, best.stemHeight + 8, best.z, best.name + ' wakes!');
    sortie.events.push({ type: 'bloom-wake', x: best.x, y: best.stemHeight, z: best.z, bloom: best });
    const done = dustedCount(sortie.course);
    say(sortie, best.name + ' opens to the dawn!  (' + done + ' / ' + COURSE.bloomCount + ')',
      done >= COURSE.bloomCount
        ? 'All six awake — now land on the greenhouse runway'
        : 'Follow the gold arrow to the next sleeping bloom', 3.0);
  } else {
    say(sortie, 'Pollen scattered on the wind',
      best ? 'Get closer to ' + best.name + ' — low and slow, then Space' : 'No sleeping bloom in reach', 2.2);
  }
}

export function finishSortie(sortie, outcome, message) {
  if (sortie.finished) return;
  sortie.finished = true;
  sortie.outcome = outcome;
  sortie.landingQuality = message;
  let bonus = 0;
  if (outcome === 'landed-gentle') bonus += SCORE.gentleLanding;
  if (outcome === 'landed-firm') bonus += SCORE.firmLanding;
  if (outcome.startsWith('landed')) {
    bonus += Math.max(0, Math.round(sortie.timeLeft)) * SCORE.timeBonusPerSecond;
    bonus += Math.round(sortie.hull) * SCORE.hullBonusPerPoint;
  }
  sortie.finalBonus = bonus;
  sortie.score += bonus;
  sortie.events.push({ type: 'finish', outcome });
}

export function sortieWon(sortie) {
  return sortie.outcome !== null
    && sortie.outcome.startsWith('landed')
    && dustedCount(sortie.course) >= COURSE.bloomCount;
}

export function speedKnots(plane) {
  return Math.round(plane.speed * 1.94);
}

export function altitudeFeet(plane) {
  return Math.round(plane.y * 11);
}

export function headingDegrees(plane) {
  // Course runs north up the valley; bank swings the compass either side.
  return Math.round((plane.heading + 360) % 360);
}
