// crew.js — the crew of the Golden Tide.
// Hands aboard are everything: they work the sails (crisper helm), they run the
// guns (faster reload), and they eat wages every port day. Morale rises on
// victories and falls when the hull takes a beating; a surly crew sails slow.

export const HIRE_COST = 8; // gold per hand
export const WAGE_PER_CREW = 1; // gold per crew per port visit
export const MAX_CREW = 40;

/** Hire n hands at a port. Returns { ok, msg }. */
export function hireCrew(player, port, n) {
  const cost = HIRE_COST * n;
  if (player.crew + n > MAX_CREW) return { ok: false, msg: `Berths are full — ${MAX_CREW} hands max.` };
  if (player.gold < cost) return { ok: false, msg: `Need ${cost} gold to hire ${n}.` };
  player.gold -= cost;
  player.crew += n;
  player.morale = Math.min(100, player.morale + n * 2);
  return { ok: true, msg: `${n} salty hands signed on — crew ${player.crew}.` };
}

/** Pay wages when leaving port. Returns the wage bill (0 if broke — morale drops). */
export function payWages(player) {
  const bill = player.crew * WAGE_PER_CREW;
  if (player.gold >= bill) {
    player.gold -= bill;
    player.morale = Math.min(100, player.morale + 3);
    return { paid: true, bill, msg: `Wages paid: ${bill} gold. The crew cheers.` };
  }
  player.morale = Math.max(0, player.morale - 15);
  return { paid: false, bill, msg: `No gold for wages! Morale sinks to ${Math.round(player.morale)}.` };
}

/** Reload multiplier from crew size + morale: 1.0 is baseline. Lower = faster guns. */
export function reloadFactor(player) {
  const crewPart = 1.35 - Math.min(player.crew, 40) / 40 * 0.55; // 1.35 .. 0.8
  const moralePart = 1.25 - (player.morale / 100) * 0.45; // 1.25 .. 0.8
  return Math.max(0.55, crewPart * moralePart);
}

/** Helm crispness from crew: multiplies turn rate in sailing.js. */
export function crewHelmFactor(player) {
  return 0.75 + Math.min(player.crew, 40) / 40 * 0.45;
}

/** Morale label for the crew panel. */
export function moraleLabel(morale) {
  if (morale >= 80) return 'JOLLY';
  if (morale >= 60) return 'STEADY';
  if (morale >= 40) return 'GRUMBLING';
  if (morale >= 20) return 'SURLY';
  return 'MUTINOUS';
}

/** Apply the aftermath of a battle to morale. */
export function battleMorale(player, won) {
  if (won) player.morale = Math.min(100, player.morale + 12);
  else player.morale = Math.max(0, player.morale - 10);
}
