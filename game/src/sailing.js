// sailing.js — ship handling for GOLDEN TIDE.
// A ship has a heading, a speed, and a sail plan (0 = bare poles, 1 = full sail).
// The helm answers at once (turn rate scales with way on), speed chases a target
// set by wind, sail and load, and a gentle swell bobs the ship without ever
// stealing control. Cargo weight and crew size both feed back into handling.

import { wrapAngle, pointOfSailFactor, currentWindStrength } from './wind.js';

/** The player's ship, or any ship that sails by the same rules. */
export function createShip(x, y, heading, opts = {}) {
  return {
    x, y,
    heading,
    speed: 0,
    sail: opts.sail ?? 0.7,
    hull: opts.hull ?? 100,
    maxHull: opts.maxHull ?? 100,
    // visual bob, driven by swell only
    bobPhase: Math.random() * 6.28,
    heel: 0,
    wake: [], // recent positions for the foam trail
  };
}

/**
 * Steer one ship for dt seconds.
 * input: { port: bool, starboard: bool } — helm left / right.
 * crew: number of hands aboard (more crew = crisper helm + faster sail work).
 * loadFactor: 0..1, how laden the ship is (cargo weight slows her).
 * Returns nothing; mutates ship.
 */
export function steerShip(ship, wind, input, dt, crew, loadFactor) {
  const crewFactor = 0.75 + Math.min(crew, 40) / 40 * 0.45; // 0.75 .. 1.2
  // Turn rate: quick when she has way on, sluggish when becalmed — but never zero,
  // so the helm always answers.
  const way = 0.35 + Math.min(Math.abs(ship.speed) / 60, 1) * 0.65;
  const turnRate = 1.5 * way * crewFactor * (0.55 + ship.sail * 0.45);
  if (input.port) ship.heading = wrapAngle(ship.heading - turnRate * dt);
  if (input.starboard) ship.heading = wrapAngle(ship.heading + turnRate * dt);

  // Target speed from the wind: point of sail x wind strength x sail plan.
  const angleToWind = wrapAngle(ship.heading - wind.dir);
  const sailPower = pointOfSailFactor(angleToWind) * currentWindStrength(wind);
  const topSpeed = 92 * (0.55 + ship.sail * 0.45);
  const target = topSpeed * sailPower * (1 - loadFactor * 0.35);
  // Ease toward the target: she gathers way smoothly, loses it slowly.
  const rate = target > ship.speed ? 0.9 : 0.45;
  ship.speed += (target - ship.speed) * Math.min(1, rate * dt);

  ship.x += Math.cos(ship.heading) * ship.speed * dt;
  ship.y += Math.sin(ship.heading) * ship.speed * dt;

  // Heel into the wind on a reach — pure feel, drawn by the renderer.
  const heelTarget = Math.sin(angleToWind) * 0.1 * ship.sail * currentWindStrength(wind);
  ship.heel += (heelTarget - ship.heel) * Math.min(1, 2 * dt);
  ship.bobPhase += dt * 1.6;

  // Wake trail: keep the last ~26 positions, spaced by distance sailed.
  const last = ship.wake[ship.wake.length - 1];
  if (!last || Math.hypot(ship.x - last.x, ship.y - last.y) > 14) {
    ship.wake.push({ x: ship.x, y: ship.y, a: 0.55 });
    if (ship.wake.length > 26) ship.wake.shift();
  }
  for (const w of ship.wake) w.a -= dt * 0.09;
  ship.wake = ship.wake.filter((w) => w.a > 0);
}

/** Raise or lower sail a notch (W / S keys). Returns the new sail setting. */
export function trimSail(ship, up) {
  ship.sail += up ? 0.25 : -0.25;
  if (ship.sail > 1) ship.sail = 1;
  if (ship.sail < 0) ship.sail = 0;
  return ship.sail;
}

/** Sail-plan label for the HUD. */
export function sailPlanName(sail) {
  if (sail <= 0.05) return 'BARE POLES';
  if (sail < 0.4) return 'REEFED';
  if (sail < 0.75) return 'HALF SAIL';
  if (sail < 0.99) return 'FULL SAIL';
  return 'ALL CANVAS';
}

/**
 * Draw a ship on ctx at world position (already translated to screen space).
 * kind: 'player' | 'sloop' | 'brig' | 'galleon' — each a distinct silhouette:
 * sloop one mast, brig two, galleon three masts with high castles; the player's
 * Golden Tide flies a gold pennant, enemies fly black or red.
 * scale: pixels per ship-length unit. heel: radians of list. t: time for sail billow.
 */
export function drawShip(ctx, ship, kind, t, opts = {}) {
  const scale = opts.scale ?? 1;
  const sail = ship.sail ?? 1;
  const hullColor = opts.hullColor ?? '#5a3a22';
  const sailColor = opts.sailColor ?? '#f3e6c8';
  const flagColor = opts.flagColor ?? '#f2c14e';
  const damaged = ship.hull != null && ship.maxHull ? ship.hull / ship.maxHull < 0.4 : false;

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.heading + (ship.heel || 0) * 0.4);
  ctx.scale(scale, scale);

  const L = 46; // hull length
  const W = 15; // hull beam

  // soft shadow on the water
  ctx.fillStyle = 'rgba(4, 30, 42, 0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 3, L * 0.55, W * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();

  // wake foam behind the stern
  if (ship.wake && ship.wake.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ship.wake[0].x - ship.x, ship.wake[0].y - ship.y);
    for (const w of ship.wake) ctx.lineTo(w.x - ship.x, w.y - ship.y);
    ctx.stroke();
  }

  // hull: pointed bow, rounded stern, deck planks
  ctx.fillStyle = hullColor;
  ctx.beginPath();
  ctx.moveTo(L * 0.55, 0);
  ctx.quadraticCurveTo(L * 0.42, -W * 0.62, L * 0.05, -W * 0.55);
  ctx.quadraticCurveTo(-L * 0.5, -W * 0.5, -L * 0.55, 0);
  ctx.quadraticCurveTo(-L * 0.5, W * 0.5, L * 0.05, W * 0.55);
  ctx.quadraticCurveTo(L * 0.42, W * 0.62, L * 0.55, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,16,6,0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // deck planks + gold trim stripe
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-L * 0.42, i * W * 0.18);
    ctx.lineTo(L * 0.4, i * W * 0.18);
    ctx.stroke();
  }
  ctx.strokeStyle = flagColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-L * 0.4, -W * 0.42);
  ctx.quadraticCurveTo(0, -W * 0.5, L * 0.38, -W * 0.3);
  ctx.stroke();

  // stern castle (tall on a galleon, low on a sloop)
  const castleH = kind === 'galleon' ? 13 : kind === 'brig' ? 9 : 6;
  ctx.fillStyle = shade(hullColor, -18);
  ctx.fillRect(-L * 0.55, -castleH / 2, L * 0.2, castleH);
  ctx.strokeStyle = 'rgba(30,16,6,0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-L * 0.55, -castleH / 2, L * 0.2, castleH);

  // masts + sails: sloop 1, brig 2, galleon 3
  const masts = kind === 'sloop' ? [8] : kind === 'brig' ? [-14, 14] : [-20, 2, 20];
  const billow = Math.sin(t * 2.2 + ship.x * 0.01) * 2.2 * sail;
  for (const mx of masts) {
    // mast
    ctx.strokeStyle = '#3a2412';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(mx, -W * 0.5);
    ctx.lineTo(mx, W * 0.5);
    ctx.stroke();
    if (sail > 0.05) {
      // billowing square sail, drawn across the beam
      const sw = 34 * (0.5 + sail * 0.5);
      const sh = 20 * sail + 3;
      ctx.fillStyle = sailColor;
      ctx.beginPath();
      ctx.moveTo(mx - sw / 2, -sh / 2 + billow * 0.3);
      ctx.quadraticCurveTo(mx, -sh / 2 - 4 - billow, mx + sw / 2, -sh / 2 + billow * 0.3);
      ctx.lineTo(mx + sw / 2, sh / 2);
      ctx.quadraticCurveTo(mx, sh / 2 + 4 + billow, mx - sw / 2, sh / 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,20,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // sail seams
      ctx.strokeStyle = 'rgba(120,90,40,0.35)';
      ctx.beginPath();
      ctx.moveTo(mx - sw / 4, -sh / 2 + 1);
      ctx.lineTo(mx - sw / 4, sh / 2 - 1);
      ctx.moveTo(mx + sw / 4, -sh / 2 + 1);
      ctx.lineTo(mx + sw / 4, sh / 2 - 1);
      ctx.stroke();
    }
  }

  // bowsprit + pennant
  ctx.strokeStyle = '#3a2412';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.lineTo(L * 0.68, 0);
  ctx.stroke();
  ctx.fillStyle = flagColor;
  ctx.beginPath();
  ctx.moveTo(L * 0.68, 0);
  ctx.lineTo(L * 0.58, -4);
  ctx.lineTo(L * 0.58, 4);
  ctx.closePath();
  ctx.fill();

  // cannon puffs of smoke damage when hurt
  if (damaged) {
    ctx.fillStyle = 'rgba(40,40,40,0.5)';
    ctx.beginPath();
    ctx.arc(-L * 0.2 + Math.sin(t * 3) * 3, -4, 4 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** Darken/lighten a #rrggbb color by delta. */
export function shade(hex, delta) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + delta));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + delta));
  const b = Math.max(0, Math.min(255, (n & 0xff) + delta));
  return `rgb(${r},${g},${b})`;
}
