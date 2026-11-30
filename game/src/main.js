// main.js — GOLDEN TIDE game loop.
// Boots the world, owns the loop (fixed-dt update, render), input (keyboard +
// mouse), the camera, and the screenshot debug hooks: ?scene=cover|port|chase|
// cannon seeds a real gameplay state so the screenshots are the game itself,
// not a mockup. ?seed=N fixes the world layout.

import { createWind, updateWind, wrapAngle, currentWindStrength, mulberry32 } from './wind.js';
import { createShip, steerShip, trimSail, drawShip, sailPlanName } from './sailing.js';
import { createWorld, drawChartSea, drawCompassRose, nearestPort, islandHit, reefHit, clampToWorld, WORLD_W, WORLD_H } from './world-chart.js';
import { buyCargo, sellCargo, loadFactor, cargoWeight } from './trading.js';
import { hireCrew, payWages, battleMorale } from './crew.js';
import { fireBroadside, updateBalls, updateParticles, drawAimArc, drawProjectiles, canFire } from './cannons.js';
import { spawnEnemy, maintainEnemies, updateEnemy, drawEnemy, ENEMY_KINDS } from './enemy-ai.js';
import * as audio from './audio.js';
import { drawTopBar, drawWindCompass, drawMiniChart, drawControlsHint, drawMessages, drawReload, drawPortPanel, drawTitle, drawEndCard } from './hud.js';

const VW = 1280;
const VH = 800;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261130);
const scene = params.get('scene') || params.get('shot') || null;
const rng = mulberry32(seed);

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
const state = {
  time: 0,
  seed,
  rng,
  wind: createWind(rng),
  world: createWorld(seed),
  player: null,
  enemies: [],
  balls: [],
  parts: [],
  messages: [],
  cam: { x: 0, y: 0 },
  keys: {},
  mouse: { x: 0, y: 0, down: false },
  mode: scene ? 'sail' : 'title', // screenshot scenes skip the title
  portPanel: null,
  nearPort: null,
  shipsSunk: 0,
  goldEarned: 0,
  lastSpawn: -999,
  aimSide: 0, // -1 port aim, +1 starboard aim, 0 none
  audio,
  scene,
};

function newPlayer(x, y, heading) {
  const ship = createShip(x, y, heading, { hull: 100, maxHull: 100, sail: 1 });
  return {
    ...ship,
    gold: 120,
    crew: 8,
    morale: 75,
    cannons: 2,
    hold: 0,
    maxHold: 40,
    cargo: { Rum: 4, Sugar: 3 },
    reload: 0,
    notoriety: 0,
    reefT: 0,
  };
}

state.player = newPlayer(3000, 2100, -Math.PI / 2);

// Seed enemies for the open sea.
state.enemies.push(spawnEnemy(state.world, 'brig', 3600, 1500, rng));
state.enemies.push(spawnEnemy(state.world, 'sloop', 2400, 2900, rng));
state.enemies.push(spawnEnemy(state.world, 'galleon', 4400, 2700, rng));

// ---------------------------------------------------------------------------
// Screenshot scene seeds — real gameplay states, set up before the first frame.
// ---------------------------------------------------------------------------
function seedScene(name) {
  const p = state.player;
  if (name === 'cover') {
    // Ship under full sail on the charted sea: Port Ember + Skull Isle in view.
    p.x = 1500; p.y = 1250; p.heading = -0.7; p.sail = 1; p.speed = 62;
    p.gold = 342; p.crew = 14; p.cargo = { Rum: 6, Sugar: 8, Silk: 3 };
    state.wind.dir = 2.6; state.wind.strength = 0.72;
    state.enemies = [spawnEnemy(state.world, 'sloop', 1600, 900, rng)];
  } else if (name === 'port') {
    // Docked at Port Ember with the crew/cargo panel open.
    const port = state.world.ports[0];
    p.x = port.x + 95; p.y = port.y + 40; p.heading = 0.4; p.sail = 0; p.speed = 0;
    p.gold = 286; p.crew = 12; p.cargo = { Rum: 8, Sugar: 5, Spices: 2, Gunpowder: 3 };
    state.portPanel = { port };
    state.mode = 'port';
  } else if (name === 'chase') {
    // An enemy sail on the horizon, closing fast, both under full canvas.
    p.x = 2900; p.y = 2000; p.heading = -0.5; p.sail = 1; p.speed = 66;
    p.gold = 410; p.crew = 16; p.notoriety = 4;
    state.wind.dir = 2.4; state.wind.strength = 0.8;
    const e = spawnEnemy(state.world, 'brig', 2550, 2250, rng);
    e.state = 'chase';
    state.enemies = [e, spawnEnemy(state.world, 'sloop', 3250, 1850, rng)];
  } else if (name === 'cannon') {
    // Broadside mid-flight: arc drawn, balls in the air, smoke + splashes.
    // The galleon sits on the STARBOARD side, inside the arc's cone.
    p.x = 2800; p.y = 2100; p.heading = -0.35; p.sail = 0.85; p.speed = 40;
    p.gold = 455; p.crew = 18; p.notoriety = 6; p.cannons = 6;
    state.wind.dir = 2.2; state.wind.strength = 0.65;
    const e = spawnEnemy(state.world, 'galleon', 2900, 2380, rng);
    e.state = 'chase';
    state.enemies = [e];
    state.aimSide = 1;
    // fire once now so balls + smoke are mid-flight on the first frames
    const balls = fireBroadside(state, p, 1, true);
    state.balls.push(...balls);
    // splashes near the galleon, as if the last volley just landed (long-lived
    // so they survive to the screenshot moment)
    for (let i = 0; i < 3; i++) {
      state.parts.push({
        kind: 'splash', x: 2880 + (rng() - 0.5) * 90, y: 2320 + (rng() - 0.5) * 70,
        vx: 0, vy: 0, life: 2.6, maxLife: 2.8, size: 12 + rng() * 6,
      });
    }
  }
}
if (scene) seedScene(scene);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function toast(text) {
  state.messages.push({ text, life: 4 });
  if (state.messages.length > 4) state.messages.shift();
}

function openPort(port) {
  state.portPanel = { port };
  state.mode = 'port';
  audio.coin();
}

function closePort(paidWages) {
  state.portPanel = null;
  state.mode = 'sail';
  if (paidWages) {
    const w = payWages(state.player);
    toast(w.msg);
  }
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------
addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
  audio.initAudio();
  const k = e.key.toLowerCase();
  state.keys[k] = true;

  if (state.mode === 'title' && (k === 'enter' || k === ' ')) {
    state.mode = 'sail';
    toast('Fair winds, Captain — find a port, trade, and watch the horizon.');
    return;
  }
  if ((state.mode === 'over' || state.mode === 'won') && k === 'r') {
    location.reload();
    return;
  }
  if (state.mode === 'port') {
    if (k === 'e' || k === 'escape') closePort(true);
    return;
  }
  if (state.mode !== 'sail') return;

  if (k === 'w') { trimSail(state.player, true); toast(`Sails: ${sailPlanName(state.player.sail)}`); }
  if (k === 's') { trimSail(state.player, false); toast(`Sails: ${sailPlanName(state.player.sail)}`); }
  if (k === 'q') state.aimSide = state.aimSide === -1 ? 0 : -1;
  if (k === 'e' && state.nearPort) openPort(state.nearPort);
  if (k === 'm') toast(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
  if (k === 'enter' && state.nearPort) openPort(state.nearPort);
});
addEventListener('keyup', (e) => { state.keys[e.key.toLowerCase()] = false; });

canvas.addEventListener('mousedown', (e) => {
  audio.initAudio();
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (VW / r.width);
  const my = (e.clientY - r.top) * (VH / r.height);
  state.mouse = { x: mx, y: my, down: true };
  if (state.mode === 'port' && state.portRects) {
    for (const rect of state.portRects) {
      if (mx >= rect.x && mx <= rect.x + rect.w && my >= rect.y && my <= rect.y + rect.h) {
        handlePortClick(rect);
        break;
      }
    }
  } else if (state.mode === 'title') {
    state.mode = 'sail';
  }
});
addEventListener('mouseup', () => { state.mouse.down = false; });

function handlePortClick(rect) {
  const p = state.player;
  const port = state.portPanel.port;
  let res = null;
  if (rect.action === 'buy1' || rect.action === 'buy5') {
    res = buyCargo(p, port, rect.arg, rect.action === 'buy1' ? 1 : 5);
  } else if (rect.action === 'sell1' || rect.action === 'sell5') {
    res = sellCargo(p, port, rect.arg, rect.action === 'sell1' ? 1 : 5);
  } else if (rect.action === 'hire') {
    res = hireCrew(p, port, rect.arg);
  } else if (rect.action === 'up-cannons') {
    if (p.gold >= 80 && p.cannons < 8) { p.gold -= 80; p.cannons += 2; res = { ok: true, msg: `Two more guns run out — ${p.cannons} cannons now.` }; }
    else res = { ok: false, msg: 'Cannot fit more guns.' };
  } else if (rect.action === 'up-repair') {
    if (p.gold >= 10 && p.hull < p.maxHull) { p.gold -= 10; p.hull = Math.min(p.maxHull, p.hull + 25); res = { ok: true, msg: 'Hull patched and caulked.' }; }
    else res = { ok: false, msg: 'Hull is already sound.' };
  } else if (rect.action === 'up-hold') {
    if (p.gold >= 60) { p.gold -= 60; p.maxHold += 20; res = { ok: true, msg: 'Hold deepened — +20 weight.' }; }
    else res = { ok: false, msg: 'Need 60 gold.' };
  } else if (rect.action === 'sail') {
    closePort(true);
    return;
  }
  if (res) {
    toast(res.msg);
    if (res.ok) audio.coin();
  }
}

// ---------------------------------------------------------------------------
// Update
// ---------------------------------------------------------------------------
function update(dt) {
  state.time += dt;
  updateWind(state.wind, dt);
  audio.setWindLevel(currentWindStrength(state.wind));

  for (const m of state.messages) m.life -= dt;
  state.messages = state.messages.filter((m) => m.life > 0);

  const p = state.player;
  p.reload = Math.max(0, (p.reload ?? 0) - dt);

  if (state.mode === 'sail') {
    const input = {
      port: !!(state.keys['arrowleft'] || state.keys['a']),
      starboard: !!(state.keys['arrowright'] || state.keys['d']),
    };
    steerShip(p, state.wind, input, dt, p.crew, loadFactor(p));
    clampToWorld(p);

    // island bump: shove off + hull damage
    const isl = islandHit(state.world, p.x, p.y, 26);
    if (isl) {
      const a = Math.atan2(p.y - isl.y, p.x - isl.x);
      p.x = isl.x + Math.cos(a) * (isl.r * 0.82 + 30);
      p.y = isl.y + Math.sin(a) * (isl.r * 0.82 + 30);
      p.speed *= 0.4;
      p.hull -= 6 * dt * 10;
      toast('⚠ You ran aground on ' + isl.name + '!');
      audio.creak();
    }
    // reef scrape: slow bleed
    const reef = reefHit(state.world, p.x, p.y, 24);
    if (reef) {
      p.reefT += dt;
      if (p.reefT > 1) {
        p.hull -= 2;
        p.reefT = 0;
        toast('⚠ Reef scrape — hull taking damage!');
      }
      p.speed *= 0.995;
    } else p.reefT = 0;

    // firing: Space = starboard, Q toggles aim; click fires the aimed side
    if (state.keys[' '] && canFire(p)) {
      const balls = fireBroadside(state, p, 1, true);
      state.balls.push(...balls);
    }
    // cannon screenshot scene: keep a fresh volley in the air at all times
    if (scene === 'cannon' && canFire(p)) {
      const balls = fireBroadside(state, p, 1, true);
      state.balls.push(...balls);
    }
    if (state.aimSide !== 0 && state.keys['f'] && canFire(p)) {
      const balls = fireBroadside(state, p, state.aimSide, true);
      state.balls.push(...balls);
    }

    state.nearPort = nearestPort(state.world, p.x, p.y);
    maintainEnemies(state, rng);
    if (p.hull <= 0) {
      state.mode = 'over';
      battleMorale(p, false);
    }
    if (p.notoriety >= 10 && state.mode === 'sail') {
      state.mode = 'won';
      audio.fanfare();
    }
  }

  for (const e of state.enemies) updateEnemy(state, e, dt);
  state.enemies = state.enemies.filter((e) => !e.sunk || e.sinkT < 2.4);

  const events = state.mode === 'port' ? [] : updateBalls(state, dt);
  for (const ev of events) {
    if (ev.kind === 'hit-enemy') {
      toast(`Hit! ${ev.enemy.def.name} −${ev.damage} hull.`);
    } else if (ev.kind === 'hit-player') {
      toast(`💥 Hit! Your hull −${ev.damage}.`);
      battleMorale(p, false);
    } else if (ev.kind === 'sunk') {
      const loot = ev.enemy.def.loot;
      p.gold += loot;
      state.goldEarned += loot;
      state.shipsSunk += 1;
      p.notoriety = Math.min(10, p.notoriety + 1);
      battleMorale(p, true);
      toast(`🏴 ${ev.enemy.def.name} sunk! Loot +${loot} gold.`);
      audio.fanfare();
    }
  }
  updateParticles(state, dt);

  // camera follows the player, clamped to the world
  const cam = state.cam;
  cam.x = Math.max(0, Math.min(WORLD_W - VW, p.x - VW / 2));
  cam.y = Math.max(0, Math.min(WORLD_H - VH, p.y - VH / 2));
  // screenshot scenes: nudge the camera so the composition shows the chart
  if (scene === 'cover') { cam.x = 650; cam.y = 650; }
  if (scene === 'port') { cam.x = 340; cam.y = 420; }
  if (scene === 'chase') { cam.x = 2250; cam.y = 1600; }
  if (scene === 'cannon') { cam.x = 2250; cam.y = 1850; }
}

// ---------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------
function render() {
  const cam = state.cam;
  ctx.clearRect(0, 0, VW, VH);
  drawChartSea(ctx, state.world, cam, VW, VH, state.time);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // aiming arc under the ships so it reads as drawn on the water
  if (state.mode === 'sail' && state.aimSide !== 0) {
    drawAimArc(ctx, state.player, state.aimSide, state.time);
  }
  // cannon scene keeps its arc up even without a key held
  if (scene === 'cannon' && state.mode === 'sail') {
    drawAimArc(ctx, state.player, 1, state.time);
  }

  for (const e of state.enemies) drawEnemy(ctx, e, state.time, cam);
  drawShip(ctx, state.player, 'player', state.time, { flagColor: '#f2c14e', scale: 1.5 });
  drawProjectiles(ctx, { balls: state.balls, parts: state.parts });
  ctx.restore();

  // world-space compass rose, fixed to the chart near the cover composition
  drawCompassRose(ctx, 1060, 640, 52, -state.wind.dir + Math.PI / 2, state.time);

  drawTopBar(ctx, state, VW);
  drawWindCompass(ctx, state, VW, VH);
  drawMiniChart(ctx, state, VW, VH);
  drawReload(ctx, state);
  drawMessages(ctx, state, VW);
  if (state.mode === 'sail' || state.mode === 'port') drawControlsHint(ctx, state, VW, VH);
  if (state.mode === 'port' && state.portPanel) drawPortPanel(ctx, state, VW, VH);
  if (state.mode === 'title') drawTitle(ctx, state, VW, VH);
  if (state.mode === 'over' || state.mode === 'won') drawEndCard(ctx, state, VW, VH);
}

// ---------------------------------------------------------------------------
// Loop
// ---------------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Debug handle for play-testing (not part of the game UI).
window.__goldenTide = {
  state,
  fire: (side) => { const b = fireBroadside(state, state.player, side, true); state.balls.push(...b); },
  dock: () => { const port = nearestPort(state.world, state.player.x, state.player.y, 600); if (port) openPort(port); },
};
