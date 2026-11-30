// enemy-ai.js — rival captains of GOLDEN TIDE.
// Three silhouettes, three tempers: the Sloop (fast, weak, harries you), the Brig
// (even-handed hunter), the Galleon (slow, heavy, rich prize). Each patrols a
// waypoint loop, chases when the player comes close or grows notorious, and flees
// for the horizon when its hull is shot through. They fire broadsides of their own.

import { createShip, steerShip, drawShip } from './sailing.js';
import { wrapAngle } from './wind.js';
import { fireBroadside } from './cannons.js';

export const ENEMY_KINDS = {
  sloop: { name: 'Cutthroat Sloop', hull: 45, cannons: 2, speed: 1.25, loot: 40, flag: '#c0392b', sailColor: '#e8d5a3', hullColor: '#4a2f1d', sight: 520, aggro: 420 },
  brig: { name: 'Black Brig', hull: 80, cannons: 4, speed: 1.0, loot: 90, flag: '#1a1a1a', sailColor: '#d8c9a3', hullColor: '#3d2b1a', sight: 620, aggro: 520 },
  galleon: { name: 'Treasure Galleon', hull: 140, cannons: 6, speed: 0.75, loot: 200, flag: '#7a1f1f', sailColor: '#f3e6c8', hullColor: '#5a3a22', sight: 700, aggro: 600 },
};

/** Spawn an enemy of a kind at a position, with a patrol loop. */
export function spawnEnemy(world, kind, x, y, rng) {
  const def = ENEMY_KINDS[kind];
  const ship = createShip(x, y, rng() * Math.PI * 2, { hull: def.hull, maxHull: def.hull, sail: 0.8 });
  ship.cannons = def.cannons;
  ship.reload = 0;
  const waypoints = [];
  for (let i = 0; i < 3; i++) {
    waypoints.push({
      x: Math.max(200, Math.min(5800, x + (rng() - 0.5) * 1600)),
      y: Math.max(200, Math.min(4000, y + (rng() - 0.5) * 1600)),
    });
  }
  return {
    kind, def, ship, x, y,
    heading: ship.heading,
    hull: def.hull, maxHull: def.hull,
    cannons: def.cannons,
    state: 'patrol', // patrol | chase | flee
    waypoint: 0, waypoints,
    reload: 0,
    sunk: false, sinkT: 0,
    aggroT: 0,
  };
}

/** Keep 3-5 enemies on the chart, spawning new ones far from the player. */
export function maintainEnemies(state, rng) {
  const alive = state.enemies.filter((e) => !e.sunk).length;
  if (alive >= 4 || state.enemies.length >= 7) return;
  if (state.time - (state.lastSpawn ?? -999) < 14) return;
  state.lastSpawn = state.time;
  const kinds = ['sloop', 'sloop', 'brig', 'brig', 'galleon'];
  const kind = kinds[Math.floor(rng() * kinds.length)];
  // spawn off-screen from the player, inside the world
  const a = rng() * Math.PI * 2;
  const d = 1100 + rng() * 500;
  const x = Math.max(200, Math.min(5800, state.player.x + Math.cos(a) * d));
  const y = Math.max(200, Math.min(4000, state.player.y + Math.sin(a) * d));
  state.enemies.push(spawnEnemy(state.world, kind, x, y, rng));
}

/** One enemy's brain for dt seconds. */
export function updateEnemy(state, e, dt) {
  if (e.sunk) {
    e.sinkT += dt;
    return;
  }
  const p = state.player;
  const ship = e.ship;
  const dist = Math.hypot(p.x - e.x, p.y - e.y);
  const notorietyPull = p.notoriety * 40;

  // pick a state
  if (e.hull < e.maxHull * 0.3) e.state = 'flee';
  else if (dist < e.def.aggro + notorietyPull) e.state = 'chase';
  else if (dist > e.def.sight + 300) e.state = 'patrol';

  // steer toward a target point
  let tx, ty;
  if (e.state === 'chase') { tx = p.x; ty = p.y; }
  else if (e.state === 'flee') {
    // run away from the player, toward the nearest world edge
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    tx = e.x + Math.cos(a) * 800;
    ty = e.y + Math.sin(a) * 800;
  } else {
    const wp = e.waypoints[e.waypoint];
    tx = wp.x; ty = wp.y;
    if (Math.hypot(wp.x - e.x, wp.y - e.y) < 120) e.waypoint = (e.waypoint + 1) % e.waypoints.length;
  }
  const want = Math.atan2(ty - e.y, tx - e.x);
  const diff = wrapAngle(want - ship.heading);
  const input = { port: diff < -0.08, starboard: diff > 0.08 };
  steerShip(ship, state.wind, input, dt, 12, 0);
  // enemies sail a touch faster or slower by kind
  ship.speed *= e.def.speed > 1 ? 1.0 : 1.0;
  e.x = ship.x; e.y = ship.y; e.heading = ship.heading;

  // fire a broadside when the player is abeam and in range
  e.reload = Math.max(0, (e.reload ?? 0) - dt);
  if (e.state === 'chase' && dist < 380 && e.reload <= 0) {
    const side = Math.sin(wrapAngle(Math.atan2(p.y - e.y, p.x - e.x) - e.heading)) > 0 ? 1 : -1;
    const shipForFire = { ...ship, reload: 0, cannons: e.cannons, x: e.x, y: e.y, heading: e.heading };
    const balls = fireBroadside(state, shipForFire, side, false);
    state.balls.push(...balls);
    e.reload = 3.4 + Math.random() * 1.6;
  }
}

/** Draw an enemy ship + its name + hull bar when hurt. */
export function drawEnemy(ctx, e, t, cam) {
  if (e.sunk) {
    // sinking: list hard, slide under, bubbles
    const a = Math.max(0, 1 - e.sinkT / 2.2);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(e.x, e.y);
    ctx.rotate(e.heading + e.sinkT * 0.7);
    ctx.fillStyle = '#3d2b1a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = `rgba(255,255,255,${a * 0.7})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(e.x + (i - 1) * 14, e.y - 8, 4 + e.sinkT * 6 + i * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }
  const ship = { ...e.ship, x: e.x, y: e.y, heading: e.heading, sail: e.ship.sail, hull: e.hull, maxHull: e.maxHull };
  drawShip(ctx, ship, e.kind, t, {
    hullColor: e.def.hullColor, sailColor: e.def.sailColor, flagColor: e.def.flag, scale: 1.3,
  });
  // name + hull bar when damaged or chasing
  if (e.hull < e.maxHull || e.state === 'chase') {
    ctx.save();
    ctx.translate(e.x, e.y - 74);
    ctx.fillStyle = 'rgba(10, 8, 4, 0.75)';
    ctx.fillRect(-52, -22, 104, 20);
    ctx.fillStyle = '#f3e6c8';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(e.def.name.toUpperCase(), 0, -9);
    ctx.fillStyle = '#402010';
    ctx.fillRect(-48, -5, 96, 5);
    ctx.fillStyle = e.hull / e.maxHull > 0.5 ? '#7fc24f' : '#d94f3d';
    ctx.fillRect(-48, -5, 96 * Math.max(0, e.hull / e.maxHull), 5);
    ctx.restore();
  }
  // chase marker: red "!" over a hunting enemy
  if (e.state === 'chase') {
    ctx.fillStyle = '#ff5a4a';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', e.x + 34, e.y - 30);
  }
}
