// wind.js — the wind system for GOLDEN TIDE.
// Wind has a direction and a strength that drift slowly, with gusts riding on top.
// How fast a ship sails depends on its heading relative to the wind: dead into the
// wind a square-rigger is "in irons" and barely moves; a beam reach is the fast point;
// running before the wind is quick but a touch slower than a reach.

export const TAU = Math.PI * 2;

/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a <= -Math.PI) a += TAU;
  return a;
}

/** Small seeded RNG (mulberry32) so the world layout is stable between runs. */
export function mulberry32(seed) {
  let s = seed >>> 0;
  return function nextRandom() {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Create the wind: direction in radians (where the wind blows TOWARD), strength 0..1. */
export function createWind(rng) {
  return {
    dir: rng() * TAU,
    strength: 0.45 + rng() * 0.3,
    gustPhase: rng() * TAU,
    gust: 0,
    // slow drift so the wind veers over minutes, never snaps
    drift: (rng() - 0.5) * 0.02,
  };
}

/** Advance the wind one frame. Gusts breathe in and out on a ~9s cycle. */
export function updateWind(wind, dt) {
  wind.dir = wrapAngle(wind.dir + wind.drift * dt);
  wind.gustPhase += dt * 0.7;
  wind.gust = Math.sin(wind.gustPhase) * 0.18 + Math.sin(wind.gustPhase * 2.7) * 0.07;
  // strength wanders slowly between a light air and a stiff breeze
  wind.strength += Math.sin(wind.gustPhase * 0.11) * 0.002 * dt;
  if (wind.strength < 0.25) wind.strength = 0.25;
  if (wind.strength > 0.95) wind.strength = 0.95;
}

/** Effective wind strength right now, gusts included. */
export function currentWindStrength(wind) {
  const s = wind.strength + wind.gust;
  return s < 0.1 ? 0.1 : s > 1.1 ? 1.1 : s;
}

/**
 * How much of the wind a heading can use, 0..1.
 * angleToWind: 0 = sailing straight into the wind, PI = running before it.
 * In irons (< ~28 deg) the sails luff and the ship stalls; the sweet spot is a
 * beam reach (~90 deg); a dead run is fast but the sails blanket each other.
 */
export function pointOfSailFactor(angleToWind) {
  const a = Math.abs(wrapAngle(angleToWind));
  const irons = 0.5; // ~28.6 degrees
  if (a < irons) return 0.06;
  if (a < 1.35) return 0.06 + ((a - irons) / (1.35 - irons)) * 0.94; // build to a reach
  if (a < 2.2) return 1.0; // beam/broad reach: full power
  return 1.0 - ((a - 2.2) / (Math.PI - 2.2)) * 0.18; // dead run: 0.82
}

/** Human name for the point of sail, shown on the HUD. */
export function pointOfSailName(angleToWind) {
  const a = Math.abs(wrapAngle(angleToWind));
  if (a < 0.5) return 'IN IRONS';
  if (a < 1.0) return 'CLOSE HAUL';
  if (a < 1.8) return 'BEAM REACH';
  if (a < 2.5) return 'BROAD REACH';
  return 'RUNNING';
}

/** Compass point name for a direction the wind blows toward. */
export function compassName(dir) {
  const points = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  // canvas: 0 rad = east, +y = south, so convert to compass bearing (0 = north, clockwise)
  const bearing = (Math.PI / 2 - dir) % TAU;
  const idx = Math.round(((bearing < 0 ? bearing + TAU : bearing) / TAU) * 16) % 16;
  return points[idx];
}

/** Short wind description for the HUD, e.g. "Fresh breeze · from NW". */
export function describeWind(wind) {
  const s = currentWindStrength(wind);
  const word = s < 0.35 ? 'Light airs' : s < 0.6 ? 'Gentle breeze' : s < 0.85 ? 'Fresh breeze' : 'Stiff breeze';
  // wind "from" is the opposite of where it blows toward
  const from = compassName(wind.dir + Math.PI);
  return `${word} · ${from}`;
}
