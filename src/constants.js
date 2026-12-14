/**
 * Core constants, item specs, physics parameters, and classic progression curve
 * for Gold Miner Classic (Portrait iOS PWA).
 */

export const WORLD = {
  WIDTH: 450,
  HEIGHT: 760,
  GROUND_Y: 118,
  WINCH_X: 225,
  WINCH_Y: 114,
  MIN_X: 16,
  MAX_X: 434,
  MAX_Y: 744,
  CLAW_BASE_LEN: 34,
};

export const PHYSICS = {
  // Angle in radians from straight down (0 = down, - = left, + = right)
  MAX_SWING_ANGLE: (74 * Math.PI) / 180,
  SWING_SPEED: 1.72, // rad/s (~1.50s single sweep, matching 2003 original)
  EXTEND_SPEED: 575, // logical px/s (~1.09s to bottom)
  EMPTY_RETRACT_SPEED: 700, // logical px/s (~0.90s from bottom)
  STRENGTH_MULTIPLIER: 2.25,
  STRENGTH_MIN_SPEED: 245,
  LEVEL_DURATION: 60, // seconds per classic level
  TNT_BLAST_RADIUS: 112,
  DYNAMITE_TRAVEL_TIME: 0.17, // seconds along the rope
  MAX_DYNAMITE: 5,
};

/**
 * Classic Gold Miner item definitions.
 * - value: base score value
 * - radius: visual radius in logical px
 * - hitRadius: collision radius (slightly generous for small valuables, fair for rocks/TNT)
 * - pullSpeed: base retract speed (logical px/s) without Strength Drink
 * - weightTier: 'light' | 'medium' | 'heavy' | 'very_heavy' (drives miner animation & audio)
 */
export const ITEM_SPECS = {
  gold_tiny: {
    type: 'gold_tiny',
    label: '小金粒',
    category: 'gold',
    value: 50,
    radius: 13,
    hitRadius: 15,
    pullSpeed: 430,
    weightTier: 'light',
  },
  gold_small: {
    type: 'gold_small',
    label: '小金块',
    category: 'gold',
    value: 100,
    radius: 19,
    hitRadius: 20,
    pullSpeed: 275,
    weightTier: 'medium',
  },
  gold_medium: {
    type: 'gold_medium',
    label: '中金块',
    category: 'gold',
    value: 250,
    radius: 28,
    hitRadius: 28,
    pullSpeed: 155,
    weightTier: 'medium',
  },
  gold_large: {
    type: 'gold_large',
    label: '大金块',
    category: 'gold',
    value: 500,
    radius: 38,
    hitRadius: 37,
    pullSpeed: 72,
    weightTier: 'very_heavy',
  },
  rock_small: {
    type: 'rock_small',
    label: '小石头',
    category: 'rock',
    value: 11,
    radius: 20,
    hitRadius: 18,
    pullSpeed: 98,
    weightTier: 'heavy',
  },
  rock_large: {
    type: 'rock_large',
    label: '大石头',
    category: 'rock',
    value: 20,
    radius: 31,
    hitRadius: 28,
    pullSpeed: 55,
    weightTier: 'very_heavy',
  },
  diamond: {
    type: 'diamond',
    label: '钻石',
    category: 'diamond',
    value: 600,
    radius: 14,
    hitRadius: 16,
    pullSpeed: 465,
    weightTier: 'light',
  },
  bag: {
    type: 'bag',
    label: '神秘福袋',
    category: 'bag',
    value: 0, // resolved dynamically on collection
    radius: 21,
    hitRadius: 22,
    pullSpeed: 195, // randomized per bag (light / medium / heavy) like original
    weightTier: 'medium',
  },
  tnt: {
    type: 'tnt',
    label: '炸药桶',
    category: 'tnt',
    value: 0,
    radius: 23,
    hitRadius: 21,
    pullSpeed: 500,
    weightTier: 'light',
  },
  mole: {
    type: 'mole',
    label: '布偶猫主子',
    category: 'mole',
    value: 2,
    radius: 18,
    hitRadius: 17,
    pullSpeed: 455,
    weightTier: 'light',
    moveSpeed: 76,
  },
  mole_diamond: {
    type: 'mole_diamond',
    label: '叼钻卷毛狗',
    category: 'mole_diamond',
    value: 602,
    radius: 19,
    hitRadius: 20,
    pullSpeed: 455,
    weightTier: 'light',
    moveSpeed: 88,
  },
  bone: {
    type: 'bone',
    label: '骨头',
    category: 'junk',
    value: 7,
    radius: 17,
    hitRadius: 15,
    pullSpeed: 390,
    weightTier: 'light',
  },
  skull: {
    type: 'skull',
    label: '头骨',
    category: 'junk',
    value: 20,
    radius: 19,
    hitRadius: 18,
    pullSpeed: 350,
    weightTier: 'light',
  },
};

export const SHOP_ITEMS = {
  dynamite: {
    id: 'dynamite',
    name: '炸药',
    shortLabel: '炸药',
    description: '拉钩时按下炸药键，立刻炸掉沉重石头或无用杂物，省下宝贵时间！可叠加携带。',
    minPrice: 15,
    maxPrice: 260,
    persistent: true,
  },
  strength: {
    id: 'strength',
    name: '大力水',
    shortLabel: '大力水',
    description: '下一关大幅提升拉钩速度，连巨型金块和大石头都能轻松飞速拉上来！',
    minPrice: 100,
    maxPrice: 360,
    persistent: false,
  },
  clover: {
    id: 'clover',
    name: '幸运草',
    shortLabel: '幸运草',
    description: '下一关提升神秘福袋运气，更容易开出高额金币、大力水或额外炸药！',
    minPrice: 45,
    maxPrice: 210,
    persistent: false,
  },
  rock_book: {
    id: 'rock_book',
    name: '石头收藏书',
    shortLabel: '石头书',
    description: '下一关所有石头的售价提升至 3 倍，抓到石头也不再心疼！',
    minPrice: 45,
    maxPrice: 185,
    persistent: false,
  },
  diamond_polish: {
    id: 'diamond_polish',
    name: '优质钻石水',
    shortLabel: '钻石水',
    description: '下一关钻石和卷毛狗子叼的钻石价值提升 50%（$600 → $900）！',
    minPrice: 200,
    maxPrice: 460,
    persistent: false,
  },
};

/**
 * Authentic 2003 Gold Miner cumulative target quota formula:
 * Lv 1 = $650; for Lv n >= 2, delta(n) = 545 + 270 * (n - 2).
 * Produces: 650, 1195, 2010, 3095, 4450, 6075, 7970, 10135, 12570, 15275, 18250...
 */
export function getGoalForLevel(level) {
  const lv = Math.max(1, Math.floor(level));
  if (lv === 1) return 650;
  let goal = 650;
  for (let i = 2; i <= lv; i++) {
    goal += 545 + 270 * (i - 2);
  }
  return goal;
}

export function getLevelGoalDelta(level) {
  const lv = Math.max(1, Math.floor(level));
  if (lv === 1) return 650;
  return 545 + 270 * (lv - 2);
}
