/* ────────────────  音效管理器 (SoundManager) ────────────────
 * 基于 Web Audio API 程序化合成音效，无需外部音频文件。
 * 所有声音在首次用户交互后才初始化 AudioContext，遵循浏览器自动播放策略。
 */

const AudioContext = window.AudioContext || window.webkitAudioContext;

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ready = false;
    this.volume = 0.5;

    // 节流时间戳，避免高频触发导致声音混乱
    this._lastImpactTime = 0;
    this._lastDripTime = 0;
  }

  /* 初始化音频上下文（需在用户交互后调用） */
  boot() {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this.ready = true;
  }

  /* 恢复上下文（浏览器可能将其挂起） */
  resume() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  /* ───── 内部工具 ───── */

  /** 正弦/方波等音色短促音效 */
  tone(freq, type, duration, when, { gain = 0.1, fade = true } = {}) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    const g = this.ctx.createGain();
    osc.connect(g);
    g.connect(this.master);
    osc.frequency.setValueAtTime(freq, when);
    if (fade) {
      g.gain.setValueAtTime(gain, when);
      g.gain.exponentialRampToValueAtTime(Math.max(gain * 0.01, 0.001), when + duration);
    } else {
      g.gain.setValueAtTime(gain, when);
      g.gain.setValueAtTime(0, when + duration);
    }
    osc.start(when);
    osc.stop(when + duration);
    return { osc, gain: g };
  }

  /** 白噪声爆破（可选低通滤波） */
  noise(duration, when, { gain = 0.1, lowpass = false } = {}) {
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    let node = source;
    if (lowpass) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 350;
      source.connect(filter);
      node = filter;
    }
    node.connect(g);
    g.connect(this.master);
    source.start(when);
    source.stop(when + duration);
  }

  /* ───── 游戏音效 ───── */

  /** 爆破音：低频隆隆 + 白噪声爆破 */
  playExplosion() {
    if (!this.ctx) return;
    this.resume();
    const now = this.ctx.currentTime;

    // 低频滑音（爆炸底噪）
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const f = this.ctx.createGain();
    osc.connect(f);
    f.connect(this.master);
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.35);
    f.gain.setValueAtTime(0.45, now);
    f.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
    osc.start(now);
    osc.stop(now + 0.35);

    // 白噪声爆破
    this.noise(0.25, now, { gain: 0.28, lowpass: true });

    // 高频咔哒点缀
    this.tone(1600, 'square', 0.04, now + 0.02, { gain: 0.18, fade: true });
  }

  /** 方块破碎音：短促噪声 + 高频滑音 */
  playBlockBreak() {
    if (!this.ctx) return;
    this.resume();
    const now = this.ctx.currentTime;
    this.noise(0.1, now, { gain: 0.14 });
    this.tone(700, 'square', 0.09, now, { gain: 0.18, fade: true });
  }

  /** 物理碰撞音：根据冲量大小决定音调与音量（冲量越大越低沉、越响） */
  playImpact(impulse) {
    if (!this.ctx) return;
    this.resume();
    const now = this.ctx.currentTime;
    if (now - this._lastImpactTime < 0.05) return; // 节流
    this._lastImpactTime = now;

    const imp = Math.min(Math.max(impulse, 0.1), 12);
    // 冲量大 → 频率低；冲量小 → 频率高
    const freq = 450 + Math.pow(12 / imp, 0.75) * 320;
    const gain = Math.min(0.04 + imp * 0.045, 0.6);
    const dur = 0.04 + imp * 0.012;

    this.tone(freq, 'square', dur, now, { gain, fade: true });
    if (imp > 4) {
      // 大冲量额外叠加一声闷响
      this.tone(120, 'sine', 0.12, now + 0.02, { gain: 0.25, fade: true });
    }
  }

  /** 水滴音：液体粒子落地 */
  playWaterDrip() {
    if (!this.ctx) return;
    this.resume();
    const now = this.ctx.currentTime;
    if (now - this._lastDripTime < 0.12) return; // 节流
    this._lastDripTime = now;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const g = this.ctx.createGain();
    osc.connect(g);
    g.connect(this.master);
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.14);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  /** 水花音：小鸟被液体淹没 */
  playWaterSplash() {
    if (!this.ctx) return;
    this.resume();
    const now = this.ctx.currentTime;
    this.noise(0.3, now, { gain: 0.22, lowpass: true });
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const g = this.ctx.createGain();
    osc.connect(g);
    g.connect(this.master);
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.22);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  /** 通关胜利音：上行琶音 */
  playWin() {
    if (!this.ctx) return;
    this.resume();
    const now = this.ctx.currentTime;
    const notes = [523, 659, 784, 1046]; // C5 E5 G5 C6
    notes.forEach((f, i) => {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const g = this.ctx.createGain();
      osc.connect(g);
      g.connect(this.master);
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.004, t + 0.45);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  /** 失败音：低沉下滑 */
  playLose() {
    if (!this.ctx) return;
    this.resume();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const g = this.ctx.createGain();
    osc.connect(g);
    g.connect(this.master);
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.7);
    g.gain.setValueAtTime(0.3, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.start(now);
    osc.stop(now + 0.7);
  }
}

export const sound = new SoundManager();