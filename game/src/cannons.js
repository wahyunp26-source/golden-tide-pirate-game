// cannons.js — broadsides for GOLDEN TIDE.
// Hold an aim key and a golden arc is drawn on the water from the ship's side,
// showing the broadside cone and where the shot will land. Fire, and a volley of
// iron balls arcs out with recoil, smoke and splashes; a hit tears hull and
// throws up a spray of splinters. Reload time depends on the crew.

import { wrapAngle } from './wind.js';
import { reloadFactor } from './crew.js';

export const BROADSIDE_RANGE = 340;
export const BROADSIDE_SPREAD = 0.55; // radians of cone
export const BASE_RELOAD = 2.6; // seconds at baseline crew

/** The aiming arc for a broadside: origin + the cone's two edge rays + range ring. */
export function aimArc(ship, side) {
  // side: -1 = port (left), +1 = starboard (right)
  const sideAngle = ship.heading + side * (Math.PI / 2);
  const ox = ship.x + Math.cos(sideAngle) * 20;
  const oy = ship.y + Math.sin(sideAngle) * 20;
  return {
    ox, oy,
    dir: sideAngle,
    range: BROADSIDE_RANGE,
    spread: BROADSIDE_SPREAD,
    // predicted impact point: mid-cone at 78% of range
    ix: ox + Math.cos(sideAngle) * BROADSIDE_RANGE * 0.78,
    iy: oy + Math.sin(sideAngle) * BROADSIDE_RANGE * 0.78,
  };
}

/** Can the ship fire now? Reload is tracked on ship.reload (seconds left). */
export function canFire(ship) {
  return (ship.reload ?? 0) <= 0;
}

/**
 * Fire a broadside. Spawns one ball per cannon (capped at 6 drawn), kicks the
 * ship sideways a touch, and starts the reload clock. Returns the balls created.
 */
export function fireBroadside(state, ship, side, isPlayer) {
  if (!canFire(ship)) return [];
  const arc = aimArc(ship, side);
  const count = Math.min(ship.cannons || 2, 6);
  const balls = [];
  for (let i = 0; i < count; i++) {
    const f = count === 1 ? 0 : (i / (count - 1) - 0.5);
    const ang = arc.dir + f * BROADSIDE_SPREAD * 0.85 + (Math.random() - 0.5) * 0.06;
    const speed = 420 + Math.random() * 60;
    balls.push({
      x: arc.ox, y: arc.oy,
      vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      range: BROADSIDE_RANGE * (0.85 + Math.random() * 0.3),
      travelled: 0,
      fromPlayer: isPlayer,
      damage: 9 + (ship.cannons >= 6 ? 3 : 0),
    });
  }
  ship.reload = BASE_RELOAD * reloadFactor(state.player);
  // recoil: a shove away from the broadside
  ship.x -= Math.cos(arc.dir) * 4;
  ship.y -= Math.sin(arc.dir) * 4;
  // muzzle smoke
  for (let i = 0; i < count; i++) {
    state.parts.push({
      kind: 'smoke', x: arc.ox + (Math.random() - 0.5) * 20, y: arc.oy + (Math.random() - 0.5) * 20,
      vx: Math.cos(arc.dir) * 30 + (Math.random() - 0.5) * 30,
      vy: Math.sin(arc.dir) * 30 + (Math.random() - 0.5) * 30,
      life: 1.6, maxLife: 1.6, size: 14 + Math.random() * 10,
    });
  }
  state.audio?.boom?.();
  return balls;
}

/** Move balls, splash them out at range, test hits against ships. Returns events. */
export function updateBalls(state, dt) {
  const events = [];
  for (const b of state.balls) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const step = Math.hypot(b.vx, b.vy) * dt;
    b.travelled += step;
    // hit the player?
    if (!b.fromPlayer) {
      const p = state.player;
      if (Math.hypot(b.x - p.x, b.y - p.y) < 30) {
        p.hull -= b.damage;
        b.dead = true;
        events.push({ kind: 'hit-player', damage: b.damage });
        spawnHitBurst(state, b.x, b.y);
        continue;
      }
    }
    // hit an enemy?
    if (b.fromPlayer) {
      for (const e of state.enemies) {
        if (e.sunk) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) < 32) {
          e.hull -= b.damage;
          b.dead = true;
          events.push({ kind: 'hit-enemy', enemy: e, damage: b.damage });
          spawnHitBurst(state, b.x, b.y);
          if (e.hull <= 0 && !e.sunk) {
            e.sunk = true;
            e.sinkT = 0;
            events.push({ kind: 'sunk', enemy: e });
          }
          break;
        }
      }
      if (b.dead) continue;
    }
    // ran out of range: splash
    if (b.travelled >= b.range) {
      b.dead = true;
      state.parts.push({
        kind: 'splash', x: b.x, y: b.y, vx: 0, vy: 0,
        life: 0.7, maxLife: 0.7, size: 10 + Math.random() * 8,
      });
      state.audio?.splash?.();
    }
  }
  state.balls = state.balls.filter((b) => !b.dead);
  return events;
}

/** Wood-splinter burst where a ball struck home. */
export function spawnHitBurst(state, x, y) {
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    state.parts.push({
      kind: 'splinter', x, y,
      vx: Math.cos(a) * (40 + Math.random() * 90),
      vy: Math.sin(a) * (40 + Math.random() * 90),
      life: 0.5 + Math.random() * 0.4, maxLife: 0.9, size: 3 + Math.random() * 3,
    });
  }
  state.parts.push({ kind: 'smoke', x, y, vx: 0, vy: -12, life: 1.0, maxLife: 1.0, size: 18 });
}

/** Advance smoke / splashes / splinters. */
export function updateParticles(state, dt) {
  for (const p of state.parts) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
    if (p.kind === 'smoke') p.size += dt * 14;
  }
  state.parts = state.parts.filter((p) => p.life > 0);
}

/** Draw the golden aiming arc on the water for a broadside. */
export function drawAimArc(ctx, ship, side, t) {
  const arc = aimArc(ship, side);
  const pulse = 0.55 + Math.sin(t * 5) * 0.2;
  ctx.save();
  // cone fill
  ctx.fillStyle = `rgba(242, 193, 78, ${0.10 * pulse + 0.05})`;
  ctx.beginPath();
  ctx.moveTo(arc.ox, arc.oy);
  ctx.arc(arc.ox, arc.oy, arc.range, arc.dir - arc.spread / 2, arc.dir + arc.spread / 2);
  ctx.closePath();
  ctx.fill();
  // dashed edge rays
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = `rgba(242, 193, 78, ${0.85 * pulse + 0.15})`;
  ctx.lineWidth = 2.5;
  for (const edge of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(arc.ox, arc.oy);
    ctx.lineTo(
      arc.ox + Math.cos(arc.dir + edge * arc.spread / 2) * arc.range,
      arc.oy + Math.sin(arc.dir + edge * arc.spread / 2) * arc.range,
    );
    ctx.stroke();
  }
  // range ring
  ctx.beginPath();
  ctx.arc(arc.ox, arc.oy, arc.range, arc.dir - arc.spread / 2, arc.dir + arc.spread / 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // predicted impact marker: crosshair + dotted fall line
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(arc.ix, arc.iy, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(arc.ix - 18, arc.iy);
  ctx.lineTo(arc.ix + 18, arc.iy);
  ctx.moveTo(arc.ix, arc.iy - 18);
  ctx.lineTo(arc.ix, arc.iy + 18);
  ctx.stroke();
  // range dots along the centre line
  ctx.fillStyle = 'rgba(255, 233, 168, 0.8)';
  for (let f = 0.25; f < 0.95; f += 0.18) {
    ctx.beginPath();
    ctx.arc(arc.ox + Math.cos(arc.dir) * arc.range * f, arc.oy + Math.sin(arc.dir) * arc.range * f, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Draw flying balls, smoke, splashes and splinters. */
export function drawProjectiles(ctx, state) {
  for (const b of state.balls) {
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // motion streak
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
    ctx.stroke();
  }
  for (const p of state.parts) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(220, 220, 210, ${a * 0.45})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'splash') {
      ctx.strokeStyle = `rgba(255, 255, 255, ${a * 0.9})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${a * 0.7})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 6 * a, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'splinter') {
      ctx.fillStyle = `rgba(120, 80, 40, ${a})`;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
  }
}
