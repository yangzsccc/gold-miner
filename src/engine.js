/**
 * Deterministic Gold Miner game simulation engine.
 * Decoupled from DOM/Canvas/Web Audio so it can be unit-tested directly in Node.
 */

import { PHYSICS, WORLD } from './constants.js';
import { buildLevel } from './levels.js';
import { buyShopItem, createEmptyBuffs, generateShopOffer } from './shop.js';

/**
 * Closest intersection parameter t in [0, 1] of segment AB with circle (cx, cy, r).
 * Returns null if no hit. Prevents high-speed tunneling through small diamonds/moles.
 */
export function segmentCircleHit(ax, ay, bx, by, cx, cy, r) {
  const dx = bx - ax;
  const dy = by - ay;
  const fx = ax - cx;
  const fy = ay - cy;

  const a = dx * dx + dy * dy;
  if (a < 1e-8) {
    return fx * fx + fy * fy <= r * r ? 0 : null;
  }

  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;

  // Already inside circle at start of segment
  if (c <= 0) return 0;

  let disc = b * b - 4 * a * c;
  if (disc < 0) return null;

  disc = Math.sqrt(disc);
  const t1 = (-b - disc) / (2 * a);
  if (t1 >= 0 && t1 <= 1) return t1;
  return null;
}

export class GoldMinerEngine {
  constructor(options = {}) {
    this.rng = options.rng || Math.random;
    this.onEvent = options.onEvent || (() => {});

    this.mode = 'title'; // 'title' | 'playing' | 'paused' | 'level_clear' | 'shop' | 'game_over'
    this.level = 1;
    this.levelName = '';
    this.theme = 'canyon';
    this.score = 0;
    this.goal = 650;
    this.timeLeft = PHYSICS.LEVEL_DURATION;
    this.lastWarningSecond = 11;

    this.dynamite = 0;
    this.buffs = createEmptyBuffs();
    this.shopOffer = [];

    this.items = [];
    this.particles = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.surfaceBubbles = [];
    this.petBounce = { puppy: 0, cat: 0, miner: 0 };
    this.catStartled = 0;

    this.elapsed = 0;
    this.shake = 0;
    this.levelClearTimer = 0;
    this.allClearTriggered = false;

    this.miner = {
      state: 'idle', // 'idle' | 'shooting' | 'pulling_light' | 'pulling_heavy' | 'throwing' | 'celebrate' | 'shocked'
      moodTimer: 0,
      crankAngle: 0,
      sweatTimer: 0,
    };

    this.hook = this._createInitialHook();
    this.dynamiteFly = null; // { progress, targetX, targetY }
    this.crankSfxTimer = 0;
  }

  _createInitialHook() {
    return {
      state: 'swinging', // 'swinging' | 'extending' | 'retracting' | 'throwing_dynamite'
      angle: 0, // radians from straight down
      swingDir: 1,
      length: WORLD.CLAW_BASE_LEN,
      x: WORLD.WINCH_X,
      y: WORLD.WINCH_Y + WORLD.CLAW_BASE_LEN,
      caughtItem: null,
      clawOpen: 1, // 1 = open, 0 = closed gripping
    };
  }

  _emit(type, payload = {}) {
    this.onEvent({ type, ...payload });
  }

  loadTitlePreview() {
    const def = buildLevel(1);
    this.level = def.level;
    this.levelName = def.name;
    this.theme = def.theme;
    this.goal = def.goal;
    this.items = def.items;
    this.timeLeft = PHYSICS.LEVEL_DURATION;
    this.particles = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.hook = this._createInitialHook();
    this.mode = 'title';
  }

  startNewGame() {
    this.score = 0;
    this.dynamite = 0; // Authentic 2003 original: start Level 1 with 0 dynamite
    this.buffs = createEmptyBuffs();
    this.shopOffer = [];
    this.startLevel(1);
    this._emit('game_start', { level: 1 });
  }

  resumeFromSave(save) {
    this.score = save.score;
    this.dynamite = save.dynamite;
    this.buffs = { ...createEmptyBuffs(), ...save.buffs };
    if (save.inShop) {
      this.level = save.level;
      const nextDef = buildLevel(this.level + 1);
      this.shopOffer = generateShopOffer(this.level + 1, nextDef.items, this.rng);
      this.mode = 'shop';
      this.goal = nextDef.goal;
      this.levelName = nextDef.name;
      this._emit('enter_shop', { nextLevel: this.level + 1 });
    } else {
      this.startLevel(save.level);
    }
  }

  startLevel(levelNumber) {
    const def = buildLevel(levelNumber, this.rng);
    this.level = def.level;
    this.levelName = def.name;
    this.theme = def.theme;
    this.goal = def.goal;
    this.items = def.items;
    this.timeLeft = PHYSICS.LEVEL_DURATION;
    this.lastWarningSecond = 11;
    this.allClearTriggered = false;
    this.mode = 'playing';

    this.particles = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.surfaceBubbles = [];
    this.petBounce = { puppy: 0, cat: 0, miner: 0 };
    this.catStartled = 0;
    this.shake = 0;
    this.dynamiteFly = null;
    this.hook = this._createInitialHook();
    this.miner = {
      state: 'idle',
      moodTimer: 0,
      crankAngle: 0,
      sweatTimer: 0,
    };

    this._emit('level_start', {
      level: this.level,
      name: this.levelName,
      goal: this.goal,
      buffs: { ...this.buffs },
    });
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this._emit('paused');
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this._emit('resumed');
    }
  }

  /**
   * Playful zero-gameplay-impact easter egg: tapping the puppy, Ragdoll cat,
   * or boyfriend-miner on the wooden surface deck makes them bounce & chat!
   * Strictly limited to the sky/deck band above the mine so hook aiming is unaffected.
   */
  pokeSurface(worldX, worldY) {
    if (this.mode !== 'playing') return false;
    if (worldY > WORLD.GROUND_Y + 8) return false;

    const pick = (arr) => arr[Math.floor(this.rng() * arr.length)];

    // Left deck: curly doodle puppy (~x=122, y=94)
    if (Math.hypot(worldX - 122, worldY - 94) <= 32) {
      this.petBounce.puppy = 0.48;
      this._spawnHearts(122, 72, 4);
      this._setSurfaceBubble(
        'puppy',
        122,
        56,
        pick(['汪！抓大金块买肉干！', '麻麻最厉害啦！', '汪汪！加油加油！', '我藏的钻可贵啦！'])
      );
      this._emit('pet_puppy');
      return true;
    }

    // Right deck: fluffy blue-bicolor Ragdoll cat (~x=338, y=95)
    if (Math.hypot(worldX - 338, worldY - 95) <= 34) {
      this.petBounce.cat = 0.45;
      this.catStartled = Math.max(this.catStartled, 1.4);
      this._setSurfaceBubble(
        'cat',
        338,
        56,
        pick(['本喵正在监工…', '别吵本喵睡觉喵', '哼，勉强给你打气', '挖颗大钻就原谅你'])
      );
      this._emit('pet_cat');
      return true;
    }

    // Center deck: boyfriend miner (~x=225, y=68)
    if (Math.hypot(worldX - WORLD.WINCH_X, worldY - 68) <= 38) {
      this.petBounce.miner = 0.45;
      this.miner.state = 'celebrate';
      this.miner.moodTimer = Math.max(this.miner.moodTimer, 0.65);
      this._spawnHearts(WORLD.WINCH_X, 34, 5);
      this._setSurfaceBubble(
        'miner',
        WORLD.WINCH_X,
        24,
        pick(['加油宝宝 ❤️', '你在我心里最贵！', '重石头直接炸掉！', '全家陪你挖矿～'])
      );
      this._emit('pet_miner');
      return true;
    }

    return false;
  }

  _setSurfaceBubble(who, x, y, text) {
    this.surfaceBubbles = this.surfaceBubbles.filter((b) => b.who !== who);
    this.surfaceBubbles.push({ who, x, y, text, life: 2.1, maxLife: 2.1 });
  }

  launchHook() {
    if (this.mode !== 'playing') return false;
    if (this.hook.state !== 'swinging') return false;

    this.hook.state = 'extending';
    this.hook.clawOpen = 1;
    this.miner.state = 'shooting';
    this._emit('hook_launch');
    return true;
  }

  canUseDynamite() {
    return (
      this.mode === 'playing' &&
      this.hook.state === 'retracting' &&
      this.hook.caughtItem !== null &&
      this.dynamite > 0
    );
  }

  useDynamite() {
    if (!this.canUseDynamite()) return false;
    this.dynamite -= 1;
    this.hook.state = 'throwing_dynamite';
    this.miner.state = 'throwing';
    this.miner.moodTimer = 0.45;
    this.dynamiteFly = {
      progress: 0,
      duration: PHYSICS.DYNAMITE_TRAVEL_TIME,
    };
    this._emit('dynamite_throw', { remaining: this.dynamite });
    return true;
  }

  buyItem(offerIndex) {
    if (this.mode !== 'shop') return { ok: false, reason: '不在商店界面' };
    const result = buyShopItem(this, offerIndex);
    if (result.ok) {
      this._emit('shop_buy', { item: result.item, score: this.score });
    } else {
      this._emit('shop_reject', { reason: result.reason });
    }
    return result;
  }

  proceedFromShop() {
    if (this.mode !== 'shop') return false;
    this.startLevel(this.level + 1);
    return true;
  }

  proceedFromLevelClear() {
    if (this.mode !== 'level_clear') return false;
    // Consumed single-level buffs reset when entering the shop for the next stage
    this.buffs = createEmptyBuffs();
    const nextDef = buildLevel(this.level + 1);
    this.shopOffer = generateShopOffer(this.level + 1, nextDef.items, this.rng);
    this.mode = 'shop';
    this._emit('enter_shop', { nextLevel: this.level + 1 });
    return true;
  }

  getItemEffectiveValue(item) {
    if (item.type === 'rock_small' || item.type === 'rock_large') {
      return item.value * (this.buffs.rock_book ? 3 : 1);
    }
    if (item.type === 'diamond') {
      return this.buffs.diamond_polish ? 900 : 600;
    }
    if (item.type === 'mole_diamond') {
      return this.buffs.diamond_polish ? 902 : 602;
    }
    return item.value;
  }

  getPullSpeed(item) {
    if (!item) return PHYSICS.EMPTY_RETRACT_SPEED;
    const base = item.pullSpeed;
    if (this.buffs.strength) {
      return Math.max(PHYSICS.STRENGTH_MIN_SPEED, base * PHYSICS.STRENGTH_MULTIPLIER);
    }
    return base;
  }

  step(rawDt) {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    this.elapsed += dt;

    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 42);
    }

    this._updateEffects(dt);

    if (this.mode === 'level_clear') {
      this.levelClearTimer -= dt;
      if (this.levelClearTimer <= 0) {
        this.proceedFromLevelClear();
      }
      return;
    }

    if (this.mode !== 'playing') {
      return;
    }

    // Countdown timer
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    const wholeSec = Math.ceil(this.timeLeft);
    if (wholeSec <= 10 && wholeSec >= 1 && wholeSec < this.lastWarningSecond) {
      this.lastWarningSecond = wholeSec;
      this._emit('timer_tick', { secondsLeft: wholeSec });
    }

    if (this.timeLeft <= 0) {
      this._finishLevel();
      return;
    }

    // Update miner mood timer
    if (this.miner.moodTimer > 0) {
      this.miner.moodTimer = Math.max(0, this.miner.moodTimer - dt);
    }

    // Move moles
    this._updateMoles(dt);

    // Update hook physics
    this._updateHook(dt);

    // Early clear check if all grab-worthy items are gone and claw returned
    // (Matches original: ends stage immediately without extra bonus cash)
    if (!this.allClearTriggered && this.hook.state === 'swinging') {
      const remainingCollectibles = this.items.filter(
        (it) => !it.removed && it.type !== 'tnt'
      );
      if (remainingCollectibles.length === 0) {
        this.allClearTriggered = true;
        if (this.score >= this.goal) {
          this._spawnFloatingText(
            WORLD.WINCH_X,
            WORLD.GROUND_Y + 46,
            '矿坑清空！',
            '#FDE047',
            22
          );
          this._spawnGoldBurst(WORLD.WINCH_X, WORLD.WINCH_Y + 10, 20);
        }
        this._finishLevel();
      }
    }
  }

  _updateMoles(dt) {
    for (const item of this.items) {
      if (item.removed || item.grabbed || item.moveSpeed <= 0) continue;
      item.animPhase += dt * 11;
      item.x += item.dir * item.moveSpeed * dt;
      if (item.x <= item.minX) {
        item.x = item.minX;
        item.dir = 1;
      } else if (item.x >= item.maxX) {
        item.x = item.maxX;
        item.dir = -1;
      }
    }
  }

  _updateHook(dt) {
    const h = this.hook;

    if (h.state === 'swinging') {
      // Constant predictable angular velocity with crisp direction flip at bounds
      h.angle += h.swingDir * PHYSICS.SWING_SPEED * dt;
      if (h.angle >= PHYSICS.MAX_SWING_ANGLE) {
        h.angle = PHYSICS.MAX_SWING_ANGLE;
        h.swingDir = -1;
      } else if (h.angle <= -PHYSICS.MAX_SWING_ANGLE) {
        h.angle = -PHYSICS.MAX_SWING_ANGLE;
        h.swingDir = 1;
      }
      h.length = WORLD.CLAW_BASE_LEN;
      h.clawOpen = 1;
      this._syncHookTip();
      if (this.miner.moodTimer <= 0) {
        this.miner.state = 'idle';
      }
      return;
    }

    if (h.state === 'extending') {
      const prevX = h.x;
      const prevY = h.y;
      h.length += PHYSICS.EXTEND_SPEED * dt;
      this._syncHookTip();

      // Swept segment-circle hit test against all active items
      let bestHit = null;
      let bestT = Infinity;
      for (const item of this.items) {
        if (item.removed) continue;
        const t = segmentCircleHit(
          prevX,
          prevY,
          h.x,
          h.y,
          item.x,
          item.y,
          item.hitRadius + 5
        );
        if (t !== null && t < bestT) {
          bestT = t;
          bestHit = item;
        }
      }

      if (bestHit) {
        this._handleHookHit(bestHit);
        return;
      }

      // Check mine walls & floor
      if (
        h.x <= WORLD.MIN_X ||
        h.x >= WORLD.MAX_X ||
        h.y >= WORLD.MAX_Y
      ) {
        h.state = 'retracting';
        h.caughtItem = null;
        h.clawOpen = 0.25;
        this._spawnDustPuff(h.x, h.y, 7);
        this._emit('hook_miss');
      }
      return;
    }

    if (h.state === 'throwing_dynamite') {
      this.dynamiteFly.progress += dt / this.dynamiteFly.duration;
      if (this.dynamiteFly.progress >= 1) {
        const target = h.caughtItem;
        const bx = target ? target.x : h.x;
        const by = target ? target.y : h.y;
        if (target) {
          target.removed = true;
          target.grabbed = false;
        }
        h.caughtItem = null;
        h.state = 'retracting';
        h.clawOpen = 0.4;
        this.dynamiteFly = null;
        this.shake = 14;
        this._spawnExplosion(bx, by, 72);
        this._spawnFloatingText(bx, by - 14, '轰!', '#FB923C', 24);
        this._emit('dynamite_explode', { x: bx, y: by });
      }
      return;
    }

    if (h.state === 'retracting') {
      const speed = this.getPullSpeed(h.caughtItem);
      h.length = Math.max(WORLD.CLAW_BASE_LEN, h.length - speed * dt);
      this._syncHookTip();

      // Rotate winch crank proportional to speed
      this.miner.crankAngle += (speed / 62) * dt * Math.PI;

      // Cranking audio heartbeat
      this.crankSfxTimer -= dt;
      if (this.crankSfxTimer <= 0) {
        const heavy =
          h.caughtItem &&
          (h.caughtItem.weightTier === 'heavy' ||
            h.caughtItem.weightTier === 'very_heavy') &&
          !this.buffs.strength;
        this.crankSfxTimer = heavy ? 0.28 : 0.16;
        if (h.caughtItem) {
          this._emit('winch_crank', { heavy });
        }
      }

      if (h.caughtItem) {
        const item = h.caughtItem;
        const holdOffset = Math.max(12, item.radius * 0.65);
        item.x = h.x + Math.sin(h.angle) * holdOffset;
        item.y = h.y + Math.cos(h.angle) * holdOffset;
        if (item.category === 'mole' || item.category === 'mole_diamond') {
          item.animPhase += dt * 22; // frantic cute kicking while reeled in
        }

        const isHeavy =
          (item.weightTier === 'heavy' || item.weightTier === 'very_heavy') &&
          !this.buffs.strength;
        this.miner.state = isHeavy ? 'pulling_heavy' : 'pulling_light';

        if (isHeavy) {
          this.miner.sweatTimer -= dt;
          if (this.miner.sweatTimer <= 0) {
            this.miner.sweatTimer = 0.38;
            this._spawnSweatDrop();
          }
        }
      }

      if (h.length <= WORLD.CLAW_BASE_LEN + 0.5) {
        h.length = WORLD.CLAW_BASE_LEN;
        this._syncHookTip();
        if (h.caughtItem) {
          this._collectItem(h.caughtItem);
          h.caughtItem = null;
        }
        h.state = 'swinging';
        h.clawOpen = 1;
      }
    }
  }

  _syncHookTip() {
    const h = this.hook;
    h.x = WORLD.WINCH_X + Math.sin(h.angle) * h.length;
    h.y = WORLD.WINCH_Y + Math.cos(h.angle) * h.length;
  }

  _handleHookHit(item) {
    const h = this.hook;

    if (item.type === 'tnt') {
      this._detonateTntChain(item);
      h.state = 'retracting';
      h.caughtItem = null;
      h.clawOpen = 0.2;
      this.miner.state = 'shocked';
      this.miner.moodTimer = 0.95;
      return;
    }

    item.grabbed = true;
    h.caughtItem = item;
    h.state = 'retracting';
    h.clawOpen = 0;

    // Snap claw tip neatly to item contact edge
    const distToItem = Math.hypot(item.x - WORLD.WINCH_X, item.y - WORLD.WINCH_Y);
    h.length = Math.max(WORLD.CLAW_BASE_LEN, distToItem - item.radius * 0.55);
    this._syncHookTip();

    // Feedback bursts & SFX
    if (item.category === 'diamond' || item.category === 'mole_diamond') {
      this._spawnSparkles(item.x, item.y, '#67E8F9', 14);
      this._emit('hit_diamond');
    } else if (item.category === 'gold') {
      this._spawnSparkles(item.x, item.y, '#FDE047', 10);
      this._emit('hit_gold', { weightTier: item.weightTier });
    } else if (item.category === 'bag') {
      this._spawnSparkles(item.x, item.y, '#FDBA74', 10);
      this._emit('hit_bag');
    } else {
      this._spawnDustPuff(item.x, item.y, 9);
      this._emit('hit_rock');
    }
  }

  _detonateTntChain(initialBarrel) {
    const queue = [initialBarrel];
    const detonated = new Set();
    let destroyedCount = 0;

    while (queue.length > 0) {
      const barrel = queue.shift();
      if (detonated.has(barrel.id)) continue;
      detonated.add(barrel.id);
      barrel.removed = true;
      destroyedCount++;

      this._spawnExplosion(barrel.x, barrel.y, PHYSICS.TNT_BLAST_RADIUS);

      for (const other of this.items) {
        if (other.removed || detonated.has(other.id)) continue;
        const dist = Math.hypot(other.x - barrel.x, other.y - barrel.y);
        if (dist <= PHYSICS.TNT_BLAST_RADIUS + other.radius * 0.5) {
          if (other.type === 'tnt') {
            queue.push(other);
          } else {
            other.removed = true;
            destroyedCount++;
            this._spawnDustPuff(other.x, other.y, 6);
          }
        }
      }
    }

    this.shake = 20;
    this.petBounce.cat = 0.6;
    this.catStartled = 2.4;
    this._setSurfaceBubble('cat', 338, 56, '吓死本喵了！');
    this._spawnFloatingText(
      initialBarrel.x,
      initialBarrel.y - 16,
      'BOOM!',
      '#FF6B35',
      26
    );
    this._emit('tnt_explode', { destroyedCount });
  }

  _collectItem(item) {
    item.removed = true;
    item.grabbed = false;

    const popupX = WORLD.WINCH_X;
    const popupY = WORLD.GROUND_Y - 12;

    if (item.type === 'bag') {
      this._resolveMysteryBag(popupX, popupY);
      return;
    }

    const earned = this.getItemEffectiveValue(item);
    this.score += earned;

    const isBig = earned >= 250;
    const color =
      item.category === 'diamond' || item.category === 'mole_diamond'
        ? '#67E8F9'
        : earned >= 250
          ? '#FDE047'
          : earned >= 50
            ? '#FEF08A'
            : '#E5E7EB';

    const pick = (arr) => arr[Math.floor(this.rng() * arr.length)];
    let popupText = `+$${earned}`;
    if (item.type === 'mole') {
      popupText = `${pick(['放开本喵！', '本喵很贵的！', '打扰睡觉！'])} +$${earned}`;
      this.petBounce.cat = 0.4;
    } else if (item.type === 'mole_diamond') {
      popupText = `${pick(['狗子私房钻', '汪！送给麻麻'])} +$${earned}`;
      this.petBounce.puppy = 0.55;
      this._spawnHearts(popupX, WORLD.WINCH_Y - 10, 7);
    } else if (item.type === 'diamond') {
      popupText = `好准！+$${earned}`;
      this._spawnHearts(popupX, WORLD.WINCH_Y - 10, 6);
    } else if (item.type === 'gold_large') {
      this.petBounce.puppy = 0.45;
      this._spawnHearts(popupX, WORLD.WINCH_Y - 8, 4);
    }

    this._spawnFloatingText(popupX, popupY, popupText, color, isBig ? 23 : 18);

    if (isBig) {
      this._spawnGoldBurst(popupX, WORLD.WINCH_Y + 6, 18);
      this.miner.state = 'celebrate';
      this.miner.moodTimer = 0.7;
    }

    this._emit('score_collect', {
      amount: earned,
      category: item.category,
      tier: earned >= 500 ? 'diamond' : isBig ? 'big' : 'small',
    });
  }

  _resolveMysteryBag(popupX, popupY) {
    const roll = this.rng();
    const clover = this.buffs.clover;

    const strengthChance = clover ? 0.22 : 0.14;
    const dynamiteChance = clover ? 0.18 : 0.1;

    if (roll < strengthChance) {
      if (!this.buffs.strength) {
        this.buffs.strength = true;
        this._spawnFloatingText(popupX, popupY, '获得 大力水!', '#FB923C', 22);
        this._spawnGoldBurst(popupX, WORLD.WINCH_Y + 6, 16);
        this.miner.state = 'celebrate';
        this.miner.moodTimer = 0.85;
        this._emit('bag_reward', { reward: 'strength' });
        return;
      }
      // Already has strength -> convert to generous cash bonus
      const cash = clover ? 650 : 450;
      this.score += cash;
      this._spawnFloatingText(popupX, popupY, `福袋 +$${cash}!`, '#FDE047', 23);
      this._spawnGoldBurst(popupX, WORLD.WINCH_Y + 6, 16);
      this._emit('bag_reward', { reward: 'cash', amount: cash });
      return;
    }

    if (roll < strengthChance + dynamiteChance) {
      if (this.dynamite < PHYSICS.MAX_DYNAMITE) {
        this.dynamite += 1;
        this._spawnFloatingText(popupX, popupY, '获得 炸药 +1!', '#F87171', 22);
        this._spawnGoldBurst(popupX, WORLD.WINCH_Y + 6, 14);
        this.miner.state = 'celebrate';
        this.miner.moodTimer = 0.8;
        this._emit('bag_reward', { reward: 'dynamite' });
        return;
      }
      const cash = clover ? 550 : 350;
      this.score += cash;
      this._spawnFloatingText(popupX, popupY, `福袋 +$${cash}!`, '#FDE047', 23);
      this._emit('bag_reward', { reward: 'cash', amount: cash });
      return;
    }

    // Classic mystery cash roll
    const minSteps = clover ? 8 : 2; // $400 vs $100
    const maxSteps = clover ? 17 : 12; // $850 vs $600
    const steps = minSteps + Math.floor(this.rng() * (maxSteps - minSteps + 1));
    const cash = steps * 50;
    this.score += cash;
    this._spawnFloatingText(popupX, popupY, `福袋 +$${cash}!`, '#FDE047', 23);
    this._spawnGoldBurst(popupX, WORLD.WINCH_Y + 6, 16);
    this.miner.state = 'celebrate';
    this.miner.moodTimer = 0.75;
    this._emit('bag_reward', { reward: 'cash', amount: cash });
  }

  _finishLevel() {
    this.hook.caughtItem = null;
    this.dynamiteFly = null;
    if (this.score >= this.goal) {
      this.mode = 'level_clear';
      this.levelClearTimer = 5.5;
      this.miner.state = 'celebrate';
      this.miner.moodTimer = 5.5;
      this._spawnHearts(WORLD.WINCH_X, WORLD.GROUND_Y - 40, 12);
      this._emit('level_pass', {
        level: this.level,
        score: this.score,
        goal: this.goal,
      });
    } else {
      this.mode = 'game_over';
      this.miner.state = 'shocked';
      this.miner.moodTimer = 2.0;
      this._emit('level_fail', {
        level: this.level,
        score: this.score,
        goal: this.goal,
      });
    }
  }

  // --- Visual particle & text helpers ---

  _spawnFloatingText(x, y, text, color = '#FDE047', size = 20) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      size,
      life: 1.15,
      maxLife: 1.15,
      vy: -44,
    });
  }

  _spawnSparkles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const spd = 45 + this.rng() * 110;
      this.particles.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + this.rng() * 3.5,
        color,
        life: 0.35 + this.rng() * 0.3,
        maxLife: 0.65,
        gravity: 120,
      });
    }
  }

  _spawnHearts(x, y, count = 6) {
    const palette = ['#FB7185', '#F472B6', '#FDA4AF', '#FF6B9D'];
    for (let i = 0; i < count; i++) {
      const spread = (this.rng() - 0.5) * 90;
      this.particles.push({
        kind: 'heart',
        x: x + (this.rng() - 0.5) * 28,
        y: y + (this.rng() - 0.5) * 14,
        vx: spread,
        vy: -55 - this.rng() * 65,
        size: 5.5 + this.rng() * 4,
        color: palette[i % palette.length],
        life: 0.75 + this.rng() * 0.45,
        maxLife: 1.2,
        gravity: 30,
      });
    }
  }

  _spawnGoldBurst(x, y, count = 16) {
    const palette = ['#FEF08A', '#FACC15', '#F59E0B', '#FFFFFF'];
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * (0.15 + this.rng() * 0.7);
      const spd = 85 + this.rng() * 155;
      this.particles.push({
        kind: 'coin',
        x: x + (this.rng() - 0.5) * 20,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.5 + this.rng() * 3.5,
        color: palette[i % palette.length],
        life: 0.55 + this.rng() * 0.35,
        maxLife: 0.9,
        gravity: 340,
      });
    }
  }

  _spawnDustPuff(x, y, count = 8) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const spd = 25 + this.rng() * 65;
      this.particles.push({
        kind: 'dust',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 12,
        size: 4 + this.rng() * 5,
        color: i % 2 === 0 ? '#D6B89C' : '#A88263',
        life: 0.35 + this.rng() * 0.25,
        maxLife: 0.6,
        gravity: 40,
      });
    }
  }

  _spawnSweatDrop() {
    const side = this.rng() < 0.5 ? -1 : 1;
    this.particles.push({
      kind: 'sweat',
      x: WORLD.WINCH_X + side * (16 + this.rng() * 8),
      y: WORLD.GROUND_Y - 46,
      vx: side * (22 + this.rng() * 24),
      vy: -42 - this.rng() * 25,
      size: 3.5,
      color: '#BAE6FD',
      life: 0.55,
      maxLife: 0.55,
      gravity: 260,
    });
  }

  _spawnExplosion(x, y, radius) {
    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius: radius,
      life: 0.38,
      maxLife: 0.38,
    });

    const fireColors = ['#FFF7ED', '#FDE047', '#FB923C', '#EF4444', '#7C2D12'];
    for (let i = 0; i < 28; i++) {
      const a = this.rng() * Math.PI * 2;
      const spd = 45 + this.rng() * (radius * 2.1);
      this.particles.push({
        kind: i < 18 ? 'fire' : 'smoke',
        x: x + (this.rng() - 0.5) * 14,
        y: y + (this.rng() - 0.5) * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: i < 18 ? 6 + this.rng() * 10 : 9 + this.rng() * 11,
        color: i < 18 ? fireColors[i % fireColors.length] : '#44403C',
        life: 0.35 + this.rng() * 0.42,
        maxLife: 0.77,
        gravity: i < 18 ? 65 : -35,
      });
    }
  }

  _updateEffects(dt) {
    if (this.petBounce.puppy > 0) this.petBounce.puppy = Math.max(0, this.petBounce.puppy - dt);
    if (this.petBounce.cat > 0) this.petBounce.cat = Math.max(0, this.petBounce.cat - dt);
    if (this.petBounce.miner > 0) this.petBounce.miner = Math.max(0, this.petBounce.miner - dt);
    if (this.catStartled > 0) this.catStartled = Math.max(0, this.catStartled - dt);

    for (let i = this.surfaceBubbles.length - 1; i >= 0; i--) {
      this.surfaceBubbles[i].life -= dt;
      if (this.surfaceBubbles[i].life <= 0) {
        this.surfaceBubbles.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const progress = 1 - sw.life / sw.maxLife;
      sw.radius = 10 + (sw.maxRadius - 10) * (1 - Math.pow(1 - progress, 3));
    }
  }
}
