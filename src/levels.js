/**
 * 10 handcrafted dense classic portrait levels (24-30 items each) +
 * lush seeded endless generator (Level 11+, 24-30 items each).
 * Every coordinate lives within the portrait logical world (450 x 760),
 * safely inside the winch's +/-74 degree sweep arc, non-overlapping,
 * and with clean horizontal mole corridors.
 */

import { ITEM_SPECS, WORLD, getGoalForLevel, getLevelGoalDelta } from './constants.js';

function createMulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BAG_WEIGHT_PROFILES = [
  { pullSpeed: 380, weightTier: 'light' },
  { pullSpeed: 195, weightTier: 'medium' },
  { pullSpeed: 78, weightTier: 'very_heavy' },
];

function makeEntity(id, raw, seedIndex, rng) {
  const spec = ITEM_SPECS[raw.type];
  if (!spec) {
    throw new Error(`Unknown item type: ${raw.type}`);
  }
  const isMover = spec.moveSpeed > 0;
  let pullSpeed = spec.pullSpeed;
  let weightTier = spec.weightTier;

  // Classic mystery bags have randomized hidden weight (light / medium / heavy)
  if (raw.type === 'bag') {
    const pick = Math.floor((rng ? rng() : (seedIndex % 3) / 3) * BAG_WEIGHT_PROFILES.length);
    const profile = BAG_WEIGHT_PROFILES[Math.min(BAG_WEIGHT_PROFILES.length - 1, pick)];
    pullSpeed = profile.pullSpeed;
    weightTier = profile.weightTier;
  }

  return {
    id,
    type: raw.type,
    label: spec.label,
    category: spec.category,
    x: raw.x,
    y: raw.y,
    radius: spec.radius,
    hitRadius: spec.hitRadius,
    value: spec.value,
    pullSpeed,
    weightTier,
    moveSpeed: isMover ? (raw.speed ?? spec.moveSpeed) : 0,
    minX: isMover ? (raw.minX ?? 42) : raw.x,
    maxX: isMover ? (raw.maxX ?? WORLD.WIDTH - 42) : raw.x,
    dir: isMover ? (raw.dir ?? (seedIndex % 2 === 0 ? 1 : -1)) : 1,
    animPhase: (seedIndex * 1.37) % (Math.PI * 2),
    seed: (seedIndex * 2654435761) >>> 0,
    grabbed: false,
    removed: false,
  };
}

const HANDCRAFTED_LEVELS = [
  // Level 1: Lush classic gold valley (24 items)
  {
    name: '初入淘金谷',
    theme: 'canyon',
    items: [
      { type: 'gold_tiny', x: 64, y: 198 },
      { type: 'gold_small', x: 146, y: 214 },
      { type: 'gold_tiny', x: 225, y: 196 },
      { type: 'gold_small', x: 306, y: 214 },
      { type: 'gold_tiny', x: 388, y: 202 },

      { type: 'rock_small', x: 86, y: 274 },
      { type: 'gold_tiny', x: 192, y: 272 },
      { type: 'rock_small', x: 266, y: 284 },
      { type: 'gold_medium', x: 368, y: 286 },

      { type: 'bag', x: 56, y: 356 },
      { type: 'gold_medium', x: 148, y: 358 },
      { type: 'gold_small', x: 236, y: 356 },
      { type: 'rock_small', x: 314, y: 368 },
      { type: 'gold_tiny', x: 396, y: 362 },

      { type: 'gold_small', x: 102, y: 444 },
      { type: 'rock_large', x: 204, y: 448 },
      { type: 'gold_medium', x: 304, y: 454 },
      { type: 'bag', x: 392, y: 444 },

      { type: 'gold_large', x: 86, y: 556 },
      { type: 'gold_tiny', x: 176, y: 534 },
      { type: 'gold_small', x: 256, y: 548 },
      { type: 'rock_large', x: 352, y: 554 },

      { type: 'gold_medium', x: 178, y: 656 },
      { type: 'gold_large', x: 316, y: 668 },
      { type: 'gold_tiny', x: 66, y: 676 },
    ],
  },

  // Level 2: Gleaming Shallow Vein (25 items, introduces diamonds)
  {
    name: '闪耀浅矿脉',
    theme: 'canyon',
    items: [
      { type: 'gold_tiny', x: 58, y: 198 },
      { type: 'rock_small', x: 132, y: 210 },
      { type: 'gold_small', x: 222, y: 198 },
      { type: 'rock_small', x: 314, y: 210 },
      { type: 'gold_tiny', x: 392, y: 198 },

      { type: 'gold_medium', x: 78, y: 286 },
      { type: 'gold_tiny', x: 178, y: 274 },
      { type: 'bag', x: 268, y: 278 },
      { type: 'gold_small', x: 366, y: 284 },

      { type: 'rock_small', x: 134, y: 364 },
      { type: 'gold_medium', x: 224, y: 368 },
      { type: 'diamond', x: 318, y: 356 },
      { type: 'rock_small', x: 392, y: 368 },
      { type: 'gold_tiny', x: 54, y: 382 },

      { type: 'diamond', x: 68, y: 462 },
      { type: 'rock_large', x: 162, y: 458 },
      { type: 'gold_small', x: 266, y: 452 },
      { type: 'gold_medium', x: 358, y: 462 },

      { type: 'gold_large', x: 102, y: 572 },
      { type: 'gold_tiny', x: 204, y: 546 },
      { type: 'rock_small', x: 284, y: 548 },
      { type: 'bag', x: 386, y: 554 },

      { type: 'gold_small', x: 214, y: 638 },
      { type: 'gold_large', x: 328, y: 664 },
      { type: 'gold_medium', x: 96, y: 684 },
    ],
  },

  // Level 3: Mole Burrow (24 items, clean horizontal mole corridors)
  {
    name: '淘气地鼠洞',
    theme: 'timber',
    items: [
      { type: 'gold_small', x: 66, y: 200 },
      { type: 'gold_tiny', x: 150, y: 194 },
      { type: 'gold_small', x: 234, y: 202 },
      { type: 'gold_tiny', x: 318, y: 194 },
      { type: 'gold_small', x: 392, y: 204 },

      { type: 'rock_small', x: 112, y: 256 },
      { type: 'gold_tiny', x: 225, y: 254 },
      { type: 'rock_small', x: 340, y: 256 },

      // Mole Corridor 1 (y = 316, clear band y = 285..347)
      { type: 'mole', x: 115, y: 316, minX: 46, maxX: 404, dir: 1 },

      { type: 'gold_medium', x: 74, y: 386 },
      { type: 'rock_small', x: 160, y: 384 },
      { type: 'gold_medium', x: 244, y: 388 },
      { type: 'diamond', x: 324, y: 382 },
      { type: 'rock_small', x: 392, y: 388 },

      // Mole Corridor 2 (y = 456, clear band y = 425..487)
      { type: 'mole_diamond', x: 335, y: 456, minX: 46, maxX: 404, dir: -1 },

      { type: 'bag', x: 68, y: 530 },
      { type: 'gold_small', x: 150, y: 532 },
      { type: 'gold_large', x: 246, y: 550 },
      { type: 'rock_large', x: 356, y: 548 },

      { type: 'gold_large', x: 94, y: 648 },
      { type: 'gold_tiny', x: 184, y: 632 },
      { type: 'gold_medium', x: 266, y: 668 },
      { type: 'diamond', x: 374, y: 644 },
      { type: 'gold_tiny', x: 384, y: 704 },
    ],
  },

  // Level 4: Powder Keg Mine (26 items, introduces TNT & bones/skulls)
  {
    name: '火药老矿坑',
    theme: 'timber',
    items: [
      { type: 'bone', x: 64, y: 198 },
      { type: 'gold_tiny', x: 142, y: 200 },
      { type: 'gold_small', x: 225, y: 198 },
      { type: 'gold_tiny', x: 308, y: 200 },
      { type: 'skull', x: 388, y: 202 },

      { type: 'gold_small', x: 78, y: 268 },
      { type: 'rock_small', x: 160, y: 274 },
      { type: 'gold_medium', x: 248, y: 278 },
      { type: 'rock_small', x: 338, y: 276 },

      { type: 'gold_medium', x: 68, y: 356 },
      { type: 'tnt', x: 152, y: 358 },
      { type: 'diamond', x: 230, y: 358 },
      { type: 'tnt', x: 308, y: 358 },
      { type: 'gold_medium', x: 388, y: 358 },

      { type: 'rock_large', x: 108, y: 454 },
      { type: 'gold_small', x: 204, y: 444 },
      { type: 'bag', x: 282, y: 446 },
      { type: 'rock_large', x: 368, y: 458 },

      { type: 'gold_tiny', x: 52, y: 540 },
      { type: 'gold_medium', x: 140, y: 554 },
      { type: 'diamond', x: 234, y: 544 },
      { type: 'bone', x: 310, y: 548 },
      { type: 'gold_small', x: 388, y: 552 },

      { type: 'gold_large', x: 96, y: 664 },
      { type: 'diamond', x: 225, y: 656 },
      { type: 'gold_large', x: 354, y: 664 },
    ],
  },

  // Level 5: Crystal Diamond Cavern (27 items)
  {
    name: '水晶钻石窟',
    theme: 'crystal',
    items: [
      { type: 'gold_tiny', x: 56, y: 196 },
      { type: 'rock_small', x: 126, y: 206 },
      { type: 'diamond', x: 202, y: 198 },
      { type: 'gold_small', x: 276, y: 204 },
      { type: 'rock_small', x: 352, y: 206 },
      { type: 'gold_tiny', x: 410, y: 202 },

      { type: 'diamond', x: 64, y: 278 },
      { type: 'gold_medium', x: 152, y: 288 },
      { type: 'gold_tiny', x: 238, y: 276 },
      { type: 'diamond', x: 306, y: 282 },
      { type: 'gold_small', x: 384, y: 286 },

      // Mole Corridor (y = 362, clear band y = 330..394)
      { type: 'mole_diamond', x: 112, y: 362, minX: 46, maxX: 404, dir: 1 },

      { type: 'rock_large', x: 84, y: 444 },
      { type: 'diamond', x: 168, y: 438 },
      { type: 'tnt', x: 238, y: 444 },
      { type: 'diamond', x: 308, y: 438 },
      { type: 'rock_large', x: 382, y: 448 },

      { type: 'gold_small', x: 62, y: 540 },
      { type: 'gold_large', x: 164, y: 556 },
      { type: 'bag', x: 264, y: 542 },
      { type: 'gold_medium', x: 354, y: 552 },

      { type: 'diamond', x: 70, y: 636 },
      { type: 'gold_tiny', x: 140, y: 650 },
      { type: 'gold_medium', x: 222, y: 668 },
      { type: 'diamond', x: 306, y: 634 },
      { type: 'gold_large', x: 368, y: 678 },
      { type: 'bag', x: 108, y: 704 },
    ],
  },

  // Level 6: Mystery Bag Fiesta (26 items)
  {
    name: '幸运福袋谷',
    theme: 'canyon',
    items: [
      { type: 'bag', x: 70, y: 204 },
      { type: 'gold_tiny', x: 150, y: 196 },
      { type: 'gold_small', x: 225, y: 204 },
      { type: 'gold_tiny', x: 300, y: 196 },
      { type: 'bag', x: 380, y: 204 },

      { type: 'rock_small', x: 112, y: 266 },
      { type: 'gold_small', x: 225, y: 266 },
      { type: 'rock_small', x: 338, y: 266 },

      // Mole Corridor 1 (y = 328, clear band 298..358)
      { type: 'mole', x: 340, y: 328, minX: 46, maxX: 404, dir: -1 },

      { type: 'gold_medium', x: 72, y: 398 },
      { type: 'bag', x: 154, y: 398 },
      { type: 'diamond', x: 228, y: 392 },
      { type: 'bag', x: 302, y: 398 },
      { type: 'gold_medium', x: 384, y: 398 },

      { type: 'rock_small', x: 64, y: 476 },
      { type: 'gold_small', x: 146, y: 476 },
      { type: 'gold_medium', x: 230, y: 478 },
      { type: 'gold_small', x: 316, y: 476 },
      { type: 'rock_small', x: 392, y: 476 },

      // Mole Corridor 2 (y = 548, clear band 518..578)
      { type: 'mole_diamond', x: 96, y: 548, minX: 46, maxX: 404, dir: 1 },

      { type: 'gold_large', x: 92, y: 644 },
      { type: 'bag', x: 184, y: 626 },
      { type: 'diamond', x: 256, y: 628 },
      { type: 'gold_large', x: 356, y: 644 },
      { type: 'gold_medium', x: 222, y: 696 },
      { type: 'diamond', x: 388, y: 712 },
    ],
  },

  // Level 7: Chain Reaction Mine (28 items)
  {
    name: '连锁爆破坑',
    theme: 'volcanic',
    items: [
      { type: 'skull', x: 64, y: 198 },
      { type: 'gold_small', x: 142, y: 202 },
      { type: 'diamond', x: 225, y: 198 },
      { type: 'gold_small', x: 308, y: 202 },
      { type: 'bone', x: 386, y: 198 },

      { type: 'gold_tiny', x: 54, y: 266 },
      { type: 'rock_small', x: 120, y: 274 },
      { type: 'gold_medium', x: 202, y: 276 },
      { type: 'gold_medium', x: 292, y: 276 },
      { type: 'rock_small', x: 376, y: 274 },

      { type: 'diamond', x: 58, y: 356 },
      { type: 'tnt', x: 134, y: 358 },
      { type: 'rock_small', x: 225, y: 358 },
      { type: 'tnt', x: 316, y: 358 },
      { type: 'diamond', x: 394, y: 356 },

      { type: 'gold_small', x: 68, y: 444 },
      { type: 'gold_large', x: 162, y: 454 },
      { type: 'gold_large', x: 288, y: 454 },
      { type: 'gold_small', x: 384, y: 444 },

      { type: 'rock_large', x: 94, y: 554 },
      { type: 'diamond', x: 174, y: 548 },
      { type: 'tnt', x: 234, y: 554 },
      { type: 'diamond', x: 294, y: 548 },
      { type: 'rock_large', x: 372, y: 556 },

      { type: 'bag', x: 66, y: 656 },
      { type: 'gold_large', x: 168, y: 672 },
      { type: 'gold_large', x: 286, y: 672 },
      { type: 'diamond', x: 392, y: 658 },
    ],
  },

  // Level 8: Mole Express (26 items, 3 fast clean corridors)
  {
    name: '地鼠快车道',
    theme: 'timber',
    items: [
      { type: 'gold_small', x: 64, y: 198 },
      { type: 'gold_tiny', x: 142, y: 194 },
      { type: 'diamond', x: 225, y: 196 },
      { type: 'gold_tiny', x: 308, y: 194 },
      { type: 'gold_small', x: 388, y: 198 },

      { type: 'rock_small', x: 108, y: 248 },
      { type: 'gold_tiny', x: 225, y: 246 },
      { type: 'rock_small', x: 342, y: 248 },

      // Mole Corridor 1 (y = 304)
      { type: 'mole_diamond', x: 92, y: 304, minX: 46, maxX: 404, dir: 1, speed: 94 },

      { type: 'gold_medium', x: 74, y: 374 },
      { type: 'gold_small', x: 164, y: 372 },
      { type: 'bag', x: 244, y: 374 },
      { type: 'diamond', x: 318, y: 370 },
      { type: 'gold_medium', x: 388, y: 378 },

      // Mole Corridor 2 (y = 446)
      { type: 'mole', x: 356, y: 446, minX: 46, maxX: 404, dir: -1, speed: 86 },

      { type: 'rock_small', x: 74, y: 510 },
      { type: 'diamond', x: 152, y: 506 },
      { type: 'gold_medium', x: 230, y: 514 },
      { type: 'diamond', x: 310, y: 506 },
      { type: 'rock_small', x: 386, y: 510 },

      // Mole Corridor 3 (y = 584)
      { type: 'mole_diamond', x: 108, y: 584, minX: 46, maxX: 404, dir: 1, speed: 102 },

      { type: 'gold_large', x: 84, y: 672 },
      { type: 'gold_small', x: 174, y: 660 },
      { type: 'diamond', x: 244, y: 662 },
      { type: 'bag', x: 306, y: 664 },
      { type: 'gold_large', x: 384, y: 678 },
    ],
  },

  // Level 9: Boulder Fortress (28 items)
  {
    name: '巨石藏宝阵',
    theme: 'crystal',
    items: [
      { type: 'rock_small', x: 64, y: 202 },
      { type: 'gold_small', x: 142, y: 200 },
      { type: 'rock_small', x: 225, y: 202 },
      { type: 'gold_small', x: 308, y: 200 },
      { type: 'rock_small', x: 386, y: 202 },

      { type: 'diamond', x: 104, y: 266 },
      { type: 'gold_medium', x: 186, y: 274 },
      { type: 'gold_medium', x: 276, y: 274 },
      { type: 'diamond', x: 358, y: 266 },

      { type: 'rock_large', x: 76, y: 354 },
      { type: 'gold_tiny', x: 152, y: 346 },
      { type: 'bag', x: 225, y: 354 },
      { type: 'gold_tiny', x: 298, y: 346 },
      { type: 'rock_large', x: 374, y: 354 },

      { type: 'gold_small', x: 66, y: 444 },
      { type: 'tnt', x: 144, y: 446 },
      { type: 'diamond', x: 225, y: 438 },
      { type: 'tnt', x: 306, y: 446 },
      { type: 'gold_small', x: 384, y: 444 },

      { type: 'gold_large', x: 84, y: 544 },
      { type: 'diamond', x: 174, y: 534 },
      { type: 'rock_large', x: 242, y: 542 },
      { type: 'diamond', x: 312, y: 534 },
      { type: 'gold_large', x: 384, y: 548 },

      // Deep Mole Corridor (y = 618)
      { type: 'mole_diamond', x: 240, y: 618, minX: 52, maxX: 398, dir: 1 },

      { type: 'gold_large', x: 112, y: 688 },
      { type: 'diamond', x: 225, y: 688 },
      { type: 'gold_large', x: 338, y: 688 },
    ],
  },

  // Level 10: Golden Empire Finale (30 items!)
  {
    name: '黄金帝国深渊',
    theme: 'volcanic',
    items: [
      { type: 'diamond', x: 58, y: 196 },
      { type: 'gold_small', x: 132, y: 202 },
      { type: 'gold_medium', x: 225, y: 206 },
      { type: 'gold_small', x: 318, y: 202 },
      { type: 'diamond', x: 392, y: 196 },

      { type: 'gold_tiny', x: 94, y: 256 },
      { type: 'rock_small', x: 170, y: 262 },
      { type: 'rock_small', x: 280, y: 262 },
      { type: 'gold_tiny', x: 356, y: 256 },

      // Mole Corridor 1 (y = 318)
      { type: 'mole_diamond', x: 110, y: 318, minX: 46, maxX: 404, dir: 1, speed: 96 },

      { type: 'bag', x: 64, y: 388 },
      { type: 'rock_small', x: 142, y: 386 },
      { type: 'tnt', x: 225, y: 388 },
      { type: 'rock_small', x: 308, y: 386 },
      { type: 'bag', x: 386, y: 388 },

      { type: 'diamond', x: 58, y: 468 },
      { type: 'gold_large', x: 146, y: 472 },
      { type: 'gold_small', x: 228, y: 464 },
      { type: 'gold_large', x: 310, y: 472 },
      { type: 'diamond', x: 394, y: 468 },

      // Mole Corridor 2 (y = 548)
      { type: 'mole_diamond', x: 345, y: 548, minX: 46, maxX: 404, dir: -1, speed: 102 },

      { type: 'gold_small', x: 56, y: 618 },
      { type: 'diamond', x: 122, y: 614 },
      { type: 'gold_medium', x: 196, y: 622 },
      { type: 'diamond', x: 270, y: 614 },
      { type: 'gold_medium', x: 346, y: 622 },
      { type: 'diamond', x: 408, y: 614 },

      { type: 'gold_large', x: 112, y: 694 },
      { type: 'bag', x: 225, y: 692 },
      { type: 'gold_large', x: 338, y: 694 },
    ],
  },
];

const ENDLESS_THEMES = [
  { name: '无尽钻石矿脉', theme: 'crystal', diamondBias: 1.4, moleBias: 1.0, tntCount: 2 },
  { name: '深渊地鼠迷宫', theme: 'timber', diamondBias: 1.0, moleBias: 1.5, tntCount: 1 },
  { name: '熔岩爆破矿层', theme: 'volcanic', diamondBias: 1.2, moleBias: 1.0, tntCount: 3 },
  { name: '传奇巨金宝库', theme: 'canyon', diamondBias: 1.1, moleBias: 1.1, tntCount: 2 },
];

function isClearOfExisting(x, y, radius, placed, pad = 7) {
  for (const item of placed) {
    const spec = ITEM_SPECS[item.type];
    const minDist = radius + spec.radius + pad;
    const dx = x - item.x;
    const dy = y - item.y;
    if (dx * dx + dy * dy < minDist * minDist) {
      return false;
    }
  }
  return true;
}

function generateEndlessLevel(level) {
  const rng = createMulberry32(level * 7919 + 1337);
  const profile = ENDLESS_THEMES[(level - 11) % ENDLESS_THEMES.length];
  // Classic late-game mines pack dense treasures (24-30 items, ~$7,500+ base)
  const minTreasureValue = 7200;
  const targetItemCount = 26 + (level % 4); // 26..29 items per endless mine

  const items = [];
  const moleYs = [];

  // 1. Place 2-3 clear horizontal mole corridors
  const moleCount = Math.min(3, Math.round(2 * profile.moleBias));
  const candidateLanes = [310, 435, 560];
  for (let m = 0; m < moleCount && candidateLanes.length > 0; m++) {
    const laneIdx = Math.floor(rng() * candidateLanes.length);
    const laneY = candidateLanes.splice(laneIdx, 1)[0];
    moleYs.push(laneY);
    const isDiamond = rng() < 0.72;
    items.push({
      type: isDiamond ? 'mole_diamond' : 'mole',
      x: 70 + Math.floor(rng() * 310),
      y: laneY,
      minX: 46,
      maxX: WORLD.WIDTH - 46,
      dir: m % 2 === 0 ? 1 : -1,
      speed: Math.min(118, 86 + (level - 10) * 3),
    });
  }

  const overlapsMoleLane = (y, r) =>
    moleYs.some((my) => Math.abs(y - my) < r + 23);

  const tryPlace = (type, minY = 192, maxY = 710) => {
    const spec = ITEM_SPECS[type];
    const marginX = Math.max(38, spec.radius + 10);
    for (let attempt = 0; attempt < 110; attempt++) {
      const x = Math.round(marginX + rng() * (WORLD.WIDTH - marginX * 2));
      const y = Math.round(minY + rng() * (maxY - minY));
      if (overlapsMoleLane(y, spec.radius)) continue;
      if (!isClearOfExisting(x, y, spec.radius, items, 7)) continue;
      items.push({ type, x, y });
      return true;
    }
    return false;
  };

  // 2. Place guaranteed high-value treasures first
  let totalValue = items.reduce(
    (sum, it) => sum + ITEM_SPECS[it.type].value,
    0
  );

  const targetDiamonds = Math.min(7, Math.round(5 * profile.diamondBias));
  for (let i = 0; i < targetDiamonds; i++) {
    if (tryPlace('diamond', 196, 708)) totalValue += ITEM_SPECS.diamond.value;
  }

  for (let i = 0; i < 3; i++) {
    if (tryPlace('bag', 200, 680)) totalValue += 300;
  }

  let guard = 0;
  while (totalValue < minTreasureValue && guard < 28) {
    guard++;
    const roll = rng();
    const type =
      roll < 0.36
        ? 'gold_large'
        : roll < 0.62
          ? 'diamond'
          : roll < 0.84
            ? 'gold_medium'
            : 'gold_small';
    const minY = type === 'gold_large' ? 420 : 196;
    if (tryPlace(type, minY, 706)) {
      totalValue += ITEM_SPECS[type].value;
    }
  }

  // 3. Add TNT barrels & obstacle rocks for classic Gold Miner tension
  for (let i = 0; i < profile.tntCount; i++) {
    tryPlace('tnt', 260, 595);
  }
  const rockCount = 4 + (level % 3);
  for (let i = 0; i < rockCount; i++) {
    tryPlace(i % 2 === 0 ? 'rock_small' : 'rock_large', 200, 625);
  }

  // 4. Fill remaining slots with rich shallow/mid gold nuggets & occasional bones/skulls
  let fillGuard = 0;
  while (items.length < targetItemCount && fillGuard < 50) {
    fillGuard++;
    const roll = rng();
    const type =
      roll < 0.34
        ? 'gold_tiny'
        : roll < 0.64
          ? 'gold_small'
          : roll < 0.82
            ? 'gold_medium'
            : roll < 0.92
              ? 'rock_small'
              : 'skull';
    tryPlace(type, 192, 708);
  }

  return {
    name: `${profile.name} · 第${level}层`,
    theme: profile.theme,
    items,
  };
}

export function buildLevel(level, rng) {
  const lv = Math.max(1, Math.floor(level));
  const rawDef =
    lv <= HANDCRAFTED_LEVELS.length
      ? HANDCRAFTED_LEVELS[lv - 1]
      : generateEndlessLevel(lv);

  const entities = rawDef.items.map((item, idx) =>
    makeEntity(`lv${lv}_item${idx}`, item, lv * 31 + idx, rng)
  );

  return {
    level: lv,
    name: rawDef.name,
    theme: rawDef.theme,
    goal: getGoalForLevel(lv),
    goalDelta: getLevelGoalDelta(lv),
    items: entities,
  };
}

export function estimateLevelValue(items) {
  return items.reduce((sum, it) => {
    if (it.type === 'bag') return sum + 300;
    return sum + (it.value || 0);
  }, 0);
}
