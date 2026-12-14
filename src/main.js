/**
 * Application controller: binds GoldMinerEngine, GoldMinerRenderer, SoundManager,
 * iOS touch/keyboard controls, DOM HUD/overlays, local save, and PWA Service Worker.
 */

import { PHYSICS, SHOP_ITEMS, getGoalForLevel } from './constants.js';
import { GoldMinerEngine } from './engine.js';
import { GoldMinerRenderer } from './renderer.js';
import { SoundManager } from './audio.js';
import {
  clearAllData,
  clearRunState,
  loadPrefs,
  loadRunState,
  loadStats,
  savePrefs,
  saveRunState,
  saveStats,
} from './storage.js';

const $ = (id) => document.getElementById(id);

const els = {
  canvas: $('game-canvas'),
  stageWrap: $('stage-wrap'),
  hudScore: $('hud-score'),
  hudGoal: $('hud-goal'),
  hudGoalBox: $('hud-goal-box'),
  hudLevel: $('hud-level'),
  hudTime: $('hud-time'),
  hudTimeBox: $('hud-time-box'),
  hudStageName: $('hud-stage-name'),
  hudBuffs: $('hud-buffs'),
  btnSound: $('btn-sound'),
  iconSoundSvg: $('icon-sound-svg'),
  btnPause: $('btn-pause'),
  btnDynamite: $('btn-dynamite'),
  fabDynamiteCount: $('fab-dynamite-count'),
  tapHint: $('tap-hint'),

  screenTitle: $('screen-title'),
  titleRecords: $('title-records'),
  recScore: $('rec-score'),
  recLevel: $('rec-level'),
  btnResumeSave: $('btn-resume-save'),
  btnStartNew: $('btn-start-new'),
  iosInstallTip: $('ios-install-tip'),
  btnDismissTip: $('btn-dismiss-tip'),

  screenClear: $('screen-clear'),
  clearTitle: $('clear-title'),
  clearArt: $('clear-art'),
  clearCaption: $('clear-caption'),
  clearScore: $('clear-score'),
  clearGoal: $('clear-goal'),
  btnToShop: $('btn-to-shop'),

  screenShop: $('screen-shop'),
  shopSpeech: $('shop-speech'),
  shopGold: $('shop-gold'),
  shopNextInfo: $('shop-next-info'),
  shopDynamiteInfo: $('shop-dynamite-info'),
  shopList: $('shop-list'),
  btnNextLevel: $('btn-next-level'),

  screenPause: $('screen-pause'),
  pauseDesc: $('pause-desc'),
  btnResume: $('btn-resume'),
  btnRestartFromPause: $('btn-restart-from-pause'),
  btnBackTitle: $('btn-back-title'),
  btnResetData: $('btn-reset-data'),

  screenGameOver: $('screen-gameover'),
  goNewRecord: $('go-new-record'),
  goPetNote: $('go-pet-note'),
  goReason: $('go-reason'),
  goScore: $('go-score'),
  goGoal: $('go-goal'),
  goLevel: $('go-level'),
  goBest: $('go-best'),
  btnRetry: $('btn-retry'),
  btnGoTitle: $('btn-go-title'),
};

const formatMoney = (n) => `$${Math.max(0, Math.floor(n)).toLocaleString('en-US')}`;

const SHOP_GREETINGS = [
  '宝宝挑点趁手的，今天我亲自看店！',
  '挖累了吧？来看看有什么趁手道具～',
  '狗子和猫主子都在上面给你加油呢！',
  '挑好了咱就继续下一关，我陪你！',
];

const SHOP_PRAISE = {
  dynamite: '不喜欢的臭石头咱直接炸了，绝不委屈宝宝！',
  strength: '喝了这瓶大力水，大金块一秒拎起来，比我力气都大！',
  clover: '幸运草送你，我的好运也全分你一半 ♥',
  rock_book: '连石头都能卖 3 倍价，以后抓到石头也当捡漏啦！',
  diamond_polish: '游戏里钻石涨到 $900，但你在我心里无价 ♥',
};

const CLEAR_POLAROIDS = [
  {
    src: './assets/art/couple_family.jpg',
    caption: '轻松拿下！全家一起给你鼓掌 ♥',
  },
  {
    src: './assets/art/pets_meme.jpg',
    caption: '狗子激动得压在猫头上，猫：终究是我扛下了所有…',
  },
  {
    src: './assets/art/puppy_card.jpg',
    caption: '卷毛狗子发来贺电：麻麻快多挖点买肉干！',
  },
  {
    src: './assets/art/cat_card.jpg',
    caption: '布偶监工勉强点头：嗯，这波操作配得上加餐。',
  },
  {
    src: './assets/art/boyfriend_miner.jpg',
    caption: '太准啦！比钻石还闪耀的只有你 ♥',
  },
  {
    src: './assets/art/pets_meme.jpg',
    caption: '家里两位毛孩子已就位，继续冲下一关！',
  },
  {
    src: './assets/art/couple_family.jpg',
    caption: '越挖越厉害，男朋友宣布你就是矿区大老板！',
  },
];

const GAME_OVER_NOTES = [
  '狗子和猫主子已经贴贴安慰你啦，再来一局！',
  '猫主子说不是你的错，是这关石头太碍事喵～',
  '狗子叼来一颗隐形大钻安慰你，重来肯定过！',
];

const prefs = loadPrefs();
let stats = loadStats();
let hasLaunchedOnce = false;
let displayedScore = 0;
let lastRenderedBuffKey = '';
let resetConfirmArmed = false;

const sound = new SoundManager(prefs.muted);
const renderer = new GoldMinerRenderer(els.canvas);

const engine = new GoldMinerEngine({
  onEvent(evt) {
    sound.playEvent(evt);
    handleEngineEvent(evt);
  },
});

// Pre-populate Level 1 scene behind the Title Screen without creating a run save
engine.loadTitlePreview();

function handleEngineEvent(evt) {
  switch (evt.type) {
    case 'level_start':
      displayedScore = engine.score;
      saveRunState({
        level: engine.level,
        score: engine.score,
        dynamite: engine.dynamite,
        buffs: engine.buffs,
        inShop: false,
      });
      stats = saveStats({ highScore: engine.score, bestLevel: engine.level });
      syncAllUI();
      break;

    case 'score_collect':
    case 'bag_reward':
      stats = saveStats({ highScore: engine.score, bestLevel: engine.level });
      break;

    case 'level_pass':
      stats = saveStats({ highScore: engine.score, bestLevel: engine.level + 1 });
      saveRunState({
        level: engine.level,
        score: engine.score,
        dynamite: engine.dynamite,
        buffs: engine.buffs,
        inShop: true,
      });
      syncAllUI();
      break;

    case 'enter_shop':
      els.shopSpeech.textContent =
        SHOP_GREETINGS[engine.level % SHOP_GREETINGS.length];
      renderShopItems();
      syncAllUI();
      break;

    case 'shop_buy':
      els.shopSpeech.textContent =
        SHOP_PRAISE[evt.item.id] || '成交！祝宝宝下一关满载而归 ♥';
      saveRunState({
        level: engine.level,
        score: engine.score,
        dynamite: engine.dynamite,
        buffs: engine.buffs,
        inShop: true,
      });
      renderShopItems();
      syncAllUI();
      break;

    case 'shop_reject':
      els.shopSpeech.textContent =
        evt.reason === '金币不足'
          ? '乖，金币还差一丢丢，下关再抓块大金子回来买～'
          : evt.reason;
      break;

    case 'level_fail': {
      const prevHigh = stats.highScore;
      const isNewRecord = engine.score > prevHigh && engine.score > 0;
      stats = saveStats({
        highScore: engine.score,
        bestLevel: engine.level,
        incrementGames: true,
      });
      clearRunState();
      els.goNewRecord.classList.toggle('hidden', !isNewRecord);
      els.goPetNote.textContent =
        GAME_OVER_NOTES[engine.level % GAME_OVER_NOTES.length];
      const deficit = Math.max(0, engine.goal - engine.score);
      els.goReason.textContent = `距离第 ${engine.level} 关目标只差 ${formatMoney(deficit)}，下次一定轻松拿下！`;
      els.goScore.textContent = formatMoney(engine.score);
      els.goGoal.textContent = formatMoney(engine.goal);
      els.goLevel.textContent = `第 ${engine.level} 关`;
      els.goBest.textContent = formatMoney(stats.highScore);
      syncAllUI();
      break;
    }

    case 'paused':
    case 'resumed':
      syncAllUI();
      break;

    default:
      break;
  }
}

function updateSoundIcon() {
  const useEl = els.iconSoundSvg.querySelector('use');
  if (useEl) {
    useEl.setAttribute('href', sound.muted ? '#ico-sound-off' : '#ico-sound-on');
  }
  els.btnSound.setAttribute('aria-label', sound.muted ? '开启音效' : '关闭音效');
}

function syncTitleScreen() {
  const saved = loadRunState();
  if (stats.highScore > 0 || stats.bestLevel > 1) {
    els.titleRecords.classList.remove('hidden');
    els.recScore.textContent = formatMoney(stats.highScore);
    els.recLevel.textContent = `第 ${stats.bestLevel} 关`;
  } else {
    els.titleRecords.classList.add('hidden');
  }

  if (saved) {
    const label = saved.inShop
      ? `继续商店（第 ${saved.level + 1} 关前 · ${formatMoney(saved.score)}）`
      : `继续第 ${saved.level} 关（${formatMoney(saved.score)}）`;
    els.btnResumeSave.textContent = label;
    els.btnResumeSave.classList.remove('hidden');
  } else {
    els.btnResumeSave.classList.add('hidden');
  }

  // Show iOS Add-to-Home-Screen tip only on iOS Safari outside standalone mode
  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone =
    window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;
  const showTip = isIOS && !isStandalone && !loadPrefs().installTipDismissed;
  els.iosInstallTip.classList.toggle('hidden', !showTip);
}

function renderShopItems() {
  const nextLv = engine.level + 1;
  const nextGoal = getGoalForLevel(nextLv);
  els.shopGold.textContent = formatMoney(engine.score);
  els.shopNextInfo.textContent = `下一关：第 ${nextLv} 关 · 目标 ${formatMoney(nextGoal)}`;
  els.shopDynamiteInfo.textContent = `当前炸药：×${engine.dynamite}（上限 ${PHYSICS.MAX_DYNAMITE}）`;
  els.btnNextLevel.textContent = `进入第 ${nextLv} 关`;

  els.shopList.innerHTML = '';
  engine.shopOffer.forEach((item, idx) => {
    const canAfford = engine.score >= item.price;
    const dynamiteFull =
      item.id === 'dynamite' && engine.dynamite >= PHYSICS.MAX_DYNAMITE;
    const disabled = item.sold || !canAfford || dynamiteFull;

    const card = document.createElement('div');
    card.className = `shop-card${item.sold ? ' is-sold' : ''}`;
    card.setAttribute('role', 'listitem');

    let btnLabel = '购买';
    if (item.sold) btnLabel = '已购';
    else if (dynamiteFull) btnLabel = '已满';
    else if (!canAfford) btnLabel = '不足';

    card.innerHTML = `
      <svg class="shop-item-icon" aria-hidden="true"><use href="#ico-${item.id}"/></svg>
      <div class="shop-item-info">
        <div class="shop-item-head">
          <h3 class="shop-item-name">${item.name}</h3>
          <span class="shop-item-price">${formatMoney(item.price)}</span>
        </div>
        <p class="shop-item-desc">${item.description}</p>
      </div>
      <button
        type="button"
        class="shop-buy-btn${item.sold ? ' sold-btn' : ''}"
        data-idx="${idx}"
        ${disabled ? 'disabled' : ''}
      >${btnLabel}</button>
    `;

    const buyBtn = card.querySelector('.shop-buy-btn');
    buyBtn.addEventListener('click', () => {
      sound.unlock();
      engine.buyItem(idx);
    });

    els.shopList.appendChild(card);
  });
}

function renderBuffStrip() {
  const activeKey = `${engine.dynamite}|${engine.buffs.strength}|${engine.buffs.clover}|${engine.buffs.rock_book}|${engine.buffs.diamond_polish}`;
  if (activeKey === lastRenderedBuffKey) return;
  lastRenderedBuffKey = activeKey;

  const parts = [];
  parts.push(
    `<span class="buff-pill"><svg aria-hidden="true"><use href="#ico-dynamite"/></svg>×${engine.dynamite}</span>`
  );

  for (const key of ['strength', 'clover', 'rock_book', 'diamond_polish']) {
    if (engine.buffs[key]) {
      const spec = SHOP_ITEMS[key];
      parts.push(
        `<span class="buff-pill buff-active"><svg aria-hidden="true"><use href="#ico-${key}"/></svg>${spec.shortLabel}</span>`
      );
    }
  }
  els.hudBuffs.innerHTML = parts.join('');
}

function syncHudFrame() {
  // Smooth score roll-up
  if (displayedScore < engine.score) {
    const diff = engine.score - displayedScore;
    displayedScore += Math.max(1, Math.ceil(diff * 0.22));
    if (displayedScore > engine.score) displayedScore = engine.score;
  } else if (displayedScore > engine.score) {
    displayedScore = engine.score;
  }

  els.hudScore.textContent = formatMoney(displayedScore);
  els.hudGoal.textContent = formatMoney(engine.goal);
  els.hudGoalBox.classList.toggle('goal-reached', engine.score >= engine.goal);

  els.hudLevel.textContent = `第 ${engine.level} 关`;
  const sec = Math.ceil(engine.timeLeft);
  els.hudTime.textContent = `${sec}s`;
  els.hudTimeBox.classList.toggle('time-warn', engine.mode === 'playing' && sec <= 15 && sec > 10);
  els.hudTimeBox.classList.toggle('time-urgent', engine.mode === 'playing' && sec <= 10);

  els.hudStageName.textContent = engine.levelName;
  renderBuffStrip();

  // Dynamic thumb-friendly dynamite action button
  const showDyn = engine.canUseDynamite();
  els.btnDynamite.classList.toggle('hidden', !showDyn);
  if (showDyn) {
    els.fabDynamiteCount.textContent = `×${engine.dynamite}`;
  }

  // First-time tap hint
  els.tapHint.classList.toggle(
    'hidden',
    engine.mode !== 'playing' || hasLaunchedOnce
  );
}

function syncAllUI() {
  const m = engine.mode;
  els.screenTitle.classList.toggle('hidden', m !== 'title');
  els.screenClear.classList.toggle('hidden', m !== 'level_clear');
  els.screenShop.classList.toggle('hidden', m !== 'shop');
  els.screenPause.classList.toggle('hidden', m !== 'paused');
  els.screenGameOver.classList.toggle('hidden', m !== 'game_over');

  if (m === 'title') {
    syncTitleScreen();
  } else if (m === 'level_clear') {
    const card = CLEAR_POLAROIDS[(engine.level - 1) % CLEAR_POLAROIDS.length];
    els.clearTitle.textContent = `第 ${engine.level} 关 达成目标！`;
    els.clearArt.src = card.src;
    els.clearCaption.textContent = card.caption;
    els.clearScore.textContent = formatMoney(engine.score);
    els.clearGoal.textContent = formatMoney(engine.goal);
  } else if (m === 'paused') {
    resetConfirmArmed = false;
    els.btnResetData.textContent = '重置本机历史记录';
    els.btnResetData.classList.remove('confirming');
    els.pauseDesc.textContent = `第 ${engine.level} 关 · ${engine.levelName}`;
  }

  updateSoundIcon();
  syncHudFrame();
}

// ==================== Input & Gesture Bindings ====================

els.canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.unlock();
  if (engine.mode === 'playing') {
    // Allow playful tapping on surface pets/boyfriend without wasting a hook shot
    const pt = renderer.screenToWorld(e.clientX, e.clientY);
    if (engine.pokeSurface(pt.x, pt.y)) {
      return;
    }
    if (engine.launchHook()) {
      hasLaunchedOnce = true;
    }
  }
});

els.btnDynamite.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  sound.unlock();
  engine.useDynamite();
});

els.btnDynamite.addEventListener('click', (e) => {
  // Handle keyboard activation (Enter/Space) without duplicating pointerdown
  if (e.detail === 0) {
    sound.unlock();
    engine.useDynamite();
  }
});

els.btnSound.addEventListener('click', () => {
  sound.unlock();
  sound.setMuted(!sound.muted);
  savePrefs({ muted: sound.muted });
  updateSoundIcon();
});

els.btnPause.addEventListener('click', () => {
  sound.unlock();
  if (engine.mode === 'playing' || engine.mode === 'paused') {
    engine.togglePause();
  }
});

els.btnStartNew.addEventListener('click', () => {
  sound.unlock();
  hasLaunchedOnce = false;
  engine.startNewGame();
});

els.btnResumeSave.addEventListener('click', () => {
  sound.unlock();
  const saved = loadRunState();
  if (saved) {
    engine.resumeFromSave(saved);
  } else {
    engine.startNewGame();
  }
});

els.btnDismissTip.addEventListener('click', () => {
  savePrefs({ installTipDismissed: true });
  els.iosInstallTip.classList.add('hidden');
});

els.btnToShop.addEventListener('click', () => {
  sound.unlock();
  engine.proceedFromLevelClear();
});

els.btnNextLevel.addEventListener('click', () => {
  sound.unlock();
  engine.proceedFromShop();
});

els.btnResume.addEventListener('click', () => {
  sound.unlock();
  engine.togglePause();
});

els.btnRestartFromPause.addEventListener('click', () => {
  sound.unlock();
  engine.startNewGame();
});

els.btnBackTitle.addEventListener('click', () => {
  sound.unlock();
  engine.mode = 'title';
  syncAllUI();
});

els.btnResetData.addEventListener('click', () => {
  sound.unlock();
  if (!resetConfirmArmed) {
    resetConfirmArmed = true;
    els.btnResetData.textContent = '再次点击确认清空全部记录';
    els.btnResetData.classList.add('confirming');
    return;
  }
  resetConfirmArmed = false;
  clearAllData();
  stats = loadStats();
  hasLaunchedOnce = false;
  engine.loadTitlePreview();
  syncAllUI();
});

els.btnRetry.addEventListener('click', () => {
  sound.unlock();
  engine.startNewGame();
});

els.btnGoTitle.addEventListener('click', () => {
  sound.unlock();
  engine.loadTitlePreview();
  syncAllUI();
});

// Desktop / hardware keyboard support
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  sound.unlock();
  if (e.code === 'Space' || e.code === 'ArrowDown') {
    if (engine.mode === 'playing') {
      e.preventDefault();
      if (engine.launchHook()) hasLaunchedOnce = true;
    }
  } else if (e.code === 'ArrowUp' || e.code === 'KeyD') {
    if (engine.canUseDynamite()) {
      e.preventDefault();
      engine.useDynamite();
    }
  } else if (e.code === 'KeyP' || e.code === 'Escape') {
    if (engine.mode === 'playing' || engine.mode === 'paused') {
      e.preventDefault();
      engine.togglePause();
    }
  } else if (e.code === 'KeyM') {
    sound.setMuted(!sound.muted);
    savePrefs({ muted: sound.muted });
    updateSoundIcon();
  }
});

// Auto-pause & save when user switches apps or locks iPhone
document.addEventListener('visibilitychange', () => {
  if (document.hidden && engine.mode === 'playing') {
    saveRunState({
      level: engine.level,
      score: engine.score,
      dynamite: engine.dynamite,
      buffs: engine.buffs,
      inShop: false,
    });
    engine.togglePause();
  }
});

// Keep canvas razor-sharp on viewport / Safari toolbar resize
const resizeObserver = new ResizeObserver(() => renderer.resize());
resizeObserver.observe(els.stageWrap);
window.addEventListener('orientationchange', () => {
  setTimeout(() => renderer.resize(), 120);
});

// Register offline Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// ==================== Main Animation Loop ====================

let lastFrameTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  if (engine.mode === 'title') {
    // Keep title backdrop playfully alive with gentle swaying hook & moles
    engine.elapsed += dt;
    engine.hook.angle = Math.sin(engine.elapsed * 1.15) * 0.72;
    engine._syncHookTip();
  } else {
    engine.step(dt);
  }

  renderer.render(engine);
  syncHudFrame();

  requestAnimationFrame(frame);
}

syncAllUI();
requestAnimationFrame(frame);
