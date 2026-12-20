// The Bloom Valley: a seeded course of pollen rings, six giant sleeping
// blooms, bee-guard swarms, gust ribbons and the greenhouse runway.
// Everything is placed once per sortie; the renderer only projects it.

import { COURSE, BLOOM_NAMES, makeSeededRandom, clamp } from './config.js';

const PETAL_SETS = [
  ['#ff7fb0', '#ffb3d1', '#ffd94d'],
  ['#b678e8', '#d9b3ff', '#fff1f6'],
  ['#ff9a6b', '#ffc49b', '#ffe066'],
  ['#fff1f6', '#ffd9ec', '#ffd94d'],
  ['#ffd94d', '#ffe89b', '#ff9a6b'],
  ['#ff5f8f', '#ff9ec4', '#fff3c4'],
];

export function riverCentreX(z) {
  // The river S-curves down the valley floor; it is the pilot's handrail.
  return Math.sin(z * 0.0016) * 34 + Math.sin(z * 0.00043 + 1.7) * 18;
}

export function terrainHeightAt(x, z) {
  // Flat patchwork floor, rising flower cliffs at both valley walls.
  const wall = Math.max(0, Math.abs(x) - COURSE.valleyHalfWidth);
  const cliff = wall * wall * 0.055;
  const swell = Math.sin(z * 0.004 + x * 0.02) * 1.2;
  return cliff + Math.max(0, swell) * clamp(Math.abs(x) / 60, 0, 1);
}

export function buildCourse(seed = 20261221) {
  const rand = makeSeededRandom(seed);
  const rings = [];
  for (let i = 0; i < COURSE.ringCount; i++) {
    const z = 420 + i * 315 + rand() * 90;
    rings.push({
      id: i,
      kind: 'ring',
      z,
      x: clamp(riverCentreX(z) + (rand() - 0.5) * 62, -52, 52),
      y: 20 + rand() * 34,
      radius: 10.5,
      taken: false,
      missed: false,
      spin: rand() * Math.PI * 2,
    });
  }

  const blooms = [];
  const bloomZ = [780, 1560, 2380, 3180, 3980, 4680];
  for (let i = 0; i < COURSE.bloomCount; i++) {
    const z = bloomZ[i] + (rand() - 0.5) * 120;
    blooms.push({
      id: i,
      kind: 'bloom',
      name: BLOOM_NAMES[i],
      z,
      x: clamp(riverCentreX(z) + (i % 2 === 0 ? -1 : 1) * (16 + rand() * 20), -48, 48),
      stemHeight: 24 + rand() * 8,
      headRadius: 13 + rand() * 3,
      petals: PETAL_SETS[i % PETAL_SETS.length],
      dusted: false,
      openAmount: 0,        // 0 asleep (bud) -> 1 fully open and glowing
      swayPhase: rand() * Math.PI * 2,
    });
  }

  const beeSwarms = [];
  for (let i = 0; i < 9; i++) {
    const z = 950 + i * 470 + rand() * 160;
    beeSwarms.push({
      id: i,
      kind: 'bees',
      z,
      baseX: clamp(riverCentreX(z) + (rand() - 0.5) * 56, -50, 50),
      baseY: 22 + rand() * 30,
      orbitRadius: 9 + rand() * 6,
      orbitSpeed: 0.9 + rand() * 0.7,
      phase: rand() * Math.PI * 2,
      beeCount: 5,
      stung: false,
      nearMissAwarded: false,
    });
  }

  const gusts = [];
  for (let i = 0; i < 5; i++) {
    const z = 1200 + i * 820 + rand() * 200;
    gusts.push({
      id: i,
      kind: 'gust',
      zStart: z,
      zEnd: z + 260,
      push: (i % 2 === 0 ? 1 : -1) * (13 + rand() * 7),
      warned: false,
    });
  }

  const trees = [];
  for (let i = 0; i < 260; i++) {
    const z = rand() * COURSE.length;
    const side = rand() < 0.5 ? -1 : 1;
    trees.push({
      z,
      x: side * (34 + rand() * 58),
      height: 7 + rand() * 9,
      canopy: 4.5 + rand() * 4,
      hue: rand(),
    });
  }
  trees.sort((a, b) => b.z - a.z);

  const meadowFlowers = [];
  for (let i = 0; i < 700; i++) {
    meadowFlowers.push({
      z: rand() * COURSE.length,
      x: (rand() - 0.5) * 290,
      tone: rand(),
      size: 0.5 + rand() * 0.9,
    });
  }

  const clouds = [];
  for (let i = 0; i < 26; i++) {
    clouds.push({
      z: rand() * COURSE.length,
      x: (rand() - 0.5) * 340,
      y: 78 + rand() * 60,
      width: 46 + rand() * 70,
      tone: rand(),
    });
  }

  return {
    rings,
    blooms,
    beeSwarms,
    gusts,
    trees,
    meadowFlowers,
    clouds,
    runway: {
      zStart: COURSE.runwayStart,
      zEnd: COURSE.runwayEnd,
      x: 0,
      halfWidth: 13,
    },
  };
}

export function beeSwarmCentre(swarm, timeSeconds) {
  const a = swarm.phase + timeSeconds * swarm.orbitSpeed;
  return {
    x: swarm.baseX + Math.cos(a) * swarm.orbitRadius,
    y: swarm.baseY + Math.sin(a * 1.7) * 4.5,
    z: swarm.z + Math.sin(a) * 6,
  };
}

export function nextObjective(course, plane) {
  // The objective arrow always points at the nearest unfinished job:
  // an undusted bloom first, then the runway once all six are awake.
  for (const bloom of course.blooms) {
    if (!bloom.dusted && bloom.z > plane.z - 60) {
      return { kind: 'bloom', label: bloom.name, x: bloom.x, y: bloom.stemHeight, z: bloom.z, ref: bloom };
    }
  }
  const undusted = course.blooms.find((b) => !b.dusted);
  if (undusted) {
    return { kind: 'bloom', label: undusted.name + ' (behind you — turn back is impossible, press on)', x: undusted.x, y: undusted.stemHeight, z: undusted.z, ref: undusted };
  }
  return { kind: 'runway', label: 'Greenhouse runway — land low and centred', x: 0, y: 4, z: COURSE.runwayStart + 160, ref: null };
}

export function dustedCount(course) {
  return course.blooms.reduce((n, b) => n + (b.dusted ? 1 : 0), 0);
}

export function ringsTakenCount(course) {
  return course.rings.reduce((n, r) => n + (r.taken ? 1 : 0), 0);
}
