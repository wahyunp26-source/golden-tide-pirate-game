// world-chart.js — the charted sea of GOLDEN TIDE.
// A big hand-placed world (6000 x 4200) drawn like a sailor's chart: parchment
// sea with depth contours, dashed trade routes, a compass rose, islands with
// beaches and palms, reefs as hazards, and five named ports. The layout is fixed
// by seed so screenshots are repeatable.

import { mulberry32 } from './wind.js';

export const WORLD_W = 6000;
export const WORLD_H = 4200;

/** Port definitions: name, position, what it buys dear / sells cheap, flavour. */
export function createWorld(seed = 20261130) {
  const rng = mulberry32(seed);
  const ports = [
    { name: 'Port Ember', x: 900, y: 800, buys: 'Rum', sells: 'Timber', desc: 'Home harbour of the Golden Tide', priceBias: { Rum: 1.25, Timber: 0.8, Sugar: 1.0, Silk: 1.1, Gunpowder: 1.0, Spices: 1.05 } },
    { name: 'Tortuga Cay', x: 5100, y: 900, buys: 'Gunpowder', sells: 'Rum', desc: 'Free port — no questions asked', priceBias: { Rum: 0.75, Timber: 1.1, Sugar: 1.05, Silk: 1.2, Gunpowder: 1.3, Spices: 1.0 } },
    { name: 'Isla Dorada', x: 4800, y: 3300, buys: 'Silk', sells: 'Sugar', desc: 'Gold-rush isle, silk-hungry', priceBias: { Rum: 1.1, Timber: 1.0, Sugar: 0.7, Silk: 1.35, Gunpowder: 1.1, Spices: 1.15 } },
    { name: 'Blackwater Bay', x: 1200, y: 3400, buys: 'Spices', sells: 'Gunpowder', desc: 'Smugglers’ cove in the mangroves', priceBias: { Rum: 1.0, Timber: 1.2, Sugar: 1.1, Silk: 0.9, Gunpowder: 0.8, Spices: 1.3 } },
    { name: 'Coral Anchorage', x: 3000, y: 2100, buys: 'Sugar', sells: 'Spices', desc: 'Mid-sea market on the reef road', priceBias: { Rum: 1.05, Timber: 0.95, Sugar: 1.3, Silk: 1.0, Gunpowder: 1.05, Spices: 0.75 } },
  ];

  const islands = [
    { x: 1900, y: 1500, r: 260, name: 'Skull Isle', palms: 9 },
    { x: 3800, y: 1400, r: 200, name: 'Parrot Rock', palms: 6 },
    { x: 2400, y: 2900, r: 230, name: 'Widow’s Tooth', palms: 7 },
    { x: 4400, y: 2400, r: 170, name: 'Rum Cay', palms: 5 },
    { x: 3100, y: 700, r: 150, name: 'Gull Island', palms: 5 },
    { x: 1500, y: 2300, r: 130, name: 'Turtle Back', palms: 4 },
  ];

  const reefs = [
    { x: 2600, y: 1800, r: 150 },
    { x: 3600, y: 2900, r: 180 },
    { x: 1700, y: 1100, r: 120 },
    { x: 4600, y: 1700, r: 140 },
    { x: 800, y: 2100, r: 110 },
  ];

  // Trade routes: dashed chart lines linking the ports in a loop.
  const routes = [
    [ports[0], ports[4], ports[1]],
    [ports[1], ports[2]],
    [ports[2], ports[3]],
    [ports[3], ports[0]],
    [ports[4], ports[2]],
  ];

  // Sea-serpent doodle spot for the chart's empty corner.
  const serpent = { x: 5400, y: 3600 };

  return { seed, ports, islands, reefs, routes, serpent, rng };
}

/** Nearest port within dockRange of a point, else null. */
export function nearestPort(world, x, y, dockRange = 170) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.ports) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return bestD <= dockRange ? best : null;
}

/** Circle collision with islands (solid) — returns the island hit or null. */
export function islandHit(world, x, y, radius = 26) {
  for (const isl of world.islands) {
    if (Math.hypot(isl.x - x, isl.y - y) < isl.r * 0.82 + radius) return isl;
  }
  return null;
}

/** Reef scrape check — returns the reef or null (reefs hurt, don't stop). */
export function reefHit(world, x, y, radius = 24) {
  for (const r of world.reefs) {
    if (Math.hypot(r.x - x, r.y - y) < r.r + radius) return r;
  }
  return null;
}

/** Keep a ship inside the chart. Returns true if it hit the edge. */
export function clampToWorld(ship) {
  let hit = false;
  if (ship.x < 80) { ship.x = 80; hit = true; }
  if (ship.x > WORLD_W - 80) { ship.x = WORLD_W - 80; hit = true; }
  if (ship.y < 80) { ship.y = 80; hit = true; }
  if (ship.y > WORLD_H - 80) { ship.y = WORLD_H - 80; hit = true; }
  return hit;
}

// ---------------------------------------------------------------------------
// Chart rendering
// ---------------------------------------------------------------------------

/** Draw the sea + chart dressing for the visible camera rect. */
export function drawChartSea(ctx, world, cam, vw, vh, t) {
  // deep teal sea with a slow breathing gradient
  const g = ctx.createLinearGradient(0, 0, 0, vh);
  g.addColorStop(0, '#0f5b6e');
  g.addColorStop(0.5, '#0d4a5e');
  g.addColorStop(1, '#0a3d50');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, vw, vh);

  // faint parchment chart grid, drifting with the camera
  ctx.strokeStyle = 'rgba(232, 213, 163, 0.07)';
  ctx.lineWidth = 1;
  const grid = 240;
  const ox = -(cam.x % grid);
  const oy = -(cam.y % grid);
  ctx.beginPath();
  for (let x = ox; x < vw; x += grid) { ctx.moveTo(x, 0); ctx.lineTo(x, vh); }
  for (let y = oy; y < vh; y += grid) { ctx.moveTo(0, y); ctx.lineTo(vw, y); }
  ctx.stroke();

  // swell: soft moving light bands on the water
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 10;
  for (let i = 0; i < 5; i++) {
    const y = ((i * 260 + t * 12 + cam.y * 0.3) % (vh + 260)) - 130;
    ctx.beginPath();
    for (let x = -20; x <= vw + 20; x += 40) {
      const yy = y + Math.sin(x * 0.008 + t * 0.8 + i) * 14;
      if (x === -20) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // depth contours around islands (wobbly rings)
  for (const isl of world.islands) {
    const sx = isl.x - cam.x;
    const sy = isl.y - cam.y;
    if (sx < -400 || sx > vw + 400 || sy < -400 || sy > vh + 400) continue;
    for (let ring = 1; ring <= 3; ring++) {
      ctx.strokeStyle = `rgba(232, 213, 163, ${0.16 - ring * 0.04})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const rr = isl.r + ring * 46;
      for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.25) {
        const wob = Math.sin(a * 3 + isl.x) * 10 + Math.sin(a * 7 + isl.y) * 6;
        const px = sx + Math.cos(a) * (rr + wob);
        const py = sy + Math.sin(a) * (rr + wob) * 0.92;
        if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }

  // dashed trade routes
  ctx.setLineDash([14, 12]);
  ctx.strokeStyle = 'rgba(242, 193, 78, 0.55)';
  ctx.lineWidth = 2;
  for (const route of world.routes) {
    ctx.beginPath();
    route.forEach((p, i) => {
      const px = p.x - cam.x;
      const py = p.y - cam.y;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // reefs: jagged coral clusters
  for (const r of world.reefs) {
    const sx = r.x - cam.x;
    const sy = r.y - cam.y;
    if (sx < -260 || sx > vw + 260 || sy < -260 || sy > vh + 260) continue;
    ctx.fillStyle = 'rgba(214, 120, 90, 0.85)';
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const rr = r.r * (0.45 + ((i * 37) % 10) / 22);
      const px = sx + Math.cos(a) * rr;
      const py = sy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,40,20,0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // reef warning label
    ctx.fillStyle = 'rgba(255, 220, 180, 0.9)';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ REEF', sx, sy - r.r * 0.55);
  }

  // islands: sand ring, green heart, palms, name
  for (const isl of world.islands) {
    const sx = isl.x - cam.x;
    const sy = isl.y - cam.y;
    if (sx < -isl.r - 100 || sx > vw + isl.r + 100 || sy < -isl.r - 100 || sy > vh + isl.r + 100) continue;
    // sand
    ctx.fillStyle = '#d9c184';
    ctx.beginPath();
    ctx.ellipse(sx, sy, isl.r, isl.r * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    // green interior
    ctx.fillStyle = '#5d8a4a';
    ctx.beginPath();
    ctx.ellipse(sx, sy, isl.r * 0.72, isl.r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6f9a55';
    ctx.beginPath();
    ctx.ellipse(sx - isl.r * 0.2, sy - isl.r * 0.12, isl.r * 0.42, isl.r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    // palms
    ctx.strokeStyle = '#4a6b2f';
    ctx.fillStyle = '#3f7a3a';
    for (let i = 0; i < isl.palms; i++) {
      const a = (i / isl.palms) * Math.PI * 2 + isl.x * 0.01;
      const px = sx + Math.cos(a) * isl.r * 0.5;
      const py = sy + Math.sin(a) * isl.r * 0.42;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + 3, py - 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px + 3, py - 13, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // name on the chart
    ctx.fillStyle = 'rgba(40, 26, 10, 0.85)';
    ctx.font = 'italic bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(isl.name, sx, sy + isl.r * 0.45);
  }

  // sea serpent doodle in the empty corner — "HERE BE SERPENTS"
  const sx = world.serpent.x - cam.x;
  const sy = world.serpent.y - cam.y;
  if (sx > -200 && sx < vw + 200 && sy > -200 && sy < vh + 200) {
    ctx.strokeStyle = 'rgba(232, 213, 163, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const px = sx - 70 + i * 7;
      const py = sy + Math.sin(i * 0.9 + t * 0.6) * 14;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(232, 213, 163, 0.8)';
    ctx.font = 'italic 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('HERE BE SERPENTS', sx, sy + 42);
  }

  // ports: stone quay + houses + flag + name
  for (const p of world.ports) {
    const px = p.x - cam.x;
    const py = p.y - cam.y;
    if (px < -160 || px > vw + 160 || py < -160 || py > vh + 160) continue;
    // quay ring
    ctx.fillStyle = '#c9b183';
    ctx.beginPath();
    ctx.arc(px, py, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a6f3f';
    ctx.lineWidth = 3;
    ctx.stroke();
    // little houses
    ctx.fillStyle = '#a34d2d';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      ctx.fillRect(px + Math.cos(a) * 30 - 7, py + Math.sin(a) * 30 - 7, 14, 14);
    }
    ctx.fillStyle = '#5d8a4a';
    ctx.beginPath();
    ctx.arc(px, py, 16, 0, Math.PI * 2);
    ctx.fill();
    // flag
    ctx.strokeStyle = '#3a2412';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py - 14);
    ctx.lineTo(px, py - 44);
    ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.moveTo(px, py - 44);
    ctx.lineTo(px + 22, py - 38);
    ctx.lineTo(px, py - 32);
    ctx.closePath();
    ctx.fill();
    // name plate
    ctx.fillStyle = 'rgba(20, 14, 4, 0.72)';
    ctx.fillRect(px - 62, py + 66, 124, 22);
    ctx.fillStyle = '#f3e6c8';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name.toUpperCase(), px, py + 81);
  }

  // chart border: the edge of the known world
  ctx.strokeStyle = 'rgba(232, 213, 163, 0.35)';
  ctx.lineWidth = 6;
  ctx.strokeRect(-cam.x + 20, -cam.y + 20, WORLD_W - 40, WORLD_H - 40);
}

/** Draw a compass rose at screen position (cx, cy), radius r. */
export function drawCompassRose(ctx, cx, cy, r, northAngle, t) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(232, 213, 163, 0.14)';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 213, 163, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // 8-point star
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + northAngle;
    const len = i % 2 === 0 ? r * 0.92 : r * 0.45;
    const w = i % 2 === 0 ? 7 : 5;
    ctx.fillStyle = i === 0 ? '#d94f3d' : 'rgba(243, 230, 200, 0.9)';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.06) * w, Math.sin(a - 0.06) * w);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + 0.06) * w, Math.sin(a + 0.06) * w);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#f3e6c8';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', Math.cos(northAngle) * (r + 13), Math.sin(northAngle) * (r + 13) + 5);
  ctx.restore();
}
