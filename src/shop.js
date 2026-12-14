/**
 * Classic between-level shop logic: dynamic stock generation, pricing,
 * purchase validation, and next-level buff state.
 */

import { PHYSICS, SHOP_ITEMS } from './constants.js';

export function createEmptyBuffs() {
  return {
    strength: false,
    clover: false,
    rock_book: false,
    diamond_polish: false,
  };
}

function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function roundToFive(n) {
  return Math.max(15, Math.round(n / 5) * 5);
}

/**
 * Generates classic Gold Miner shop inventory before entering `nextLevel`.
 * Mirrors original Flash wide price variance (bargain dynamite rolls vs pricey rounds)
 * and stocks contextual upgrades matching the upcoming mine.
 */
export function generateShopOffer(nextLevel, nextLevelItems = [], rng = Math.random) {
  const hasDiamonds = nextLevelItems.some(
    (it) => it.type === 'diamond' || it.type === 'mole_diamond'
  );
  const hasBags = nextLevelItems.some((it) => it.type === 'bag');
  const hasRocks = nextLevelItems.some(
    (it) => it.type === 'rock_small' || it.type === 'rock_large'
  );

  // Subtle level multiplier while preserving wide classic random price swings
  const scale = Math.min(1.22, 0.85 + nextLevel * 0.032);

  const candidates = [];

  // Always offer Dynamite on the first shop visit (Level 1 -> 2), then 90% chance
  if (nextLevel === 2 || rng() < 0.9) {
    candidates.push('dynamite');
  }

  if (rng() < 0.85) {
    candidates.push('strength');
  }

  if (hasBags && rng() < 0.8) {
    candidates.push('clover');
  }
  if (hasRocks && rng() < 0.75) {
    candidates.push('rock_book');
  }
  if (hasDiamonds && rng() < 0.85) {
    candidates.push('diamond_polish');
  }

  const fallbackOrder = ['dynamite', 'strength', 'clover', 'rock_book', 'diamond_polish'];
  for (const id of fallbackOrder) {
    if (candidates.length >= 3) break;
    if (!candidates.includes(id)) {
      if (id === 'diamond_polish' && !hasDiamonds) continue;
      candidates.push(id);
    }
  }

  return candidates.map((id) => {
    const spec = SHOP_ITEMS[id];
    let rawPrice;
    // Authentic classic bargain chance on dynamite ($15-$60), like the original shop
    if (id === 'dynamite' && rng() < 0.35) {
      rawPrice = randInt(rng, 15, 60);
    } else {
      rawPrice = randInt(rng, spec.minPrice, spec.maxPrice) * scale;
    }
    return {
      ...spec,
      price: roundToFive(rawPrice),
      sold: false,
    };
  });
}

/**
 * Attempts to purchase an item from the current shop offer.
 * Mutates `state` cleanly and returns `{ ok, reason?, item? }`.
 */
export function buyShopItem(state, offerIndex) {
  const offer = state.shopOffer?.[offerIndex];
  if (!offer) {
    return { ok: false, reason: '无效商品' };
  }
  if (offer.sold) {
    return { ok: false, reason: '已购买' };
  }
  if (offer.id === 'dynamite' && state.dynamite >= PHYSICS.MAX_DYNAMITE) {
    return { ok: false, reason: `最多携带 ${PHYSICS.MAX_DYNAMITE} 根炸药` };
  }
  if (state.score < offer.price) {
    return { ok: false, reason: '金币不足' };
  }

  state.score -= offer.price;
  offer.sold = true;

  if (offer.id === 'dynamite') {
    state.dynamite += 1;
  } else {
    state.buffs[offer.id] = true;
  }

  return { ok: true, item: offer };
}
