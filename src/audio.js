/**
 * Zero-dependency Web Audio API cartoon sound synthesizer for Gold Miner Classic.
 * Automatically unlocks cleanly on the first iOS Safari touch gesture.
 */

export class SoundManager {
  constructor(initialMuted = false) {
    this.muted = initialMuted;
    this.ctx = null;
    this.noiseBuffer = null;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this._buildNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _buildNoiseBuffer() {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.6);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  _ready() {
    if (this.muted) return false;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state === 'suspended') return false;
    return true;
  }

  _tone(type, freqStart, freqEnd, duration, gainPeak = 0.18, delay = 0) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise(duration, filterFreq, gainPeak = 0.28, delay = 0) {
    if (!this._ready() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  playEvent(evt) {
    if (!evt || this.muted) return;

    switch (evt.type) {
      case 'hook_launch':
        this._tone('triangle', 460, 220, 0.11, 0.14);
        this._tone('square', 680, 320, 0.06, 0.05, 0.02);
        break;

      case 'hook_miss':
        this._tone('sine', 210, 120, 0.09, 0.11);
        break;

      case 'hit_gold':
        if (evt.weightTier === 'very_heavy') {
          this._tone('triangle', 520, 620, 0.16, 0.2);
          this._tone('sine', 780, 880, 0.18, 0.14, 0.04);
        } else {
          this._tone('triangle', 660, 880, 0.14, 0.18);
          this._tone('sine', 990, 1180, 0.12, 0.1, 0.03);
        }
        break;

      case 'hit_diamond':
        this._tone('sine', 1175, 1568, 0.13, 0.18);
        this._tone('triangle', 1760, 2093, 0.18, 0.14, 0.05);
        break;

      case 'hit_bag':
        this._tone('triangle', 480, 720, 0.12, 0.16);
        this._tone('sine', 640, 960, 0.12, 0.12, 0.05);
        break;

      case 'hit_rock':
        this._tone('sawtooth', 145, 72, 0.13, 0.14);
        this._noise(0.08, 420, 0.14);
        break;

      case 'winch_crank':
        this._tone(
          'square',
          evt.heavy ? 125 : 220,
          evt.heavy ? 95 : 175,
          0.035,
          evt.heavy ? 0.045 : 0.03
        );
        break;

      case 'score_collect':
        if (evt.tier === 'diamond') {
          this._tone('triangle', 784, 784, 0.09, 0.18, 0);
          this._tone('triangle', 988, 988, 0.09, 0.18, 0.07);
          this._tone('triangle', 1318, 1318, 0.12, 0.2, 0.14);
          this._tone('sine', 1568, 1568, 0.24, 0.18, 0.21);
        } else if (evt.tier === 'big') {
          this._tone('triangle', 659, 659, 0.08, 0.17, 0);
          this._tone('triangle', 880, 880, 0.09, 0.17, 0.07);
          this._tone('sine', 1046, 1046, 0.2, 0.18, 0.14);
        } else {
          this._tone('triangle', 587, 740, 0.11, 0.14);
          this._tone('sine', 880, 988, 0.11, 0.12, 0.06);
        }
        break;

      case 'bag_reward':
        this._tone('triangle', 523, 523, 0.07, 0.15, 0);
        this._tone('triangle', 659, 659, 0.07, 0.15, 0.06);
        this._tone('triangle', 784, 784, 0.08, 0.16, 0.12);
        this._tone('sine', 1046, 1318, 0.22, 0.18, 0.18);
        break;

      case 'dynamite_throw':
        this._tone('sawtooth', 520, 260, 0.14, 0.08);
        break;

      case 'dynamite_explode':
      case 'tnt_explode':
        this._noise(evt.type === 'tnt_explode' ? 0.52 : 0.36, 900, 0.36);
        this._tone('sine', 130, 32, evt.type === 'tnt_explode' ? 0.45 : 0.3, 0.28);
        this._tone('sawtooth', 95, 28, 0.26, 0.16, 0.03);
        break;

      case 'shop_buy':
        this._tone('triangle', 880, 880, 0.07, 0.16, 0);
        this._tone('sine', 1318, 1318, 0.16, 0.18, 0.06);
        break;

      case 'shop_reject':
        this._tone('sawtooth', 190, 140, 0.12, 0.1);
        break;

      case 'timer_tick':
        this._tone('triangle', evt.secondsLeft <= 3 ? 980 : 760, 520, 0.055, 0.12);
        break;

      case 'level_pass':
        this._tone('triangle', 523, 523, 0.12, 0.2, 0);
        this._tone('triangle', 659, 659, 0.12, 0.2, 0.11);
        this._tone('triangle', 784, 784, 0.14, 0.2, 0.22);
        this._tone('triangle', 1046, 1046, 0.34, 0.22, 0.34);
        break;

      case 'level_fail':
        this._tone('sawtooth', 392, 370, 0.18, 0.13, 0);
        this._tone('sawtooth', 349, 330, 0.18, 0.13, 0.18);
        this._tone('sawtooth', 311, 240, 0.42, 0.14, 0.36);
        break;

      case 'pet_puppy':
        this._tone('triangle', 540, 760, 0.08, 0.14, 0);
        this._tone('triangle', 620, 880, 0.09, 0.14, 0.09);
        break;

      case 'pet_cat':
        this._tone('sine', 660, 920, 0.11, 0.12, 0);
        this._tone('sine', 920, 560, 0.16, 0.11, 0.1);
        break;

      case 'pet_miner':
        this._tone('sine', 784, 988, 0.1, 0.12, 0);
        this._tone('sine', 1046, 1318, 0.14, 0.12, 0.07);
        break;

      default:
        break;
    }
  }
}
