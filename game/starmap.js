// The seeded star system of the Veyl Reach: every planet, station, anomaly and
// the far beacon, placed once per seed. Outer worlds hold more than inner ones,
// so the map rewards flying further out.
import { makeRng } from './rng.js';

export const WORLD_RADIUS = 3200;

const PLANET_DEFS = [
  { name: 'Tessell', kind: 'rocky', ring: 'inner', x: 620, y: 180, radius: 52, base: '#b0703c', yield: { type: 'ore', amount: 140 } },
  { name: 'Mire', kind: 'swamp', ring: 'inner', x: -540, y: 420, radius: 48, base: '#5d7a4a', yield: { type: 'fuel', amount: 45 } },
  { name: 'Karg', kind: 'volcanic', ring: 'mid', x: 1250, y: -620, radius: 64, base: '#8a2f22', yield: { type: 'ore', amount: 220 } },
  { name: 'Vireo', kind: 'forest', ring: 'mid', x: -1180, y: -760, radius: 58, base: '#3f7d5a', yield: { type: 'relic', amount: 1 } },
  { name: 'Halcyon', kind: 'ice', ring: 'mid', x: 300, y: 1380, radius: 60, base: '#a8c8d8', yield: { type: 'fuel', amount: 50 } },
  { name: 'Nadir', kind: 'dark', ring: 'outer', x: -2050, y: 900, radius: 66, base: '#4a4460', yield: { type: 'relic', amount: 1 } },
  { name: 'Sable', kind: 'desert', ring: 'outer', x: 1900, y: 1250, radius: 62, base: '#c8a05a', yield: { type: 'ore', amount: 260 } },
  { name: 'Pell', kind: 'crystal', ring: 'outer', x: 600, y: -2250, radius: 56, base: '#7a68b8', yield: { type: 'relic', amount: 1 } },
];

const ANOMALY_DEFS = [
  { name: 'Wreck of the Albatross', kind: 'derelict', x: -900, y: 1500, radius: 42 },
  { name: 'Whisper Nebula', kind: 'nebula', x: 1650, y: -1500, radius: 92 },
  { name: 'The Long Slip', kind: 'slipstream', x: 900, y: -900, radius: 150 },
];

export function buildStarSystem(seed) {
  const rng = makeRng(seed);
  const jitter = (v) => v + rng.range(-70, 70);
  const planets = PLANET_DEFS.map((def, i) => ({
    id: `planet-${i}`,
    ...def,
    x: jitter(def.x),
    y: jitter(def.y),
    scanned: false,
    docked: false,
    // Procedural surface detail, fixed per seed so a planet always looks the same.
    bands: Array.from({ length: 4 }, () => ({ offset: rng.range(-0.7, 0.7), width: rng.range(0.08, 0.2), shade: rng.range(-28, 28) })),
    craters: Array.from({ length: 9 }, () => ({ x: rng.range(-0.6, 0.6), y: rng.range(-0.6, 0.6), r: rng.range(0.05, 0.16) })),
    ringed: def.kind === 'crystal' || def.kind === 'desert',
  }));
  const anomalies = ANOMALY_DEFS.map((def, i) => ({
    id: `anomaly-${i}`,
    ...def,
    x: jitter(def.x),
    y: jitter(def.y),
    discovered: false,
  }));
  // The slipstream is a lane, not a point: flying along it slings the ship onward.
  const slip = anomalies.find((a) => a.kind === 'slipstream');
  slip.laneFrom = { x: slip.x - 260, y: slip.y + 260 };
  slip.laneTo = { x: 2350, y: -1850 };
  return {
    seed,
    station: { id: 'hearth-station', name: 'Hearth Station', x: 0, y: 0, radius: 46 },
    planets,
    anomalies,
    beacon: { id: 'far-beacon', name: 'Far Beacon', x: 2650, y: -1950, radius: 40, lit: false },
    // A fuel cache the Whisper Nebula reveals; hidden until discovered.
    hiddenCache: { x: -2400, y: -1400, radius: 30, revealed: false, used: false, amount: 55 },
    stars: Array.from({ length: 420 }, () => ({
      x: rng.range(-WORLD_RADIUS, WORLD_RADIUS),
      y: rng.range(-WORLD_RADIUS, WORLD_RADIUS),
      r: rng.range(0.5, 1.9),
      twinkle: rng.range(0, Math.PI * 2),
      warm: rng.next() < 0.3,
    })),
    // Screen-space sky stars, so the sky is never empty no matter where the
    // camera sits; drawn with a slight parallax against the camera.
    skyStars: Array.from({ length: 260 }, () => ({
      x: rng.range(0, 1280),
      y: rng.range(0, 720),
      r: rng.range(0.5, 1.6),
      twinkle: rng.range(0, Math.PI * 2),
      warm: rng.next() < 0.25,
    })),
  };
}

export function planetContentsText(planet) {
  const y = planet.yield;
  if (y.type === 'ore') return `ore veins — ${y.amount} credits of salvage`;
  if (y.type === 'fuel') return `fuel seep — siphon ${y.amount} fuel`;
  return 'a RELIC of the First Lanterns — take it to the beacon';
}

export function nearestBody(system, x, y, maxDistance) {
  let best = null;
  let bestD = maxDistance;
  const consider = (body) => {
    const d = Math.hypot(body.x - x, body.y - y) - body.radius;
    if (d < bestD) {
      bestD = d;
      best = body;
    }
  };
  consider(system.station);
  for (const p of system.planets) consider(p);
  for (const a of system.anomalies) consider(a);
  consider(system.beacon);
  return best;
}
