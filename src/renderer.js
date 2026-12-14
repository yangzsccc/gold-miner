/**
 * Crisp HD Canvas 2D Cartoon Renderer for Gold Miner Classic.
 * Renders full-bleed sky & underground earth strata (zero black bars on any iPhone),
 * classic wooden mine deck, animated bearded miner, articulated claw, all classic
 * treasures/moles/TNT, particles, shockwaves, and floating popups.
 */

import { WORLD } from './constants.js';

const THEMES = {
  canyon: {
    skyTop: '#F9C462',
    skyMid: '#ED9B44',
    skyBot: '#DA7432',
    mesaFar: '#C86D36',
    mesaNear: '#9D4D24',
    soilTop: '#9D5D33',
    soilMid: '#774020',
    soilDeep: '#532914',
    soilAbyss: '#34180B',
    strataLight: 'rgba(222, 154, 96, 0.16)',
    strataDark: 'rgba(34, 14, 6, 0.22)',
  },
  timber: {
    skyTop: '#F2B963',
    skyMid: '#DD883C',
    skyBot: '#B85D2B',
    mesaFar: '#A55129',
    mesaNear: '#7D3A1C',
    soilTop: '#8F5632',
    soilMid: '#683A1E',
    soilDeep: '#482513',
    soilAbyss: '#2C150A',
    strataLight: 'rgba(205, 146, 94, 0.15)',
    strataDark: 'rgba(28, 12, 5, 0.24)',
  },
  crystal: {
    skyTop: '#EAB476',
    skyMid: '#CB7E57',
    skyBot: '#945247',
    mesaFar: '#7E4643',
    mesaNear: '#5B3135',
    soilTop: '#7B503D',
    soilMid: '#58362D',
    soilDeep: '#3C2323',
    soilAbyss: '#231317',
    strataLight: 'rgba(147, 197, 253, 0.1)',
    strataDark: 'rgba(22, 10, 16, 0.26)',
  },
  volcanic: {
    skyTop: '#F39C4F',
    skyMid: '#D96436',
    skyBot: '#9D3B26',
    mesaFar: '#853122',
    mesaNear: '#5C2017',
    soilTop: '#7E4328',
    soilMid: '#582918',
    soilDeep: '#3A190F',
    soilAbyss: '#220D08',
    strataLight: 'rgba(251, 146, 60, 0.12)',
    strataDark: 'rgba(24, 6, 4, 0.28)',
  },
};

const INK = '#2B1508';

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class GoldMinerRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (this.ctx && typeof this.ctx.roundRect !== 'function') {
      this.ctx.roundRect = function roundRectFallback(x, y, w, h, r = 0) {
        const rad = Math.min(Number(r) || 0, Math.abs(w) / 2, Math.abs(h) / 2);
        this.moveTo(x + rad, y);
        this.arcTo(x + w, y, x + w, y + h, rad);
        this.arcTo(x + w, y + h, x, y + h, rad);
        this.arcTo(x, y + h, x, y, rad);
        this.arcTo(x, y, x + w, y, rad);
        this.closePath();
      };
    }
    this.dpr = 1;
    this.viewW = WORLD.WIDTH;
    this.viewH = WORLD.HEIGHT;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.pebbles = this._generatePebbles();
    this.resize();
  }

  _generatePebbles() {
    const rng = seededRand(424242);
    const list = [];
    for (let i = 0; i < 95; i++) {
      list.push({
        x: rng() * WORLD.WIDTH,
        y: WORLD.GROUND_Y + 18 + rng() * (WORLD.HEIGHT - WORLD.GROUND_Y - 24),
        rx: 2 + rng() * 5.5,
        ry: 1.4 + rng() * 3.2,
        rot: rng() * Math.PI,
        light: rng() > 0.55,
      });
    }
    return list;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.viewW = rect.width;
    this.viewH = rect.height;

    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);

    this.scale = Math.min(rect.width / WORLD.WIDTH, rect.height / WORLD.HEIGHT);
    this.offsetX = (rect.width - WORLD.WIDTH * this.scale) / 2;
    this.offsetY = Math.max(0, (rect.height - WORLD.HEIGHT * this.scale) * 0.25);
  }

  render(engine) {
    const ctx = this.ctx;
    if (!ctx) return;

    const palette = THEMES[engine.theme] || THEMES.canyon;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Apply subtle screen shake
    const shakeX =
      engine.shake > 0 ? (Math.sin(engine.elapsed * 95) * engine.shake * 0.65) : 0;
    const shakeY =
      engine.shake > 0 ? (Math.cos(engine.elapsed * 112) * engine.shake * 0.65) : 0;

    // 1. Full-bleed sky + underground backdrop across entire canvas viewport
    this._drawFullBleedBackdrop(ctx, palette, shakeY);

    // Enter logical world coordinates (450 x 760)
    ctx.save();
    ctx.translate(this.offsetX + shakeX, this.offsetY + shakeY);
    ctx.scale(this.scale, this.scale);

    // 2. Canyon clouds, mesas, timber side walls, underground texture
    this._drawSkyDetails(ctx, palette, engine.elapsed);
    this._drawUndergroundTexture(ctx, palette);
    this._drawMineTimberFrame(ctx);

    // 3. Prospector miner & winch assembly on surface deck
    this._drawMinerAndWinch(ctx, engine);

    // 4. Buried & moving items (draw ungrabbed first)
    for (const item of engine.items) {
      if (item.removed || item.grabbed) continue;
      this._drawItem(ctx, item, engine.elapsed);
    }

    // 5. Rope, claw, caught item, and flying dynamite
    this._drawRopeAndClaw(ctx, engine);

    // 6. Shockwaves, particles, and floating popups
    this._drawShockwaves(ctx, engine.shockwaves);
    this._drawParticles(ctx, engine.particles);
    this._drawFloatingTexts(ctx, engine.floatingTexts);

    ctx.restore();
    ctx.restore();
  }

  _drawFullBleedBackdrop(ctx, palette, shakeY) {
    const groundScreenY = this.offsetY + WORLD.GROUND_Y * this.scale + shakeY;

    // Sky gradient covering top full bleed
    const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(10, groundScreenY));
    skyGrad.addColorStop(0, palette.skyTop);
    skyGrad.addColorStop(0.58, palette.skyMid);
    skyGrad.addColorStop(1, palette.skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.viewW, Math.max(0, groundScreenY + 2));

    // Underground soil gradient covering bottom full bleed
    const soilGrad = ctx.createLinearGradient(0, groundScreenY, 0, this.viewH);
    soilGrad.addColorStop(0, palette.soilTop);
    soilGrad.addColorStop(0.32, palette.soilMid);
    soilGrad.addColorStop(0.72, palette.soilDeep);
    soilGrad.addColorStop(1, palette.soilAbyss);
    ctx.fillStyle = soilGrad;
    ctx.fillRect(0, groundScreenY, this.viewW, this.viewH - groundScreenY + 4);
  }

  _drawSkyDetails(ctx, palette, elapsed) {
    // Warm sun glow behind miner
    const sunGrad = ctx.createRadialGradient(225, 108, 10, 225, 108, 175);
    sunGrad.addColorStop(0, 'rgba(255, 246, 200, 0.55)');
    sunGrad.addColorStop(0.55, 'rgba(253, 211, 128, 0.16)');
    sunGrad.addColorStop(1, 'rgba(253, 211, 128, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(-120, -40, WORLD.WIDTH + 240, WORLD.GROUND_Y + 45);

    // Slowly drifting cartoon clouds
    const drift = (elapsed * 4.5) % (WORLD.WIDTH + 160);
    this._drawCloud(ctx, ((drift + 40) % (WORLD.WIDTH + 140)) - 70, 32, 0.85);
    this._drawCloud(ctx, ((drift * 0.65 + 290) % (WORLD.WIDTH + 140)) - 70, 50, 0.68);

    // Far desert canyon mesas
    ctx.fillStyle = palette.mesaFar;
    ctx.beginPath();
    ctx.moveTo(-120, WORLD.GROUND_Y);
    ctx.lineTo(-40, 86);
    ctx.lineTo(28, 86);
    ctx.lineTo(54, 100);
    ctx.lineTo(128, 92);
    ctx.lineTo(158, 104);
    ctx.lineTo(295, 104);
    ctx.lineTo(334, 84);
    ctx.lineTo(412, 84);
    ctx.lineTo(445, 98);
    ctx.lineTo(WORLD.WIDTH + 120, WORLD.GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Near darker desert ridge
    ctx.fillStyle = palette.mesaNear;
    ctx.beginPath();
    ctx.moveTo(-120, WORLD.GROUND_Y);
    ctx.lineTo(12, 98);
    ctx.lineTo(86, 106);
    ctx.lineTo(165, 111);
    ctx.lineTo(318, 107);
    ctx.lineTo(395, 96);
    ctx.lineTo(WORLD.WIDTH + 120, WORLD.GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  _drawCloud(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(255, 247, 224, 0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.arc(17, -4, 19, 0, Math.PI * 2);
    ctx.arc(36, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawUndergroundTexture(ctx, palette) {
    // Organic geological strata bands
    const bands = [
      { y: 175, h: 52, amp: 8, color: palette.strataLight },
      { y: 285, h: 64, amp: 11, color: palette.strataDark },
      { y: 410, h: 56, amp: 9, color: palette.strataLight },
      { y: 535, h: 68, amp: 12, color: palette.strataDark },
      { y: 655, h: 58, amp: 8, color: palette.strataLight },
    ];

    for (const b of bands) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.moveTo(-100, b.y);
      for (let x = -100; x <= WORLD.WIDTH + 100; x += 65) {
        const wy = b.y + Math.sin(x * 0.018 + b.y) * b.amp;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(WORLD.WIDTH + 100, b.y + b.h);
      for (let x = WORLD.WIDTH + 100; x >= -100; x -= 65) {
        const wy = b.y + b.h + Math.cos(x * 0.016 + b.y) * b.amp;
        ctx.lineTo(x, wy);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Subtle embedded soil pebbles for depth
    for (const p of this.pebbles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.light
        ? 'rgba(235, 185, 135, 0.14)'
        : 'rgba(26, 11, 5, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Warm subterranean top shadow right below timber deck
    const topShadow = ctx.createLinearGradient(0, WORLD.GROUND_Y, 0, WORLD.GROUND_Y + 34);
    topShadow.addColorStop(0, 'rgba(20, 8, 2, 0.48)');
    topShadow.addColorStop(1, 'rgba(20, 8, 2, 0)');
    ctx.fillStyle = topShadow;
    ctx.fillRect(-100, WORLD.GROUND_Y, WORLD.WIDTH + 200, 34);
  }

  _drawMineTimberFrame(ctx) {
    // Left and right wooden mine shaft pillars
    const drawPost = (x) => {
      const grad = ctx.createLinearGradient(x, 0, x + 13, 0);
      grad.addColorStop(0, '#5E3217');
      grad.addColorStop(0.45, '#864B24');
      grad.addColorStop(1, '#3D1E0C');
      ctx.fillStyle = grad;
      ctx.fillRect(x, WORLD.GROUND_Y + 4, 13, WORLD.HEIGHT - WORLD.GROUND_Y + 60);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, WORLD.GROUND_Y + 4, 13, WORLD.HEIGHT - WORLD.GROUND_Y + 60);

      // Horizontal timber braces & iron bolts
      for (let by = 185; by < WORLD.HEIGHT; by += 115) {
        ctx.fillStyle = '#4B250F';
        ctx.fillRect(x - 1, by, 15, 10);
        ctx.strokeRect(x - 1, by, 15, 10);
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(x + 6.5, by + 5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawPost(0);
    drawPost(WORLD.WIDTH - 13);

    // Surface wooden deck plank spanning horizontally
    const plankY = WORLD.GROUND_Y - 7;
    const plankGrad = ctx.createLinearGradient(0, plankY, 0, plankY + 15);
    plankGrad.addColorStop(0, '#A5612F');
    plankGrad.addColorStop(0.5, '#7D441E');
    plankGrad.addColorStop(1, '#4E270E');
    ctx.fillStyle = plankGrad;
    ctx.fillRect(-100, plankY, WORLD.WIDTH + 200, 15);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-100, plankY);
    ctx.lineTo(WORLD.WIDTH + 100, plankY);
    ctx.moveTo(-100, plankY + 15);
    ctx.lineTo(WORLD.WIDTH + 100, plankY + 15);
    ctx.stroke();

    // Plank seam lines & brass nails
    ctx.lineWidth = 1.4;
    for (let x = 22; x < WORLD.WIDTH; x += 68) {
      ctx.beginPath();
      ctx.moveTo(x, plankY);
      ctx.lineTo(x, plankY + 15);
      ctx.stroke();
      ctx.fillStyle = '#D4A359';
      ctx.beginPath();
      ctx.arc(x + 8, plankY + 7.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Small decorative wooden ore cart on the left surface
    this._drawMineCart(ctx, 64, plankY);

    // Small lantern on the right timber post
    this._drawLantern(ctx, 388, plankY);
  }

  _drawMineCart(ctx, x, deckY) {
    ctx.save();
    ctx.translate(x, deckY);

    // Tiny golden ore heap peeking out of cart
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-8, -22, 8, Math.PI, 0);
    ctx.arc(4, -24, 9, Math.PI, 0);
    ctx.arc(14, -21, 7, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cart trapezoidal wooden/iron body
    ctx.fillStyle = '#6B3E26';
    ctx.beginPath();
    ctx.moveTo(-22, -22);
    ctx.lineTo(24, -22);
    ctx.lineTo(18, -5);
    ctx.lineTo(-16, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Iron rim
    ctx.fillStyle = '#475569';
    ctx.fillRect(-23, -24, 48, 4.5);
    ctx.strokeRect(-23, -24, 48, 4.5);

    // Wheels
    for (const wx of [-11, 13]) {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(wx, -4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(wx, -4, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawLantern(ctx, x, deckY) {
    ctx.save();
    ctx.translate(x, deckY);

    // Wooden post
    ctx.fillStyle = '#6E3C1D';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillRect(-3, -38, 6, 38);
    ctx.strokeRect(-3, -38, 6, 38);
    ctx.fillRect(-16, -38, 18, 5);
    ctx.strokeRect(-16, -38, 18, 5);

    // Lantern warm glow
    const glow = ctx.createRadialGradient(-12, -23, 2, -12, -23, 24);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.7)');
    glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-12, -23, 24, 0, Math.PI * 2);
    ctx.fill();

    // Lantern cage
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-17, -29, 10, 12);
    ctx.strokeRect(-17, -29, 10, 12);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-19, -32, 14, 3.5);
    ctx.fillRect(-18, -17, 12, 3);
    ctx.restore();
  }

  _drawMinerAndWinch(ctx, engine) {
    const cx = WORLD.WINCH_X;
    const deckY = WORLD.GROUND_Y - 7;
    const m = engine.miner;
    const t = engine.elapsed;

    ctx.save();
    ctx.translate(cx, deckY);

    // Golden aura when Strength Drink buff is active!
    if (engine.buffs.strength) {
      const pulse = 1 + Math.sin(t * 7) * 0.08;
      const aura = ctx.createRadialGradient(0, -34, 8, 0, -34, 52 * pulse);
      aura.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
      aura.addColorStop(0.65, 'rgba(249, 115, 22, 0.22)');
      aura.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -34, 52 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Slight body vibration when pulling heavy weight
    const strainX = m.state === 'pulling_heavy' ? Math.sin(t * 48) * 1.6 : 0;
    const bobY =
      m.state === 'celebrate'
        ? -Math.abs(Math.sin(t * 14)) * 7
        : m.state === 'pulling_heavy'
          ? Math.sin(t * 12) * 1.4
          : Math.sin(t * 3.2) * 1.1;

    ctx.save();
    ctx.translate(strainX, bobY);

    // --- Miner Body (Red Flannel + Blue Denim Overalls) ---
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;

    // Shoulders / Red Flannel Shirt
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.roundRect(-24, -44, 48, 30, 12);
    ctx.fill();
    ctx.stroke();

    // Blue Denim Overalls front
    ctx.fillStyle = '#2563EB';
    ctx.beginPath();
    ctx.roundRect(-16, -38, 32, 24, 6);
    ctx.fill();
    ctx.stroke();

    // Brass overall buttons
    ctx.fillStyle = '#FACC15';
    for (const bx of [-10, 10]) {
      ctx.beginPath();
      ctx.arc(bx, -33, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Left arm resting on frame / celebrating
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    if (m.state === 'celebrate') {
      ctx.roundRect(-34, -64, 12, 26, 6);
    } else if (m.state === 'throwing') {
      ctx.roundRect(-35, -62, 12, 24, 6);
    } else {
      ctx.roundRect(-30, -37, 11, 22, 5);
    }
    ctx.fill();
    ctx.stroke();

    // --- Miner Head ---
    // Ears
    ctx.fillStyle = '#FDBA8C';
    ctx.beginPath();
    ctx.arc(-18, -55, 5, 0, Math.PI * 2);
    ctx.arc(18, -55, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Face
    ctx.fillStyle = '#FECDAA';
    ctx.beginPath();
    ctx.arc(0, -56, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rosy cheeks (deeper red when straining heavy)
    ctx.fillStyle = m.state === 'pulling_heavy' ? 'rgba(239, 68, 68, 0.55)' : 'rgba(248, 113, 113, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-10, -51, 4.2, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(10, -51, 4.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bushy Classic White Prospector Beard & Mustache
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.moveTo(-17, -50);
    ctx.quadraticCurveTo(-19, -34, 0, -31);
    ctx.quadraticCurveTo(19, -34, 17, -50);
    ctx.quadraticCurveTo(8, -46, 0, -48);
    ctx.quadraticCurveTo(-8, -46, -17, -50);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Mouth / Expression
    if (m.state === 'celebrate') {
      ctx.fillStyle = '#991B1B';
      ctx.beginPath();
      ctx.arc(0, -45, 5.5, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    } else if (m.state === 'shocked') {
      ctx.fillStyle = '#7F1D1D';
      ctx.beginPath();
      ctx.ellipse(0, -44, 4.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (m.state === 'pulling_heavy') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-6, -47, 12, 5, 2);
      ctx.fill();
      ctx.stroke();
    }

    // Mustache wings
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.ellipse(-6.5, -49.5, 7.5, 3.6, -0.18, 0, Math.PI * 2);
    ctx.ellipse(6.5, -49.5, 7.5, 3.6, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bulbous friendly nose
    ctx.fillStyle = '#F59E7A';
    ctx.beginPath();
    ctx.arc(0, -54, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes (vary by expression)
    if (m.state === 'celebrate') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      for (const ex of [-6.5, 6.5]) {
        ctx.beginPath();
        ctx.arc(ex, -59, 3.6, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    } else if (m.state === 'pulling_heavy') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      // Squinting > < eyes
      ctx.beginPath();
      ctx.moveTo(-10, -61);
      ctx.lineTo(-4.5, -58.5);
      ctx.lineTo(-10, -56);
      ctx.moveTo(10, -61);
      ctx.lineTo(4.5, -58.5);
      ctx.lineTo(10, -56);
      ctx.stroke();
    } else {
      const lookX = Math.sin(engine.hook.angle) * 1.6;
      const eyeR = m.state === 'shocked' ? 4 : 3;
      for (const ex of [-6.5, 6.5]) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex, -59.5, eyeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ex + lookX, -59.2, m.state === 'shocked' ? 1.5 : 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
      // Expressive bushy white eyebrows
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-11, -64.5);
      ctx.lineTo(-3, -64);
      ctx.moveTo(3, -64);
      ctx.lineTo(11, -64.5);
      ctx.stroke();
    }

    // --- Iconic Classic Wide-Brimmed Prospector Hat ---
    const hatLift = m.state === 'celebrate' ? -5 : m.state === 'shocked' ? -4 : 0;
    ctx.save();
    ctx.translate(0, hatLift);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;

    // Crown
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.moveTo(-16, -68);
    ctx.quadraticCurveTo(-15, -88, 0, -86);
    ctx.quadraticCurveTo(15, -88, 16, -68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red/gold hat band
    ctx.fillStyle = '#B91C1C';
    ctx.fillRect(-15, -73, 30, 5);
    ctx.strokeRect(-15, -73, 30, 5);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-3.5, -73.5, 7, 6);
    ctx.strokeRect(-3.5, -73.5, 7, 6);

    // Wide floppy brim
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.ellipse(0, -68, 28, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore(); // end miner bob/strain

    // --- Wooden Winch Stand & Rotating Crank (foreground over deck) ---
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;

    // A-frame wooden mounts
    ctx.fillStyle = '#6B3A1B';
    ctx.beginPath();
    ctx.roundRect(-32, -20, 12, 22, 3);
    ctx.roundRect(20, -20, 12, 22, 3);
    ctx.fill();
    ctx.stroke();

    // Brass central spool drum
    const drumGrad = ctx.createLinearGradient(-20, -18, 20, -2);
    drumGrad.addColorStop(0, '#F59E0B');
    drumGrad.addColorStop(0.5, '#FDE047');
    drumGrad.addColorStop(1, '#B45309');
    ctx.fillStyle = drumGrad;
    ctx.beginPath();
    ctx.roundRect(-20, -18, 40, 16, 4);
    ctx.fill();
    ctx.stroke();

    // Wound rope ridges on drum
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.5;
    for (let rx = -14; rx <= 14; rx += 5.5) {
      ctx.beginPath();
      ctx.moveTo(rx, -17);
      ctx.lineTo(rx, -3);
      ctx.stroke();
    }

    // Rotating hand crank on the right side
    const crankX = 33;
    const crankY = -11;
    const handleX = crankX + Math.cos(m.crankAngle) * 12;
    const handleY = crankY + Math.sin(m.crankAngle) * 12;

    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(crankX, crankY);
    ctx.lineTo(handleX, handleY);
    ctx.stroke();

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(crankX, crankY);
    ctx.lineTo(handleX, handleY);
    ctx.stroke();

    // Wooden handle knob
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(handleX, handleY, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pulley wheel directly below deck center (at y = +7 -> WORLD.WINCH_Y = 114)
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0, 7, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 7, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawRopeAndClaw(ctx, engine) {
    const h = engine.hook;
    const ox = WORLD.WINCH_X;
    const oy = WORLD.WINCH_Y;

    // Subtle short aim alignment tick while swinging (clean portrait aid)
    if (engine.mode === 'playing' && h.state === 'swinging') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 245, 200, 0.32)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(h.x + Math.sin(h.angle) * 14, h.y + Math.cos(h.angle) * 14);
      ctx.lineTo(h.x + Math.sin(h.angle) * 68, h.y + Math.cos(h.angle) * 68);
      ctx.stroke();
      ctx.restore();
    }

    // Rope cable (dark outline + metallic inner strand)
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(h.x, h.y);
    ctx.stroke();

    ctx.strokeStyle = engine.buffs.strength ? '#FDE047' : '#D6C7B2';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(h.x, h.y);
    ctx.stroke();
    ctx.restore();

    // Draw caught item right inside the claw jaws
    if (h.caughtItem && !h.caughtItem.removed) {
      this._drawItem(ctx, h.caughtItem, engine.elapsed);
    }

    // Articulated Twin-Prong Grapple Claw
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(-h.angle);

    // Claw collar
    ctx.fillStyle = '#64748B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spread angle opens when swinging/extending, clamps when holding
    const spread = 0.25 + h.clawOpen * 0.42;

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(-spread);
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(13, 12);
      ctx.lineTo(8, 24);
      ctx.lineTo(3, 18);
      ctx.lineTo(7, 13);
      ctx.lineTo(-2, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Center golden rivet
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Flying dynamite stick sliding down the rope!
    if (engine.dynamiteFly && h.state === 'throwing_dynamite') {
      const p = Math.min(1, engine.dynamiteFly.progress);
      const dx = ox + (h.x - ox) * p;
      const dy = oy + (h.y - oy) * p;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(-h.angle + p * 8);
      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillRect(-5, -12, 10, 24);
      ctx.strokeRect(-5, -12, 10, 24);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-5, -4, 10, 3);
      ctx.fillRect(-5, 4, 10, 3);
      // Burning fuse spark
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0, -16, 4.5 + Math.sin(engine.elapsed * 60) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawItem(ctx, item, elapsed) {
    ctx.save();
    ctx.translate(item.x, item.y);

    switch (item.type) {
      case 'gold_tiny':
      case 'gold_small':
      case 'gold_medium':
      case 'gold_large':
        this._drawGoldNugget(ctx, item, elapsed);
        break;
      case 'rock_small':
      case 'rock_large':
        this._drawRock(ctx, item);
        break;
      case 'diamond':
        this._drawDiamond(ctx, item.radius, elapsed + item.animPhase);
        break;
      case 'bag':
        this._drawMysteryBag(ctx, item, elapsed);
        break;
      case 'tnt':
        this._drawTntBarrel(ctx, item, elapsed);
        break;
      case 'mole':
      case 'mole_diamond':
        this._drawMole(ctx, item, elapsed);
        break;
      case 'bone':
        this._drawBone(ctx, item);
        break;
      case 'skull':
        this._drawSkull(ctx, item);
        break;
      default:
        break;
    }

    ctx.restore();
  }

  _drawGoldNugget(ctx, item, elapsed) {
    const r = item.radius;
    const rng = seededRand(item.seed);
    const pts = [];
    const count = 9;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const jitter = 0.82 + rng() * 0.28;
      pts.push({ x: Math.cos(a) * r * jitter, y: Math.sin(a) * r * jitter * 0.88 });
    }

    // Soft buried shadow
    ctx.fillStyle = 'rgba(20, 8, 2, 0.28)';
    ctx.beginPath();
    ctx.ellipse(2, r * 0.35, r * 0.92, r * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    // Nugget metallic body
    const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.1, 0, 0, r * 1.08);
    grad.addColorStop(0, '#FFFBEB');
    grad.addColorStop(0.28, '#FDE047');
    grad.addColorStop(0.68, '#F59E0B');
    grad.addColorStop(1, '#B45309');

    ctx.fillStyle = grad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bright facet
    ctx.fillStyle = 'rgba(255, 251, 220, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.25, -r * 0.24, r * 0.34, r * 0.2, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Subtle dark crease for chunky nugget look
    ctx.strokeStyle = 'rgba(146, 64, 14, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, r * 0.28);
    ctx.lineTo(r * 0.28, r * 0.08);
    ctx.stroke();

    // Periodic sparkle glint
    const glintWave = Math.sin(elapsed * 2.6 + item.animPhase * 2);
    if (glintWave > 0.82) {
      const s = ((glintWave - 0.82) / 0.18) * (r * 0.36 + 3);
      this._drawStarGlint(ctx, -r * 0.32, -r * 0.34, s, '#FFFFFF');
    }
  }

  _drawRock(ctx, item) {
    const r = item.radius;
    const rng = seededRand(item.seed + 77);
    const pts = [];
    const count = 8;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const jitter = 0.8 + rng() * 0.26;
      pts.push({ x: Math.cos(a) * r * jitter, y: Math.sin(a) * r * jitter * 0.9 });
    }

    // Shadow
    ctx.fillStyle = 'rgba(18, 9, 4, 0.3)';
    ctx.beginPath();
    ctx.ellipse(2, r * 0.35, r * 0.9, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.1, 0, 0, r * 1.1);
    grad.addColorStop(0, '#CBD5E1');
    grad.addColorStop(0.45, '#78716C');
    grad.addColorStop(1, '#44403C');

    ctx.fillStyle = grad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'bevel';
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Chiseled rock cracks
    ctx.strokeStyle = 'rgba(41, 37, 36, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.1);
    ctx.lineTo(0, r * 0.08);
    ctx.lineTo(r * 0.25, -r * 0.14);
    ctx.moveTo(0, r * 0.08);
    ctx.lineTo(r * 0.12, r * 0.35);
    ctx.stroke();
  }

  _drawDiamond(ctx, r, phase) {
    // Subtle cyan halo
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.75);
    glow.addColorStop(0, 'rgba(103, 232, 249, 0.5)');
    glow.addColorStop(1, 'rgba(103, 232, 249, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.lineJoin = 'round';

    // Classic brilliant-cut silhouette
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -r * 0.72);
    ctx.lineTo(r * 0.62, -r * 0.72);
    ctx.lineTo(r * 1.05, -r * 0.15);
    ctx.lineTo(0, r * 1.05);
    ctx.lineTo(-r * 1.05, -r * 0.15);
    ctx.closePath();

    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, '#F0F9FF');
    grad.addColorStop(0.4, '#38BDF8');
    grad.addColorStop(1, '#0284C7');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.stroke();

    // Inner crystal facets
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -r * 0.72);
    ctx.lineTo(r * 0.62, -r * 0.72);
    ctx.lineTo(r * 0.38, -r * 0.15);
    ctx.lineTo(-r * 0.38, -r * 0.15);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(12, 74, 110, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-r * 1.05, -r * 0.15);
    ctx.lineTo(r * 1.05, -r * 0.15);
    ctx.moveTo(-r * 0.38, -r * 0.15);
    ctx.lineTo(0, r * 1.05);
    ctx.lineTo(r * 0.38, -r * 0.15);
    ctx.stroke();

    // Pulsing star twinkle
    const pulse = 0.55 + 0.45 * Math.sin(phase * 4.5);
    this._drawStarGlint(ctx, -r * 0.45, -r * 0.52, 4 + pulse * 4.5, '#FFFFFF');
  }

  _drawMysteryBag(ctx, item, elapsed) {
    const r = item.radius;
    const tilt = Math.sin(elapsed * 2.2 + item.animPhase) * 0.05;
    ctx.save();
    ctx.rotate(tilt);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;

    // Gathered sack ears at top
    ctx.fillStyle = '#D99B52';
    ctx.beginPath();
    ctx.moveTo(-7, -r * 0.55);
    ctx.lineTo(-11, -r * 1.08);
    ctx.lineTo(0, -r * 0.82);
    ctx.lineTo(11, -r * 1.08);
    ctx.lineTo(7, -r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Plump sack body
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.1, 2, 0, r * 0.1, r * 1.05);
    grad.addColorStop(0, '#F3C88B');
    grad.addColorStop(0.65, '#C8843F');
    grad.addColorStop(1, '#8C521F');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.16, r * 0.92, r * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Red tie ribbon
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.roundRect(-9, -r * 0.66, 18, 6.5, 3);
    ctx.fill();
    ctx.stroke();

    // Classic bold '?' emblem
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = '#5C240A';
    ctx.lineWidth = 3;
    ctx.font = '900 21px "Arial Rounded MT Bold", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('?', 0, r * 0.22);
    ctx.fillText('?', 0, r * 0.22);

    ctx.restore();
  }

  _drawTntBarrel(ctx, item, elapsed) {
    const r = item.radius;
    const w = r * 1.65;
    const h = r * 1.95;

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;

    // Barrel body
    const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    grad.addColorStop(0, '#991B1B');
    grad.addColorStop(0.32, '#EF4444');
    grad.addColorStop(0.7, '#DC2626');
    grad.addColorStop(1, '#7F1D1D');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 8);
    ctx.fill();
    ctx.stroke();

    // Iron bands
    ctx.fillStyle = '#334155';
    ctx.fillRect(-w / 2 - 1, -h / 2 + 4, w + 2, 5.5);
    ctx.strokeRect(-w / 2 - 1, -h / 2 + 4, w + 2, 5.5);
    ctx.fillRect(-w / 2 - 1, h / 2 - 9.5, w + 2, 5.5);
    ctx.strokeRect(-w / 2 - 1, h / 2 - 9.5, w + 2, 5.5);

    // Cream TNT label strip
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(-w / 2 + 2, -9, w - 4, 18);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-w / 2 + 2, -9, w - 4, 18);

    ctx.fillStyle = '#7F1D1D';
    ctx.font = '900 12.5px "Arial Rounded MT Bold", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TNT', 0, 0.5);

    // Subtle warning ember pulse at top
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 7 + item.animPhase);
    ctx.fillStyle = `rgba(254, 240, 138, ${0.45 + pulse * 0.55})`;
    ctx.beginPath();
    ctx.arc(0, -h / 2 - 2, 3.2 + pulse * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawMole(ctx, item, elapsed) {
    const dir = item.dir || 1;
    const bounce = Math.abs(Math.sin(item.animPhase)) * 3.5;
    const pawKick = Math.sin(item.animPhase * 1.6) * 4;

    ctx.save();
    ctx.translate(0, -bounce);
    ctx.scale(dir, 1);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;

    // Cute scurrying feet
    ctx.fillStyle = '#F9A8D4';
    ctx.beginPath();
    ctx.ellipse(-9 + pawKick, 13, 5.5, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(9 - pawKick, 13, 5.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Plump brown mole body
    const bodyGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, 20);
    bodyGrad.addColorStop(0, '#B47B56');
    bodyGrad.addColorStop(0.7, '#7C4A2D');
    bodyGrad.addColorStop(1, '#522E1A');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 1, 18, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Lighter belly patch
    ctx.fillStyle = '#D9B296';
    ctx.beginPath();
    ctx.ellipse(2, 5, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tiny round ear
    ctx.fillStyle = '#7C4A2D';
    ctx.beginPath();
    ctx.arc(-5, -10, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute pink snout
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(17, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bright eye
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(9, -4, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(10.2, -4, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Tiny buck tooth
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(11.5, 4, 3.5, 3.5);
    ctx.strokeRect(11.5, 4, 3.5, 3.5);

    // Diamond Mole carries a gleaming diamond on its nose/head!
    if (item.type === 'mole_diamond') {
      ctx.save();
      ctx.translate(15, -11);
      this._drawDiamond(ctx, 8.5, elapsed + item.animPhase);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawBone(ctx, item) {
    ctx.save();
    ctx.rotate((item.seed % 100) / 100 - 0.5);
    ctx.fillStyle = '#F5F0E6';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;

    ctx.beginPath();
    ctx.roundRect(-14, -4.5, 28, 9, 4);
    ctx.fill();
    ctx.stroke();

    for (const [bx, by] of [
      [-14, -4],
      [-14, 4],
      [14, -4],
      [14, 4],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Fill inner bridge cleanly over strokes
    ctx.fillRect(-13, -3.5, 26, 7);
    ctx.restore();
  }

  _drawSkull(ctx, item) {
    ctx.save();
    ctx.rotate(((item.seed % 60) - 30) * 0.008);
    ctx.fillStyle = '#F5F0E6';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;

    // Cranium + jaw
    ctx.beginPath();
    ctx.arc(0, -3, 14, Math.PI * 0.85, Math.PI * 2.15);
    ctx.lineTo(8, 13);
    ctx.lineTo(-8, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Eye sockets & nose
    ctx.fillStyle = '#2B1508';
    ctx.beginPath();
    ctx.arc(-5.5, -2, 3.4, 0, Math.PI * 2);
    ctx.arc(5.5, -2, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(-2.3, 6);
    ctx.lineTo(2.3, 6);
    ctx.closePath();
    ctx.fill();

    // Teeth lines
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    for (const tx of [-4, 0, 4]) {
      ctx.beginPath();
      ctx.moveTo(tx, 9);
      ctx.lineTo(tx, 13);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawStarGlint(ctx, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
      ctx.lineTo(
        Math.cos(a + Math.PI / 4) * size * 0.28,
        Math.sin(a + Math.PI / 4) * size * 0.28
      );
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawShockwaves(ctx, shockwaves) {
    for (const sw of shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.85})`;
      ctx.lineWidth = 6 * alpha + 1.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawParticles(ctx, particles) {
    for (const p of particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;

      if (p.kind === 'spark') {
        this._drawStarGlint(ctx, p.x, p.y, p.size * 1.6, p.color);
      } else if (p.kind === 'coin') {
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size, p.size * 0.75, p.life * 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'sweat') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (p.kind === 'smoke' ? 1.35 - alpha * 0.35 : 0.4 + alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawFloatingTexts(ctx, texts) {
    for (const ft of texts) {
      const t = 1 - ft.life / ft.maxLife;
      const alpha = t < 0.72 ? 1 : Math.max(0, (1 - t) / 0.28);
      const popScale = t < 0.14 ? 0.7 + (t / 0.14) * 0.42 : 1.0 + Math.max(0, 0.12 - (t - 0.14) * 0.5);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ft.x, ft.y);
      ctx.scale(popScale, popScale);
      ctx.font = `900 ${ft.size}px "Arial Rounded MT Bold", "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = INK;
      ctx.lineJoin = 'round';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
  }
}
