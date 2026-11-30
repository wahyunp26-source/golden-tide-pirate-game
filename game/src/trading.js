// trading.js — cargo and the port economy of GOLDEN TIDE.
// Six goods, each port buying one dear and selling one cheap, so a trader who
// sails the loop (buy low, sell high) earns the gold that buys cannons and crew.
// Cargo weight slows the ship; a full hold is a slow hold.

export const GOODS = [
  { id: 'Rum', base: 12, weight: 1, icon: '🍾' },
  { id: 'Sugar', base: 9, weight: 1, icon: '🍬' },
  { id: 'Silk', base: 26, weight: 1, icon: '🧵' },
  { id: 'Gunpowder', base: 18, weight: 2, icon: '💥' },
  { id: 'Spices', base: 22, weight: 1, icon: '🌶️' },
  { id: 'Timber', base: 7, weight: 2, icon: '🪵' },
];

/** Price of one unit of a good at a port (whole gold). */
export function goodPrice(port, goodId) {
  const good = GOODS.find((g) => g.id === goodId);
  const bias = (port.priceBias && port.priceBias[goodId]) ?? 1;
  return Math.max(2, Math.round(good.base * bias));
}

/** Total units of cargo aboard. */
export function cargoUnits(player) {
  return Object.values(player.cargo).reduce((a, b) => a + b, 0);
}

/** Total cargo weight (gunpowder and timber are heavy). */
export function cargoWeight(player) {
  let w = 0;
  for (const [id, qty] of Object.entries(player.cargo)) {
    const good = GOODS.find((g) => g.id === id);
    w += (good ? good.weight : 1) * qty;
  }
  return w;
}

/** Load factor 0..1: how full the hold is. Feeds sailing speed. */
export function loadFactor(player) {
  return Math.min(1, cargoWeight(player) / Math.max(1, player.maxHold * 1.6));
}

/** Free hold space in weight units. */
export function holdFree(player) {
  return Math.max(0, player.maxHold - cargoWeight(player));
}

/** Buy qty of a good at a port. Returns { ok, msg }. */
export function buyCargo(player, port, goodId, qty) {
  const good = GOODS.find((g) => g.id === goodId);
  if (!good) return { ok: false, msg: 'No such good.' };
  const price = goodPrice(port, goodId);
  const cost = price * qty;
  if (player.gold < cost) return { ok: false, msg: `Need ${cost} gold — you hold ${player.gold}.` };
  if (cargoWeight(player) + good.weight * qty > player.maxHold) {
    return { ok: false, msg: 'Hold is full — sell or upgrade first.' };
  }
  player.gold -= cost;
  player.cargo[goodId] = (player.cargo[goodId] || 0) + qty;
  return { ok: true, msg: `Bought ${qty} ${goodId} for ${cost} gold.` };
}

/** Sell qty of a good at a port. Returns { ok, msg }. */
export function sellCargo(player, port, goodId, qty) {
  const have = player.cargo[goodId] || 0;
  if (have < qty) return { ok: false, msg: `You hold only ${have} ${goodId}.` };
  const price = goodPrice(port, goodId);
  const gain = price * qty;
  player.gold += gain;
  player.cargo[goodId] = have - qty;
  if (player.cargo[goodId] === 0) delete player.cargo[goodId];
  return { ok: true, msg: `Sold ${qty} ${goodId} for ${gain} gold.` };
}

/** Value of everything in the hold at a port's prices. */
export function cargoValueAt(player, port) {
  let v = 0;
  for (const [id, qty] of Object.entries(player.cargo)) v += goodPrice(port, id) * qty;
  return v;
}

/** Best trade hint for a port: what it pays most for, what it sells cheapest. */
export function tradeHint(port) {
  const bestBuy = Object.entries(port.priceBias).sort((a, b) => b[1] - a[1])[0];
  const bestSell = Object.entries(port.priceBias).sort((a, b) => a[1] - b[1])[0];
  return { buysDear: bestBuy[0], sellsCheap: bestSell[0] };
}
