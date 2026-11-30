// hud.js — the interface of GOLDEN TIDE, drawn on the same canvas as the sea.
// Big, high-contrast, readable at thumbnail size: a gold top bar (gold, hull,
// crew, cargo), a wind compass, a mini chart, and the port panel where crew are
// hired and cargo is traded. All panels are parchment on dark sea.

import { GOODS, goodPrice, cargoUnits, cargoWeight, cargoValueAt, tradeHint } from './trading.js';
import { moraleLabel, HIRE_COST, WAGE_PER_CREW } from './crew.js';
import { describeWind, pointOfSailName, pointOfSailFactor, wrapAngle, currentWindStrength, compassName } from './wind.js';
import { sailPlanName } from './sailing.js';
import { drawCompassRose } from './world-chart.js';

const GOLD = '#f2c14e';
const PARCH = '#f3e6c8';
const INK = '#2a1c0e';
const PANEL = 'rgba(243, 230, 200, 0.96)';
const PANEL_EDGE = '#8a6f3f';

/** Parchment panel helper. */
export function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10, 8, 4, 0.45)';
  ctx.fillRect(x + 4, y + 5, w, h);
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  ctx.strokeStyle = 'rgba(138, 111, 63, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 7, y + 7, w - 14, h - 14);
}

/** Top bar: gold, hull, crew, cargo, notoriety + wind readout. */
export function drawTopBar(ctx, state, vw) {
  const p = state.player;
  ctx.fillStyle = 'rgba(8, 20, 28, 0.82)';
  ctx.fillRect(0, 0, vw, 46);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 46, vw, 3);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillStyle = GOLD;
  ctx.fillText(`⚓ GOLDEN TIDE`, 14, 24);

  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillStyle = PARCH;
  ctx.fillText(`🪙 ${p.gold} gold`, 210, 24);
  // hull bar
  ctx.fillStyle = '#402010';
  ctx.fillRect(360, 14, 130, 18);
  ctx.fillStyle = p.hull / p.maxHull > 0.5 ? '#7fc24f' : p.hull / p.maxHull > 0.25 ? '#e8a13a' : '#d94f3d';
  ctx.fillRect(361, 15, 128 * Math.max(0, p.hull / p.maxHull), 16);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HULL ${Math.ceil(p.hull)}/${p.maxHull}`, 425, 24);
  ctx.textAlign = 'left';

  ctx.fillStyle = PARCH;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(`👥 ${p.crew} crew · ${moraleLabel(p.morale)}`, 510, 24);
  ctx.fillText(`📦 ${cargoUnits(p)} cargo (${cargoWeight(p)}/${p.maxHold})`, 700, 24);
  ctx.fillText(`🏴 Notoriety ${p.notoriety}`, 930, 24);

  // wind readout, right side
  const wind = state.wind;
  ctx.textAlign = 'right';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`💨 ${describeWind(wind)}`, vw - 18, 15);
  const angleToWind = wrapAngle(p.heading - wind.dir);
  ctx.fillStyle = PARCH;
  ctx.font = '14px Georgia, serif';
  ctx.fillText(`${pointOfSailName(angleToWind)} · ${sailPlanName(p.sail)} · ${Math.round(p.speed)} kn`, vw - 18, 35);
  ctx.textAlign = 'left';
}

/** Wind compass + speed dial, bottom-right. */
export function drawWindCompass(ctx, state, vw, vh) {
  const cx = vw - 92;
  const cy = vh - 92;
  const r = 62;
  // dial
  ctx.fillStyle = 'rgba(8, 20, 28, 0.78)';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  // wind arrow: points where the wind blows TOWARD
  const a = state.wind.dir;
  const strength = currentWindStrength(state.wind);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.fillStyle = '#7fd4e8';
  ctx.beginPath();
  ctx.moveTo(30 * strength + 8, 0);
  ctx.lineTo(-14, -10);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-14, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // N marker + strength ticks
  ctx.fillStyle = PARCH;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r - 2);
  ctx.fillText('WIND', cx, cy + r + 22);
  // speed knots, below the arrow so they never overlap it
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = GOLD;
  ctx.fillText(`${Math.round(state.player.speed)} kn`, cx, cy + 26);
  ctx.textAlign = 'left';
}

/** Mini chart, bottom-left: world outline, ports, ship, enemies. */
export function drawMiniChart(ctx, state, vw, vh) {
  const w = 190;
  const h = 132;
  const x = 14;
  const y = vh - h - 14;
  ctx.fillStyle = 'rgba(8, 20, 28, 0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  const sx = (wx) => x + (wx / 6000) * w;
  const sy = (wy) => y + (wy / 4200) * h;
  // islands
  ctx.fillStyle = '#5d8a4a';
  for (const isl of state.world.islands) {
    ctx.beginPath();
    ctx.arc(sx(isl.x), sy(isl.y), Math.max(3, isl.r / 6000 * w), 0, Math.PI * 2);
    ctx.fill();
  }
  // ports
  ctx.fillStyle = GOLD;
  for (const port of state.world.ports) {
    ctx.beginPath();
    ctx.arc(sx(port.x), sy(port.y), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // enemies
  ctx.fillStyle = '#ff5a4a';
  for (const e of state.enemies) {
    if (e.sunk) continue;
    ctx.beginPath();
    ctx.arc(sx(e.x), sy(e.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // player
  const p = state.player;
  ctx.fillStyle = '#fff';
  ctx.save();
  ctx.translate(sx(p.x), sy(p.y));
  ctx.rotate(p.heading);
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-6, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PARCH;
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE GOLDEN SEA', x + 6, y + 13);
}

/** Controls hint, bottom-centre. */
export function drawControlsHint(ctx, state, vw, vh) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(243, 230, 200, 0.85)';
  ctx.font = '14px Georgia, serif';
  const near = state.nearPort;
  const line = near
    ? '◀ ▶ steer · W/S sails · E dock at ' + near.name + ' · Q port broadside · Space starboard · M mute'
    : '◀ ▶ steer · W/S sails · Q port broadside · Space starboard broadside · E dock at a port · M mute';
  ctx.fillText(line, vw / 2, vh - 16);
  ctx.textAlign = 'left';
}

/** Toast messages over the sea. */
export function drawMessages(ctx, state, vw) {
  ctx.textAlign = 'center';
  let y = 66;
  for (const m of state.messages.slice(-3)) {
    const a = Math.min(1, m.life);
    ctx.fillStyle = `rgba(10, 8, 4, ${0.7 * a})`;
    const w = ctx.measureText(m.text).width + 28;
    ctx.fillRect(vw / 2 - w / 2, y - 15, w, 26);
    ctx.fillStyle = `rgba(243, 230, 200, ${a})`;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(m.text, vw / 2, y + 3);
    y += 32;
  }
  ctx.textAlign = 'left';
}

/** Reload indicator near the ship. */
export function drawReload(ctx, state) {
  const p = state.player;
  if ((p.reload ?? 0) <= 0) return;
  const total = 2.6;
  const f = 1 - p.reload / total;
  ctx.save();
  ctx.translate(p.x - state.cam.x, p.y - state.cam.y - 52);
  ctx.fillStyle = 'rgba(10, 8, 4, 0.7)';
  ctx.fillRect(-34, -8, 68, 10);
  ctx.fillStyle = GOLD;
  ctx.fillRect(-33, -7, 66 * Math.max(0, Math.min(1, f)), 8);
  ctx.fillStyle = PARCH;
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('RELOADING', 0, -12);
  ctx.restore();
  ctx.textAlign = 'left';
}

// ---------------------------------------------------------------------------
// Port panel — crew + cargo, the screenshot that proves the economy.
// ---------------------------------------------------------------------------

/**
 * Draw the port panel. state.portPanel = { port, tab } — tab 'cargo' | 'crew'.
 * Buttons are drawn; clicks are handled by hit-testing in main.js (same rects).
 * Returns the list of clickable rects {x,y,w,h,action,arg} for input handling.
 */
export function drawPortPanel(ctx, state, vw, vh) {
  const p = state.player;
  const port = state.portPanel.port;
  const w = 880;
  const h = 640;
  const x = (vw - w) / 2;
  const y = (vh - h) / 2;
  const rects = [];
  panel(ctx, x, y, w, h);

  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(`⚓ ${port.name.toUpperCase()}`, x + 28, y + 48);
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillStyle = '#5a4630';
  ctx.fillText(port.desc, x + 28, y + 74);
  const hint = tradeHint(port);
  ctx.fillStyle = '#7a1f1f';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`Pays best for ${hint.buysDear} · ${hint.sellsCheap} cheapest here`, x + 28, y + 98);

  ctx.textAlign = 'right';
  ctx.fillStyle = GOLD;
  ctx.fillRect(x + w - 250, y + 22, 222, 40);
  ctx.fillStyle = INK;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(`🪙 ${p.gold} gold`, x + w - 40, y + 48);
  ctx.textAlign = 'left';

  // --- cargo table ---
  let cy = y + 116;
  ctx.fillStyle = INK;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('CARGO — buy low, sell high across the Golden Sea', x + 28, cy);
  cy += 12;
  ctx.fillStyle = '#5a4630';
  ctx.font = '15px Georgia, serif';
  ctx.fillText(`Hold ${cargoWeight(p)} / ${p.maxHold} weight · cargo worth ${cargoValueAt(p, port)} gold here`, x + 28, cy + 12);
  cy += 30;
  // header
  ctx.fillStyle = '#e0cfa0';
  ctx.fillRect(x + 28, cy, w - 56, 30);
  ctx.fillStyle = INK;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('GOOD', x + 40, cy + 20);
  ctx.fillText('PRICE', x + 250, cy + 20);
  ctx.fillText('ABOARD', x + 360, cy + 20);
  ctx.fillText('BUY', x + 480, cy + 20);
  ctx.fillText('SELL', x + 640, cy + 20);
  cy += 30;
  for (const g of GOODS) {
    const price = goodPrice(port, g.id);
    const aboard = p.cargo[g.id] || 0;
    if ((cy - y) % 2 === 0) { /* keep rows airy */ }
    ctx.fillStyle = INK;
    ctx.font = '17px Georgia, serif';
    ctx.fillText(`${g.icon} ${g.id}`, x + 40, cy + 20);
    ctx.fillStyle = price > g.base * 1.15 ? '#7a1f1f' : price < g.base * 0.9 ? '#2f7a3a' : INK;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(`${price} g`, x + 250, cy + 20);
    ctx.fillStyle = INK;
    ctx.font = '17px Georgia, serif';
    ctx.fillText(`${aboard}`, x + 360, cy + 20);
    // buy / sell buttons
    for (const [label, bx, action] of [['+1', 480, 'buy1'], ['+5', 530, 'buy5'], ['−1', 640, 'sell1'], ['−5', 690, 'sell5']]) {
      const bw = 42;
      const bh = 24;
      const by = cy - 2;
      const afford = action.startsWith('buy') ? p.gold >= price * (action === 'buy1' ? 1 : 5) : aboard >= (action === 'sell1' ? 1 : 5);
      ctx.fillStyle = afford ? GOLD : '#c9b183';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      ctx.fillStyle = INK;
      ctx.font = 'bold 14px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, bx + bw / 2, by + 17);
      ctx.textAlign = 'left';
      rects.push({ x: bx, y: by, w: bw, h: bh, action, arg: g.id });
    }
    cy += 30;
  }

  // --- crew row ---
  cy += 6;
  ctx.fillStyle = INK;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(`CREW — ${p.crew} hands · morale ${Math.round(p.morale)} (${moraleLabel(p.morale)})`, x + 28, cy + 16);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#5a4630';
  ctx.fillText(`More hands = faster reloads & crisper helm · hire ${HIRE_COST}g each · wages ${WAGE_PER_CREW}g per hand when you sail`, x + 28, cy + 36);
  const hbY = cy + 48;
  for (const [label, n] of [['HIRE +1', 1], ['HIRE +5', 5]]) {
    const bw = 110;
    ctx.fillStyle = p.gold >= HIRE_COST * n ? '#7fc24f' : '#c9b183';
    ctx.fillRect(x + 28 + (n === 5 ? 124 : 0), hbY, bw, 32);
    ctx.strokeStyle = INK;
    ctx.strokeRect(x + 28 + (n === 5 ? 124 : 0) + 0.5, hbY + 0.5, bw - 1, 31);
    ctx.fillStyle = INK;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + 28 + (n === 5 ? 124 : 0) + bw / 2, hbY + 21);
    ctx.textAlign = 'left';
    rects.push({ x: x + 28 + (n === 5 ? 124 : 0), y: hbY, w: bw, h: 32, action: 'hire', arg: n });
  }

  // --- upgrades row ---
  const upY = hbY + 44;
  ctx.fillStyle = INK;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('SHIPWRIGHT', x + 28, upY + 14);
  const ups = [
    { label: `+2 CANNONS (${p.cannons}) — 80g`, cost: 80, action: 'up-cannons', ok: p.cannons < 8 && p.gold >= 80 },
    { label: `REPAIR HULL +25 — 10g`, cost: 10, action: 'up-repair', ok: p.hull < p.maxHull && p.gold >= 10 },
    { label: `HOLD +20 — 60g`, cost: 60, action: 'up-hold', ok: p.gold >= 60 },
  ];
  let ux = x + 28;
  for (const u of ups) {
    const bw = ctx.measureText(u.label).width + 24;
    ctx.fillStyle = u.ok ? GOLD : '#c9b183';
    ctx.fillRect(ux, upY + 26, bw, 32);
    ctx.strokeStyle = INK;
    ctx.strokeRect(ux + 0.5, upY + 26.5, bw - 1, 31);
    ctx.fillStyle = INK;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(u.label, ux + bw / 2, upY + 47);
    ctx.textAlign = 'left';
    rects.push({ x: ux, y: upY + 26, w: bw, h: 32, action: u.action, arg: null });
    ux += bw + 12;
  }

  // --- set sail ---
  const sbY = y + h - 50;
  ctx.fillStyle = '#2f7a3a';
  ctx.fillRect(x + w / 2 - 110, sbY, 220, 38);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + w / 2 - 110, sbY, 220, 38);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('⛵ SET SAIL  (E)', x + w / 2, sbY + 25);
  ctx.textAlign = 'left';
  rects.push({ x: x + w / 2 - 110, y: sbY, w: 220, h: 38, action: 'sail', arg: null });

  state.portRects = rects;
  return rects;
}

/** Title screen over the sea. */
export function drawTitle(ctx, state, vw, vh) {
  ctx.fillStyle = 'rgba(6, 18, 26, 0.55)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('GOLDEN TIDE', vw / 2, vh / 2 - 90);
  ctx.fillStyle = PARCH;
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillText('A pirate game of wind, trade & thunder', vw / 2, vh / 2 - 48);
  ctx.font = '19px Georgia, serif';
  ctx.fillText('Sail the charted sea · buy low, sell high · hire a crew · sink the King’s hunters', vw / 2, vh / 2 - 8);
  ctx.fillStyle = '#7fd4e8';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('◀ ▶ steer    W / S trim sails    Q / SPACE broadside    E dock at a port', vw / 2, vh / 2 + 44);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 24px Georgia, serif';
  const blink = 0.6 + Math.sin(state.time * 3) * 0.4;
  ctx.globalAlpha = blink;
  ctx.fillText('— PRESS ENTER TO SET SAIL —', vw / 2, vh / 2 + 96);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** Game-over / victory card. */
export function drawEndCard(ctx, state, vw, vh) {
  ctx.fillStyle = 'rgba(6, 18, 26, 0.72)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  const won = state.mode === 'won';
  ctx.fillStyle = won ? GOLD : '#d94f3d';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText(won ? 'LEGEND OF THE SEA!' : 'THE TIDE TAKES YOU', vw / 2, vh / 2 - 40);
  ctx.fillStyle = PARCH;
  ctx.font = '22px Georgia, serif';
  const p = state.player;
  ctx.fillText(
    won
      ? `Notoriety ${p.notoriety} — the Golden Sea is yours, Captain.`
      : `Your hull gave out with ${p.gold} gold and ${cargoUnits(p)} cargo aboard.`,
    vw / 2, vh / 2 + 8,
  );
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(`Ships sunk: ${state.shipsSunk} · Gold earned: ${state.goldEarned} · Press R to sail again`, vw / 2, vh / 2 + 52);
  ctx.textAlign = 'left';
}
