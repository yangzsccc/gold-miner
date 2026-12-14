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
  SWING_SPEED: 1.56, // rad/s
  EXTEND_SPEED: 575, // logical px/s
  EMPTY_RETRACT_SPEED: 700, // logical px/s
  STRENGTH_MULTIPLIER: 1.9,
  STRENGTH_MIN_SPEED: 265,
  LEVEL_DURATION: 60, // seconds per classic level
  TNT_BLAST_RADIUS: 112,
  DYNAMITE_TRAVEL_TIME: 0.17, // seconds along the rope
  ALL_CLEAR_BONUS: 200,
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
    pullSpeed: 445,
    weightTier: 'light',
  },
  gold_small: {
    type: 'gold_small',
    label: '小金块',
    category: 'gold',
    value: 100,
    radius: 19,
    hitRadius: 20,
    pullSpeed: 325,
    weightTier: 'medium',
  },
  gold_medium: {
    type: 'gold_medium',
    label: '中金块',
    category: 'gold',
    value: 250,
    radius: 28,
    hitRadius: 28,
    pullSpeed: 215,
    weightTier: 'medium',
  },
  gold_large: {
    type: 'gold_large',
    label: '大金块',
    category: 'gold',
    value: 500,
    radius: 38,
    hitRadius: 37,
    pullSpeed: 108,
    weightTier: 'very_heavy',
  },
  rock_small: {
    type: 'rock_small',
    label: '小石头',
    category: 'rock',
    value: 11,
    radius: 20,
    hitRadius: 18,
    pullSpeed: 148,
    weightTier: 'heavy',
  },
  rock_large: {
    type: 'rock_large',
    label: '大石头',
    category: 'rock',
    value: 20,
    radius: 31,
    hitRadius: 28,
    pullSpeed: 84,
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
    pullSpeed: 265,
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
    label: '淘气地鼠',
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
    label: '叼钻地鼠',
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
    minPrice: 80,
    maxPrice: 260,
    persistent: true,
  },
  strength: {
    id: 'strength',
    name: '大力水',
    shortLabel: '大力水',
    description: '下一关大幅提升拉钩速度，连巨型金块和大石头都能轻松飞速拉上来！',
    minPrice: 150,
    maxPrice: 360,
    persistent: false,
  },
  clover: {
    id: 'clover',
    name: '幸运草',
    shortLabel: '幸运草',
    description: '下一关提升神秘福袋运气，更容易开出高额金币、大力水或额外炸药！',
    minPrice: 80,
    maxPrice: 210,
    persistent: false,
  },
  rock_book: {
    id: 'rock_book',
    name: '石头收藏书',
    shortLabel: '石头书',
    description: '下一关所有石头的售价提升至 3 倍，抓到石头也不再心疼！',
    minPrice: 60,
    maxPrice: 165,
    persistent: false,
  },
  diamond_polish: {
    id: 'diamond_polish',
    name: '优质钻石水',
    shortLabel: '钻石水',
    description: '下一关钻石和叼钻地鼠的钻石价值提升 50%（$600 → $900）！',
    minPrice: 180,
    maxPrice: 390,
    persistent: false,
  },
};

/**
 * Classic Gold Miner cumulative target goals for Levels 1-10.
 * Delta progression matches original arcade pacing, then caps gently in endless mode.
 */
const CLASSIC_GOALS = [
  650,    // Lv 1 (+650)
  1195,   // Lv 2 (+545)
  2010,   // Lv 3 (+815)
  3095,   // Lv 4 (+1085)
  4450,   // Lv 5 (+1355)
  6075,   // Lv 6 (+1625)
  7970,   // Lv 7 (+1895)
  10135,  // Lv 8 (+2165)
  12570,  // Lv 9 (+2435)
  15275,  // Lv 10 (+2705)
];

export function getGoalForLevel(level) {
  const lv = Math.max(1, Math.floor(level));
  if (lv <= CLASSIC_GOALS.length) {
    return CLASSIC_GOALS[lv - 1];
  }
  let goal = CLASSIC_GOALS[CLASSIC_GOALS.length - 1];
  for (let i = CLASSIC_GOALS.length + 1; i <= lv; i++) {
    // Gentle escalating delta capped at $3,400 so endless mode remains challenging & fair
    const delta = Math.min(3400, 2705 + (i - 10) * 140);
    goal += delta;
  }
  return goal;
}

export function getLevelGoalDelta(level) {
  if (level <= 1) return CLASSIC_GOALS[0];
  return getGoalForLevel(level) - getGoalForLevel(level - 1);
}
