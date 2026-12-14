import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ITEM_SPECS, PHYSICS, SHOP_ITEMS, WORLD, getGoalForLevel, getLevelGoalDelta } from '../src/constants.js';
import { buildLevel, estimateLevelValue } from '../src/levels.js';
import { buyShopItem, generateShopOffer } from '../src/shop.js';
import { GoldMinerEngine, segmentCircleHit } from '../src/engine.js';
import { GoldMinerRenderer } from '../src/renderer.js';
import { SoundManager } from '../src/audio.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createInstrumentedCanvasMock(width = 390, height = 740) {
  let saveDepth = 0;
  let drawCalls = 0;
  const assertFiniteArgs = (name, args) => {
    for (const arg of args) {
      if (typeof arg === 'number' && !Number.isFinite(arg)) {
        throw new Error(`Non-finite numeric arg passed to ctx.${name}: ${arg}`);
      }
    }
  };

  const gradientStub = { addColorStop() {} };
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save() { saveDepth++; },
    restore() {
      saveDepth--;
      assert.ok(saveDepth >= 0, 'ctx.restore() exceeded ctx.save()');
    },
    scale(...a) { assertFiniteArgs('scale', a); },
    translate(...a) { assertFiniteArgs('translate', a); },
    rotate(...a) { assertFiniteArgs('rotate', a); },
    beginPath() {},
    closePath() {},
    moveTo(...a) { assertFiniteArgs('moveTo', a); },
    lineTo(...a) { assertFiniteArgs('lineTo', a); },
    quadraticCurveTo(...a) { assertFiniteArgs('quadraticCurveTo', a); },
    bezierCurveTo(...a) { assertFiniteArgs('bezierCurveTo', a); },
    arc(...a) { assertFiniteArgs('arc', a); },
    arcTo(...a) { assertFiniteArgs('arcTo', a); },
    ellipse(...a) { assertFiniteArgs('ellipse', a); },
    rect(...a) { assertFiniteArgs('rect', a); },
    roundRect(...a) { assertFiniteArgs('roundRect', a); },
    fillRect(...a) { assertFiniteArgs('fillRect', a); drawCalls++; },
    strokeRect(...a) { assertFiniteArgs('strokeRect', a); drawCalls++; },
    fill() { drawCalls++; },
    stroke() { drawCalls++; },
    fillText(t, ...a) { assert.equal(typeof t, 'string'); assertFiniteArgs('fillText', a); drawCalls++; },
    strokeText(t, ...a) { assert.equal(typeof t, 'string'); assertFiniteArgs('strokeText', a); drawCalls++; },
    setLineDash() {},
    createLinearGradient(...a) { assertFiniteArgs('createLinearGradient', a); return gradientStub; },
    createRadialGradient(...a) { assertFiniteArgs('createRadialGradient', a); return gradientStub; },
  };

  const canvas = {
    width: 0,
    height: 0,
    getBoundingClientRect: () => ({ width, height }),
    getContext: () => ctx,
  };

  return {
    canvas,
    getSaveDepth: () => saveDepth,
    getDrawCalls: () => drawCalls,
  };
}

test('segmentCircleHit detects fast swept hits without tunneling', () => {
  const hit = segmentCircleHit(225, 340, 225, 460, 225, 400, 16);
  assert.notEqual(hit, null);
  assert.ok(hit > 0.3 && hit < 0.45);

  const miss = segmentCircleHit(100, 340, 100, 460, 225, 400, 16);
  assert.equal(miss, null);
});

test('all handcrafted (1-10) and endless (11-20) levels are dense, reachable, non-overlapping, and winnable', () => {
  for (let lv = 1; lv <= 20; lv++) {
    const def = buildLevel(lv);
    assert.equal(def.level, lv);
    assert.ok(def.items.length >= 22, `Level ${lv} should be richly packed (got ${def.items.length})`);

    for (const item of def.items) {
      const dx = item.x - WORLD.WINCH_X;
      const dy = item.y - WORLD.WINCH_Y;
      assert.ok(dy > 60, `Level ${lv} item ${item.id} too close to surface`);
      const angle = Math.abs(Math.atan2(dx, dy));
      assert.ok(
        angle <= PHYSICS.MAX_SWING_ANGLE,
        `Level ${lv} item ${item.id} at (${item.x},${item.y}) outside swing angle`
      );
      assert.ok(
        item.x >= WORLD.MIN_X + item.radius * 0.5 &&
          item.x <= WORLD.MAX_X - item.radius * 0.5,
        `Level ${lv} item ${item.id} out of horizontal bounds`
      );
      assert.ok(
        item.y <= WORLD.MAX_Y - item.radius * 0.5,
        `Level ${lv} item ${item.id} out of bottom bounds`
      );
    }

    const staticItems = def.items.filter((it) => it.moveSpeed === 0);
    const movers = def.items.filter((it) => it.moveSpeed > 0);
    for (let i = 0; i < staticItems.length; i++) {
      for (let j = i + 1; j < staticItems.length; j++) {
        const a = staticItems[i];
        const b = staticItems[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const minDist = a.radius + b.radius + 4;
        assert.ok(
          dist >= minDist,
          `Level ${lv} overlap between ${a.id}(${a.type}) and ${b.id}(${b.type}): dist=${dist.toFixed(1)} < ${minDist}`
        );
      }
      // Verify static items never block a mole's horizontal corridor
      for (const m of movers) {
        const dy = Math.abs(staticItems[i].y - m.y);
        assert.ok(
          dy >= staticItems[i].radius + m.radius + 2,
          `Level ${lv} static ${staticItems[i].id}(${staticItems[i].type}) at y=${staticItems[i].y} intrudes on mole lane y=${m.y}`
        );
      }
    }

    const estValue = estimateLevelValue(def.items);
    const delta = getLevelGoalDelta(lv);
    if (lv <= 10) {
      assert.ok(
        estValue >= delta * 1.9,
        `Level ${lv} estValue ${estValue} too tight for delta ${delta}`
      );
    } else {
      assert.ok(
        estValue >= 6000,
        `Endless Level ${lv} estValue ${estValue} should pack rich late-game treasures`
      );
    }
  }
});

test('classic goal progression matches authentic 2003 parabolic formula (+270/level)', () => {
  const expected = [650, 1195, 2010, 3095, 4450, 6075, 7970, 10135, 12570, 15275, 18250, 21495];
  expected.forEach((goal, i) => {
    assert.equal(getGoalForLevel(i + 1), goal, `Level ${i + 1} goal mismatch`);
  });
  let prev = 0;
  for (let lv = 1; lv <= 25; lv++) {
    const goal = getGoalForLevel(lv);
    assert.ok(goal > prev, `Goal must increase at level ${lv}`);
    prev = goal;
  }
});

test('mystery bags roll randomized light, medium, and heavy weights like original', () => {
  const lightBag = buildLevel(1, () => 0.05).items.find((it) => it.type === 'bag');
  const medBag = buildLevel(1, () => 0.5).items.find((it) => it.type === 'bag');
  const heavyBag = buildLevel(1, () => 0.95).items.find((it) => it.type === 'bag');
  assert.equal(lightBag.weightTier, 'light');
  assert.equal(medBag.weightTier, 'medium');
  assert.equal(heavyBag.weightTier, 'very_heavy');
  assert.ok(lightBag.pullSpeed > medBag.pullSpeed && medBag.pullSpeed > heavyBag.pullSpeed);
});

test('hook grabs gold, reels it in, awards score, and respects Strength Drink speed boost', () => {
  const events = [];
  const engine = new GoldMinerEngine({
    rng: () => 0.5,
    onEvent: (e) => events.push(e),
  });
  engine.startNewGame();
  assert.equal(engine.dynamite, 0, 'Original Gold Miner starts Level 1 with 0 dynamite');
  engine.items = [
    {
      id: 'test_gold',
      type: 'gold_large',
      label: '大金块',
      category: 'gold',
      x: WORLD.WINCH_X,
      y: 360,
      radius: 38,
      hitRadius: 37,
      value: 500,
      pullSpeed: 72,
      weightTier: 'very_heavy',
      moveSpeed: 0,
      minX: WORLD.WINCH_X,
      maxX: WORLD.WINCH_X,
      dir: 1,
      animPhase: 0,
      seed: 1,
      grabbed: false,
      removed: false,
    },
    {
      id: 'decoy',
      type: 'gold_tiny',
      label: '小金粒',
      category: 'gold',
      x: 80,
      y: 600,
      radius: 13,
      hitRadius: 15,
      value: 50,
      pullSpeed: 445,
      weightTier: 'light',
      moveSpeed: 0,
      minX: 80,
      maxX: 80,
      dir: 1,
      animPhase: 0,
      seed: 2,
      grabbed: false,
      removed: false,
    },
  ];
  engine.hook.angle = 0;
  assert.equal(engine.launchHook(), true);

  const normalPull = engine.getPullSpeed(engine.items[0]);
  engine.buffs.strength = true;
  const strongPull = engine.getPullSpeed(engine.items[0]);
  assert.ok(strongPull >= 245 && strongPull >= normalPull * 2.25);
  engine.buffs.strength = false;

  for (let i = 0; i < 600; i++) {
    engine.step(0.02);
    if (engine.score >= 500) break;
  }

  assert.equal(engine.score, 500);
  assert.equal(engine.hook.state, 'swinging');
  assert.ok(events.some((e) => e.type === 'hit_gold'));
  assert.ok(events.some((e) => e.type === 'score_collect' && e.amount === 500));
});

test('dynamite destroys caught heavy rock and returns claw empty quickly', () => {
  const events = [];
  const engine = new GoldMinerEngine({ onEvent: (e) => events.push(e) });
  engine.startNewGame();
  engine.dynamite = 2;
  engine.items = [
    {
      id: 'heavy_rock',
      type: 'rock_large',
      label: '大石头',
      category: 'rock',
      x: WORLD.WINCH_X,
      y: 350,
      radius: 31,
      hitRadius: 28,
      value: 20,
      pullSpeed: 84,
      weightTier: 'very_heavy',
      moveSpeed: 0,
      minX: WORLD.WINCH_X,
      maxX: WORLD.WINCH_X,
      dir: 1,
      animPhase: 0,
      seed: 3,
      grabbed: false,
      removed: false,
    },
    {
      id: 'keep',
      type: 'gold_small',
      label: '小金块',
      category: 'gold',
      x: 85,
      y: 620,
      radius: 19,
      hitRadius: 20,
      value: 100,
      pullSpeed: 325,
      weightTier: 'medium',
      moveSpeed: 0,
      minX: 85,
      maxX: 85,
      dir: 1,
      animPhase: 0,
      seed: 4,
      grabbed: false,
      removed: false,
    },
  ];

  engine.hook.angle = 0;
  engine.launchHook();
  for (let i = 0; i < 60; i++) {
    engine.step(0.016);
    if (engine.hook.caughtItem) break;
  }
  assert.equal(engine.canUseDynamite(), true);
  assert.equal(engine.useDynamite(), true);
  assert.equal(engine.dynamite, 1);

  for (let i = 0; i < 120; i++) {
    engine.step(0.016);
    if (engine.hook.state === 'swinging') break;
  }
  assert.equal(engine.items[0].removed, true);
  assert.equal(engine.score, 0);
  assert.ok(events.some((e) => e.type === 'dynamite_explode'));
});

test('TNT barrel triggers chain reaction and destroys nearby items', () => {
  const engine = new GoldMinerEngine();
  engine.startNewGame();
  assert.equal(engine.dynamite, 0, 'Original Gold Miner starts Level 1 with 0 dynamite');
  engine.items = [
    {
      id: 'tnt1',
      type: 'tnt',
      label: '炸药桶',
      category: 'tnt',
      x: WORLD.WINCH_X,
      y: 340,
      radius: 23,
      hitRadius: 21,
      value: 0,
      pullSpeed: 500,
      weightTier: 'light',
      moveSpeed: 0,
      minX: WORLD.WINCH_X,
      maxX: WORLD.WINCH_X,
      dir: 1,
      animPhase: 0,
      seed: 1,
      grabbed: false,
      removed: false,
    },
    {
      id: 'tnt2',
      type: 'tnt',
      label: '炸药桶',
      category: 'tnt',
      x: WORLD.WINCH_X + 85,
      y: 340,
      radius: 23,
      hitRadius: 21,
      value: 0,
      pullSpeed: 500,
      weightTier: 'light',
      moveSpeed: 0,
      minX: WORLD.WINCH_X + 85,
      maxX: WORLD.WINCH_X + 85,
      dir: 1,
      animPhase: 0,
      seed: 2,
      grabbed: false,
      removed: false,
    },
    {
      id: 'near_rock',
      type: 'rock_small',
      label: '小石头',
      category: 'rock',
      x: WORLD.WINCH_X + 165,
      y: 340,
      radius: 20,
      hitRadius: 18,
      value: 11,
      pullSpeed: 148,
      weightTier: 'heavy',
      moveSpeed: 0,
      minX: WORLD.WINCH_X + 165,
      maxX: WORLD.WINCH_X + 165,
      dir: 1,
      animPhase: 0,
      seed: 3,
      grabbed: false,
      removed: false,
    },
    {
      id: 'far_gold',
      type: 'gold_medium',
      label: '中金块',
      category: 'gold',
      x: 75,
      y: 660,
      radius: 28,
      hitRadius: 28,
      value: 250,
      pullSpeed: 215,
      weightTier: 'medium',
      moveSpeed: 0,
      minX: 75,
      maxX: 75,
      dir: 1,
      animPhase: 0,
      seed: 4,
      grabbed: false,
      removed: false,
    },
  ];

  engine.hook.angle = 0;
  engine.launchHook();
  for (let i = 0; i < 60; i++) {
    engine.step(0.016);
    if (engine.items[0].removed) break;
  }

  assert.equal(engine.items[0].removed, true);
  assert.equal(engine.items[1].removed, true);
  assert.equal(engine.items[2].removed, true);
  assert.equal(engine.items[3].removed, false);
});

test('moles patrol back and forth within corridor bounds, and all-clear finishes level without extra cash', () => {
  const engine = new GoldMinerEngine({ rng: () => 0.9 });
  engine.startLevel(3);
  const mole = engine.items.find((it) => it.type === 'mole');
  assert.ok(mole, 'Level 3 has a mole');
  const startX = mole.x;
  for (let i = 0; i < 180; i++) engine.step(0.03);
  assert.notEqual(mole.x, startX);
  assert.ok(mole.x >= mole.minX && mole.x <= mole.maxX);

  // Clear all collectible items with score >= goal -> ends level early without artificial bonus
  engine.score = engine.goal;
  for (const it of engine.items) {
    if (it.type !== 'tnt') it.removed = true;
  }
  engine.step(0.016);
  assert.equal(engine.mode, 'level_clear');
  assert.equal(engine.score, engine.goal);
});

test('shop offers contextual items, deducts score, applies buffs, and boosts rock/diamond values', () => {
  const nextDef = buildLevel(5);
  const offer = generateShopOffer(5, nextDef.items, () => 0.1);
  assert.ok(offer.length >= 3);
  assert.ok(offer.some((it) => it.id === 'diamond_polish'));

  const engine = new GoldMinerEngine({ rng: () => 0.1 });
  engine.startNewGame();
  engine.score = 1500;
  engine.timeLeft = 0.01;
  engine.step(0.02);
  assert.equal(engine.mode, 'level_clear');
  engine.proceedFromLevelClear();
  assert.equal(engine.mode, 'shop');

  const firstIdx = engine.shopOffer.findIndex((it) => it.price <= engine.score);
  assert.ok(firstIdx >= 0);
  const priceBefore = engine.score;
  const res = buyShopItem(engine, firstIdx);
  assert.equal(res.ok, true);
  assert.equal(engine.score, priceBefore - engine.shopOffer[firstIdx].price);

  engine.buffs.rock_book = true;
  engine.buffs.diamond_polish = true;
  assert.equal(engine.getItemEffectiveValue({ type: 'rock_large', value: 20 }), 60);
  assert.equal(engine.getItemEffectiveValue({ type: 'diamond', value: 600 }), 900);
  assert.equal(engine.getItemEffectiveValue({ type: 'mole_diamond', value: 602 }), 902);
});

test('renderer draws every item type, theme, miner mood, and FX with balanced save/restore and finite coordinates', () => {
  globalThis.window = { devicePixelRatio: 2 };
  const mock = createInstrumentedCanvasMock(390, 740);
  const renderer = new GoldMinerRenderer(mock.canvas);
  const engine = new GoldMinerEngine({ rng: () => 0.42 });
  engine.startNewGame();

  // Populate one of every single item type from ITEM_SPECS
  engine.items = Object.keys(ITEM_SPECS).map((type, i) => ({
    id: `all_${type}`,
    ...ITEM_SPECS[type],
    x: 50 + (i % 4) * 100,
    y: 230 + Math.floor(i / 4) * 110,
    moveSpeed: ITEM_SPECS[type].moveSpeed || 0,
    minX: 46,
    maxX: 404,
    dir: i % 2 === 0 ? 1 : -1,
    animPhase: i,
    seed: i + 10,
    grabbed: false,
    removed: false,
  }));

  // Trigger explosion, gold burst, sparkles, hearts, sweat, floating text, and surface pet pokes
  engine._spawnExplosion(200, 420, 110);
  engine._spawnGoldBurst(225, 130, 14);
  engine._spawnSparkles(150, 320, '#67E8F9', 10);
  engine._spawnHearts(225, 90, 6);
  engine._spawnSweatDrop();
  engine._spawnFloatingText(225, 110, '狗子私房钻 +$602', '#67E8F9', 23);
  assert.equal(engine.pokeSurface(122, 94), true, 'poking surface puppy triggers bubble');
  assert.equal(engine.pokeSurface(338, 95), true, 'poking surface Ragdoll cat triggers bubble');
  assert.equal(engine.pokeSurface(225, 68), true, 'poking boyfriend miner triggers bubble');
  assert.equal(engine.pokeSurface(225, 360), false, 'minefield tap never triggers surface poke');

  const themes = ['canyon', 'timber', 'crystal', 'volcanic'];
  const moods = ['idle', 'shooting', 'pulling_light', 'pulling_heavy', 'throwing', 'celebrate', 'shocked'];

  for (const theme of themes) {
    engine.theme = theme;
    engine.buffs.strength = theme === 'volcanic';
    for (const mood of moods) {
      engine.miner.state = mood;
      if (mood === 'throwing') {
        engine.hook.state = 'throwing_dynamite';
        engine.dynamiteFly = { progress: 0.5, duration: 0.17 };
      } else {
        engine.hook.state = 'swinging';
        engine.dynamiteFly = null;
      }
      renderer.render(engine);
      assert.equal(mock.getSaveDepth(), 0, `Unbalanced save/restore for ${theme}/${mood}`);
    }
  }
  assert.ok(mock.getDrawCalls() > 1000);
});

test('SoundManager handles every engine audio event cleanly', () => {
  const sm = new SoundManager(false);
  const noopParam = {
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  };
  sm.ctx = {
    state: 'running',
    sampleRate: 44100,
    currentTime: 0,
    destination: {},
    createOscillator: () => ({ type: 'sine', frequency: noopParam, connect() {}, start() {}, stop() {} }),
    createGain: () => ({ gain: noopParam, connect() {} }),
    createBiquadFilter: () => ({ type: 'lowpass', frequency: noopParam, connect() {} }),
    createBufferSource: () => ({ buffer: null, connect() {}, start() {}, stop() {} }),
    createBuffer: () => ({ getChannelData: () => new Float32Array(100) }),
  };
  sm._buildNoiseBuffer();

  const events = [
    { type: 'hook_launch' },
    { type: 'hook_miss' },
    { type: 'hit_gold', weightTier: 'very_heavy' },
    { type: 'hit_gold', weightTier: 'medium' },
    { type: 'hit_diamond' },
    { type: 'hit_bag' },
    { type: 'hit_rock' },
    { type: 'winch_crank', heavy: true },
    { type: 'score_collect', tier: 'diamond' },
    { type: 'score_collect', tier: 'big' },
    { type: 'score_collect', tier: 'small' },
    { type: 'bag_reward' },
    { type: 'dynamite_throw' },
    { type: 'dynamite_explode' },
    { type: 'tnt_explode' },
    { type: 'shop_buy' },
    { type: 'shop_reject' },
    { type: 'timer_tick', secondsLeft: 3 },
    { type: 'level_pass' },
    { type: 'level_fail' },
    { type: 'pet_puppy' },
    { type: 'pet_cat' },
    { type: 'pet_miner' },
  ];
  for (const e of events) {
    assert.doesNotThrow(() => sm.playEvent(e));
  }
});

test('DOM IDs, SVG icon symbols, manifest icons, and Service Worker precache files all match', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const mainJs = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8');
  const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));

  // 1. Every $('...') in main.js must exist in index.html
  const idMatches = [...mainJs.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]);
  assert.ok(idMatches.length >= 25);
  for (const id of idMatches) {
    assert.ok(
      html.includes(`id="${id}"`),
      `Missing DOM element id="${id}" in index.html`
    );
  }

  // 2. Every shop item icon symbol must exist in index.html
  for (const id of Object.keys(SHOP_ITEMS)) {
    assert.ok(
      html.includes(`id="ico-${id}"`),
      `Missing SVG symbol id="ico-${id}" in index.html`
    );
  }

  // 3. Every PRECACHE_URLS entry in sw.js must exist on disk
  const cacheBlock = swJs.match(/PRECACHE_URLS\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(cacheBlock, 'PRECACHE_URLS array present in sw.js');
  const urls = [...cacheBlock[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(urls.length >= 12);
  for (const rel of urls) {
    if (rel === './') continue;
    const full = path.join(ROOT, rel.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(full), `Missing precached file: ${rel}`);
  }

  // 4. Every manifest icon must exist on disk
  for (const icon of manifest.icons) {
    const full = path.join(ROOT, icon.src.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(full), `Missing manifest icon: ${icon.src}`);
  }
});
