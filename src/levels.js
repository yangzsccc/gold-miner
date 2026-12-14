/**
 * 10 handcrafted classic portrait levels + fair seeded endless generator (Level 11+).
 * Every coordinate lives within the portrait logical world (450 x 760),
 * safely inside the winch's +/-74 degree sweep arc and non-overlapping.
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
  // Level 1: Welcoming classic gold mine (Target +650, Map ~1900)
  {
    name: '初入淘金谷',
    theme: 'canyon',
    items: [
      { type: 'gold_small', x: 115, y: 255 },
      { type: 'gold_tiny', x: 225, y: 235 },
      { type: 'gold_small', x: 340, y: 268 },
      { type: 'rock_small', x: 170, y: 330 },
      { type: 'gold_medium', x: 295, y: 350 },
      { type: 'bag', x: 85, y: 385 },
      { type: 'rock_small', x: 370, y: 405 },
      { type: 'gold_medium', x: 165, y: 465 },
      { type: 'gold_tiny', x: 265, y: 445 },
      { type: 'rock_large', x: 325, y: 525 },
      { type: 'gold_large', x: 110, y: 595 },
      { type: 'gold_small', x: 235, y: 585 },
      { type: 'gold_large', x: 355, y: 650 },
      { type: 'gold_tiny', x: 195, y: 678 },
    ],
  },

  // Level 2: First Diamond & Rich Nuggets (Target +545, Map ~2550)
  {
    name: '闪耀浅矿脉',
    theme: 'canyon',
    items: [
      { type: 'gold_tiny', x: 90, y: 245 },
      { type: 'rock_small', x: 190, y: 260 },
      { type: 'gold_small', x: 290, y: 245 },
      { type: 'rock_small', x: 375, y: 280 },
      { type: 'gold_medium', x: 120, y: 345 },
      { type: 'bag', x: 245, y: 335 },
      { type: 'gold_small', x: 355, y: 375 },
      { type: 'rock_large', x: 180, y: 445 },
      { type: 'gold_medium', x: 295, y: 455 },
      { type: 'diamond', x: 82, y: 495 },
      { type: 'bag', x: 382, y: 515 },
      { type: 'gold_large', x: 165, y: 595 },
      { type: 'rock_small', x: 275, y: 575 },
      { type: 'gold_large', x: 345, y: 650 },
      { type: 'gold_tiny', x: 85, y: 660 },
    ],
  },

  // Level 3: Moles Arrive! (Target +815, Map ~3050)
  {
    name: '淘气地鼠洞',
    theme: 'timber',
    items: [
      { type: 'gold_small', x: 95, y: 245 },
      { type: 'gold_tiny', x: 225, y: 235 },
      { type: 'gold_small', x: 355, y: 255 },
      { type: 'mole', x: 120, y: 315, minX: 48, maxX: 402, dir: 1 },
      { type: 'rock_small', x: 130, y: 390 },
      { type: 'gold_medium', x: 235, y: 395 },
      { type: 'rock_small', x: 345, y: 395 },
      { type: 'mole_diamond', x: 330, y: 472, minX: 46, maxX: 404, dir: -1 },
      { type: 'bag', x: 90, y: 540 },
      { type: 'gold_large', x: 205, y: 565 },
      { type: 'rock_large', x: 330, y: 565 },
      { type: 'diamond', x: 388, y: 645 },
      { type: 'gold_large', x: 112, y: 660 },
      { type: 'gold_medium', x: 255, y: 670 },
    ],
  },

  // Level 4: TNT & Bones Introduction (Target +1085, Map ~3400)
  {
    name: '火药老矿坑',
    theme: 'timber',
    items: [
      { type: 'bone', x: 105, y: 248 },
      { type: 'gold_small', x: 225, y: 245 },
      { type: 'skull', x: 350, y: 252 },
      { type: 'rock_small', x: 155, y: 330 },
      { type: 'tnt', x: 225, y: 348 },
      { type: 'rock_small', x: 295, y: 330 },
      { type: 'gold_medium', x: 82, y: 405 },
      { type: 'gold_medium', x: 372, y: 405 },
      { type: 'diamond', x: 225, y: 455 },
      { type: 'rock_large', x: 135, y: 505 },
      { type: 'rock_large', x: 318, y: 505 },
      { type: 'bag', x: 225, y: 550 },
      { type: 'gold_large', x: 92, y: 630 },
      { type: 'diamond', x: 225, y: 665 },
      { type: 'gold_large', x: 358, y: 630 },
    ],
  },

  // Level 5: Diamond Cavern (Target +1355, Map ~4500)
  {
    name: '水晶钻石窟',
    theme: 'crystal',
    items: [
      { type: 'rock_small', x: 115, y: 255 },
      { type: 'gold_tiny', x: 225, y: 238 },
      { type: 'rock_small', x: 335, y: 255 },
      { type: 'diamond', x: 75, y: 335 },
      { type: 'gold_medium', x: 185, y: 335 },
      { type: 'diamond', x: 275, y: 335 },
      { type: 'gold_small', x: 375, y: 340 },
      { type: 'mole_diamond', x: 110, y: 420, minX: 48, maxX: 402, dir: 1 },
      { type: 'rock_large', x: 145, y: 505 },
      { type: 'tnt', x: 230, y: 505 },
      { type: 'rock_large', x: 315, y: 505 },
      { type: 'diamond', x: 82, y: 595 },
      { type: 'gold_large', x: 195, y: 615 },
      { type: 'bag', x: 295, y: 605 },
      { type: 'diamond', x: 382, y: 600 },
      { type: 'gold_large', x: 325, y: 685 },
      { type: 'gold_medium', x: 120, y: 685 },
    ],
  },

  // Level 6: Mystery Bag Fiesta (Target +1625, Map ~4800)
  {
    name: '幸运福袋谷',
    theme: 'canyon',
    items: [
      { type: 'bag', x: 95, y: 265 },
      { type: 'gold_small', x: 225, y: 248 },
      { type: 'bag', x: 355, y: 265 },
      { type: 'mole', x: 340, y: 335, minX: 48, maxX: 402, dir: -1 },
      { type: 'gold_medium', x: 130, y: 410 },
      { type: 'diamond', x: 225, y: 405 },
      { type: 'gold_medium', x: 320, y: 410 },
      { type: 'rock_small', x: 75, y: 490 },
      { type: 'bag', x: 175, y: 495 },
      { type: 'bag', x: 278, y: 495 },
      { type: 'rock_small', x: 378, y: 490 },
      { type: 'mole_diamond', x: 95, y: 568, minX: 46, maxX: 404, dir: 1 },
      { type: 'gold_large', x: 110, y: 655 },
      { type: 'diamond', x: 225, y: 650 },
      { type: 'gold_large', x: 345, y: 655 },
      { type: 'gold_small', x: 225, y: 710 },
    ],
  },

  // Level 7: Chain Reaction Mine (Target +1895, Map ~5300)
  {
    name: '连锁爆破坑',
    theme: 'volcanic',
    items: [
      { type: 'skull', x: 120, y: 250 },
      { type: 'diamond', x: 225, y: 245 },
      { type: 'bone', x: 335, y: 250 },
      { type: 'rock_small', x: 85, y: 335 },
      { type: 'tnt', x: 165, y: 345 },
      { type: 'rock_small', x: 225, y: 345 },
      { type: 'tnt', x: 285, y: 345 },
      { type: 'rock_small', x: 365, y: 335 },
      { type: 'diamond', x: 75, y: 440 },
      { type: 'gold_large', x: 175, y: 455 },
      { type: 'gold_large', x: 285, y: 455 },
      { type: 'diamond', x: 382, y: 440 },
      { type: 'tnt', x: 225, y: 550 },
      { type: 'rock_large', x: 120, y: 560 },
      { type: 'rock_large', x: 332, y: 560 },
      { type: 'diamond', x: 125, y: 665 },
      { type: 'gold_large', x: 225, y: 670 },
      { type: 'diamond', x: 330, y: 665 },
      { type: 'bag', x: 392, y: 685 },
    ],
  },

  // Level 8: Mole Express (Target +2165, Map ~5600)
  {
    name: '地鼠快车道',
    theme: 'timber',
    items: [
      { type: 'gold_small', x: 95, y: 238 },
      { type: 'diamond', x: 225, y: 236 },
      { type: 'gold_small', x: 355, y: 238 },
      { type: 'mole_diamond', x: 90, y: 300, minX: 46, maxX: 404, dir: 1, speed: 94 },
      { type: 'mole', x: 360, y: 360, minX: 46, maxX: 404, dir: -1, speed: 84 },
      { type: 'gold_medium', x: 115, y: 428 },
      { type: 'bag', x: 225, y: 428 },
      { type: 'gold_medium', x: 335, y: 428 },
      { type: 'mole_diamond', x: 340, y: 495, minX: 46, maxX: 404, dir: -1, speed: 98 },
      { type: 'mole_diamond', x: 105, y: 558, minX: 46, maxX: 404, dir: 1, speed: 102 },
      { type: 'rock_small', x: 165, y: 622 },
      { type: 'rock_small', x: 285, y: 622 },
      { type: 'gold_large', x: 88, y: 675 },
      { type: 'diamond', x: 225, y: 675 },
      { type: 'gold_large', x: 362, y: 675 },
    ],
  },

  // Level 9: Boulder Fortress (Target +2435, Map ~6000)
  {
    name: '巨石藏宝阵',
    theme: 'crystal',
    items: [
      { type: 'rock_small', x: 105, y: 255 },
      { type: 'rock_small', x: 225, y: 255 },
      { type: 'rock_small', x: 345, y: 255 },
      { type: 'diamond', x: 165, y: 315 },
      { type: 'diamond', x: 285, y: 315 },
      { type: 'rock_large', x: 82, y: 385 },
      { type: 'gold_medium', x: 225, y: 385 },
      { type: 'rock_large', x: 368, y: 385 },
      { type: 'tnt', x: 152, y: 465 },
      { type: 'bag', x: 225, y: 465 },
      { type: 'tnt', x: 298, y: 465 },
      { type: 'gold_large', x: 85, y: 555 },
      { type: 'diamond', x: 185, y: 555 },
      { type: 'diamond', x: 268, y: 555 },
      { type: 'gold_large', x: 368, y: 555 },
      { type: 'gold_large', x: 145, y: 670 },
      { type: 'mole_diamond', x: 240, y: 618, minX: 52, maxX: 398, dir: 1 },
      { type: 'gold_large', x: 315, y: 675 },
      { type: 'diamond', x: 225, y: 705 },
    ],
  },

  // Level 10: Golden Empire Finale (Target +2705, Map ~7200)
  {
    name: '黄金帝国深渊',
    theme: 'volcanic',
    items: [
      { type: 'diamond', x: 88, y: 252 },
      { type: 'gold_medium', x: 225, y: 248 },
      { type: 'diamond', x: 362, y: 252 },
      { type: 'mole_diamond', x: 110, y: 318, minX: 48, maxX: 402, dir: 1, speed: 96 },
      { type: 'rock_small', x: 135, y: 385 },
      { type: 'tnt', x: 225, y: 388 },
      { type: 'rock_small', x: 315, y: 385 },
      { type: 'bag', x: 75, y: 455 },
      { type: 'gold_large', x: 170, y: 472 },
      { type: 'gold_large', x: 282, y: 472 },
      { type: 'bag', x: 378, y: 455 },
      { type: 'mole_diamond', x: 345, y: 545, minX: 48, maxX: 402, dir: -1, speed: 102 },
      { type: 'diamond', x: 82, y: 612 },
      { type: 'diamond', x: 225, y: 610 },
      { type: 'diamond', x: 368, y: 612 },
      { type: 'gold_large', x: 135, y: 682 },
      { type: 'gold_large', x: 315, y: 682 },
      { type: 'diamond', x: 225, y: 705 },
    ],
  },
];

const ENDLESS_THEMES = [
  { name: '无尽钻石矿脉', theme: 'crystal', diamondBias: 1.4, moleBias: 1.0, tntCount: 2 },
  { name: '深渊地鼠迷宫', theme: 'timber', diamondBias: 1.0, moleBias: 1.6, tntCount: 1 },
  { name: '熔岩爆破矿层', theme: 'volcanic', diamondBias: 1.2, moleBias: 1.0, tntCount: 3 },
  { name: '传奇巨金宝库', theme: 'canyon', diamondBias: 1.1, moleBias: 1.1, tntCount: 2 },
];

function isClearOfExisting(x, y, radius, placed, pad = 12) {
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
  // Classic late-game mines pack high-value treasures (~$6,500-$8,000 base),
  // requiring smart Diamond Polish & bankroll management as the original parabolic quota climbs.
  const minTreasureValue = 6800;

  const items = [];
  const moleYs = [];

  // 1. Place 2-3 clear horizontal mole corridors
  const moleCount = Math.min(3, Math.round(2 * profile.moleBias));
  const candidateLanes = [310, 420, 535, 620];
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
    moleYs.some((my) => Math.abs(y - my) < r + 24);

  const tryPlace = (type, minY = 225, maxY = 702) => {
    const spec = ITEM_SPECS[type];
    const marginX = Math.max(42, spec.radius + 14);
    for (let attempt = 0; attempt < 90; attempt++) {
      const x = Math.round(marginX + rng() * (WORLD.WIDTH - marginX * 2));
      const y = Math.round(minY + rng() * (maxY - minY));
      if (overlapsMoleLane(y, spec.radius)) continue;
      if (!isClearOfExisting(x, y, spec.radius, items, 11)) continue;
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

  const targetDiamonds = Math.min(7, Math.round(4 * profile.diamondBias));
  for (let i = 0; i < targetDiamonds; i++) {
    if (tryPlace('diamond', 240, 705)) totalValue += ITEM_SPECS.diamond.value;
  }

  // Place mystery bags
  for (let i = 0; i < 2; i++) {
    if (tryPlace('bag', 250, 660)) totalValue += 300;
  }

  // Fill with large/medium gold until treasure threshold is comfortably met
  let guard = 0;
  while (totalValue < minTreasureValue && guard < 30) {
    guard++;
    const roll = rng();
    const type =
      roll < 0.42
        ? 'gold_large'
        : roll < 0.72
          ? 'diamond'
          : roll < 0.9
            ? 'gold_medium'
            : 'gold_small';
    const minY = type === 'gold_large' ? 400 : 230;
    if (tryPlace(type, minY, 700)) {
      totalValue += ITEM_SPECS[type].value;
    }
  }

  // 3. Add TNT barrels & obstacle rocks for classic Gold Miner tension
  for (let i = 0; i < profile.tntCount; i++) {
    tryPlace('tnt', 280, 590);
  }
  const rockCount = 4 + (level % 3);
  for (let i = 0; i < rockCount; i++) {
    tryPlace(i % 2 === 0 ? 'rock_small' : 'rock_large', 240, 620);
  }
  if (rng() < 0.65) {
    tryPlace('skull', 230, 360);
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
