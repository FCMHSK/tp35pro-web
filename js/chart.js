/**
 * Theme-aware HiDPI Canvas charts for 10-band interactive PEQ curve and 5 DAC digital filters.
 * Reads computed CSS variables from :root so Light and OLED Dark modes stay crisp and native.
 */

import { BAND_LIMITS, clamp, evaluateMagnitudeDb, evaluateSingleBandDb } from './biquad.js';

const FREQ_MIN = 20;
const FREQ_MAX = 20000;
const DB_MIN = -16;
const DB_MAX = 12;
const FREQ_TICKS = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
const DB_TICKS = [-16, -12, -8, -4, 0, 4, 8, 12];

const BAND_COLORS = [
  '#0a84ff', '#32ade6', '#40c8e0', '#30d158', '#64d2ff',
  '#5e5ce6', '#bf5af2', '#ff375f', '#ff9f0a', '#ffd60a',
];

export function getBandColor(index) {
  return BAND_COLORS[index % BAND_COLORS.length];
}

function readThemePalette() {
  const cs = getComputedStyle(document.documentElement);
  const get = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
  return {
    isLight: document.documentElement.dataset.theme === 'light',
    card: get('--card', '#1c1c1e'),
    surface: get('--chart-bg', 'rgba(255,255,255,0.03)'),
    grid: get('--chart-grid', 'rgba(255,255,255,0.08)'),
    zeroLine: get('--chart-zero', 'rgba(255,255,255,0.28)'),
    border: get('--hairline', 'rgba(255,255,255,0.12)'),
    text: get('--text', '#f5f5f7'),
    muted: get('--muted', '#8e8e93'),
    blue: get('--blue', '#0a84ff'),
    cyan: get('--cyan', '#40c8e0'),
    orange: get('--orange', '#ff9f0a'),
    green: get('--green', '#30d158'),
  };
}

export class EQChart {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onChange = callbacks.onChange || (() => {});
    this.onCommit = callbacks.onCommit || (() => {});
    this.onSelectBand = callbacks.onSelectBand || (() => {});

    this.bands = [];
    this.offsetDb = 0;
    this.activeBand = 0;
    this.draggingBand = -1;
    this.hoverBand = -1;
    this.pad = { left: 38, right: 14, top: 16, bottom: 26 };
    this.width = 600;
    this.height = 230;

    this._bindEvents();
    this._resizeObserver = new ResizeObserver(() => this.resize());
    this._resizeObserver.observe(canvas.parentElement || canvas);
    this.resize();
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(240, Math.floor(rect.width));
    this.height = Math.max(190, Math.floor(rect.height || 230));
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  }

  redraw() {
    this.draw();
  }

  setState(bands, offsetDb, activeBand = this.activeBand) {
    this.bands = bands;
    this.offsetDb = offsetDb;
    this.activeBand = activeBand;
    this.draw();
  }

  _plotRect() {
    return {
      x: this.pad.left,
      y: this.pad.top,
      w: Math.max(100, this.width - this.pad.left - this.pad.right),
      h: Math.max(80, this.height - this.pad.top - this.pad.bottom),
    };
  }

  _freqToX(freq) {
    const { x, w } = this._plotRect();
    const t = Math.log10(clamp(freq, FREQ_MIN, FREQ_MAX) / FREQ_MIN) / Math.log10(FREQ_MAX / FREQ_MIN);
    return x + t * w;
  }

  _xToFreq(px) {
    const { x, w } = this._plotRect();
    const t = clamp((px - x) / w, 0, 1);
    return Math.round(FREQ_MIN * Math.pow(FREQ_MAX / FREQ_MIN, t));
  }

  _dbToY(db) {
    const { y, h } = this._plotRect();
    const t = (DB_MAX - clamp(db, DB_MIN, DB_MAX)) / (DB_MAX - DB_MIN);
    return y + t * h;
  }

  _yToDb(py) {
    const { y, h } = this._plotRect();
    const t = clamp((py - y) / h, 0, 1);
    return DB_MAX - t * (DB_MAX - DB_MIN);
  }

  _hitTest(px, py) {
    let best = -1;
    let bestDist = 20;
    for (let i = 0; i < this.bands.length; i++) {
      const b = this.bands[i];
      const bx = this._freqToX(b.freq);
      const by = this._dbToY(b.gain);
      const d = Math.hypot(px - bx, py - by);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  }

  _getPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  _bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      const pt = this._getPoint(e);
      const hit = this._hitTest(pt.x, pt.y);
      if (hit >= 0) {
        this.draggingBand = hit;
        this.activeBand = hit;
        this.onSelectBand(hit);
        this.canvas.setPointerCapture(e.pointerId);
        this.canvas.style.cursor = 'grabbing';
        this.draw();
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const pt = this._getPoint(e);
      if (this.draggingBand >= 0) {
        const freq = clamp(this._xToFreq(pt.x), BAND_LIMITS.freqMin, BAND_LIMITS.freqMax);
        const gain = Math.round(clamp(this._yToDb(pt.y), BAND_LIMITS.gainMin, BAND_LIMITS.gainMax) * 2) / 2;
        this.onChange(this.draggingBand, { freq, gain });
      } else {
        const hit = this._hitTest(pt.x, pt.y);
        if (hit !== this.hoverBand) {
          this.hoverBand = hit;
          this.canvas.style.cursor = hit >= 0 ? 'grab' : 'crosshair';
          this.draw();
        }
      }
    });

    const endDrag = (e) => {
      if (this.draggingBand >= 0) {
        const band = this.draggingBand;
        this.draggingBand = -1;
        this.canvas.style.cursor = 'grab';
        try {
          this.canvas.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        this.onCommit(band);
        this.draw();
      }
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  draw() {
    const ctx = this.ctx;
    const { x, y, w, h } = this._plotRect();
    const pal = readThemePalette();

    ctx.clearRect(0, 0, this.width, this.height);

    // Plot surface
    ctx.fillStyle = pal.surface;
    ctx.fillRect(x, y, w, h);

    // Frequency vertical grid
    ctx.font = '10.5px -apple-system, ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const f of FREQ_TICKS) {
      const fx = this._freqToX(f);
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(fx, y);
      ctx.lineTo(fx, y + h);
      ctx.stroke();

      ctx.fillStyle = pal.muted;
      const label = f >= 1000 ? `${f / 1000}k` : `${f}`;
      ctx.fillText(label, fx, y + h + 7);
    }

    // dB horizontal grid
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const db of DB_TICKS) {
      const dy = this._dbToY(db);
      ctx.strokeStyle = db === 0 ? pal.zeroLine : pal.grid;
      ctx.lineWidth = db === 0 ? 1.1 : 1;
      ctx.beginPath();
      ctx.moveTo(x, dy);
      ctx.lineTo(x + w, dy);
      ctx.stroke();

      ctx.fillStyle = db === 0 ? pal.text : pal.muted;
      ctx.fillText(db > 0 ? `+${db}` : `${db}`, x - 6, dy);
    }

    // Outer hairline frame
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);

    if (!this.bands.length) return;

    const steps = 220;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const f = FREQ_MIN * Math.pow(FREQ_MAX / FREQ_MIN, t);
      const db = evaluateMagnitudeDb(this.bands, this.offsetDb, f);
      pts.push({ px: x + t * w, py: this._dbToY(db), f });
    }

    // Active band dashed response curve
    const focusIdx = this.draggingBand >= 0 ? this.draggingBand : this.hoverBand >= 0 ? this.hoverBand : this.activeBand;
    if (focusIdx >= 0 && focusIdx < this.bands.length) {
      const b = this.bands[focusIdx];
      const color = getBandColor(focusIdx);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = color;
      ctx.globalAlpha = pal.isLight ? 0.72 : 0.65;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const px = pts[i].px;
        const db = evaluateSingleBandDb(b, pts[i].f);
        const py = this._dbToY(db);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Composite curve fill & stroke
    const zeroY = this._dbToY(this.offsetDb);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    ctx.beginPath();
    ctx.moveTo(pts[0].px, zeroY);
    for (const p of pts) ctx.lineTo(p.px, p.py);
    ctx.lineTo(pts[pts.length - 1].px, zeroY);
    ctx.closePath();

    const fill = ctx.createLinearGradient(0, y, 0, y + h);
    if (pal.isLight) {
      fill.addColorStop(0, 'rgba(0, 122, 255, 0.24)');
      fill.addColorStop(1, 'rgba(0, 122, 255, 0.02)');
    } else {
      fill.addColorStop(0, 'rgba(64, 200, 224, 0.28)');
      fill.addColorStop(1, 'rgba(10, 132, 255, 0.02)');
    }
    ctx.fillStyle = fill;
    ctx.fill();

    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.px, p.py) : ctx.lineTo(p.px, p.py)));
    ctx.strokeStyle = pal.isLight ? pal.blue : pal.cyan;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    // Preamp reference dashed line
    if (this.offsetDb !== 0) {
      const py = this._dbToY(this.offsetDb);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = pal.orange;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py);
      ctx.stroke();
      ctx.restore();
    }

    // Draggable band nodes
    for (let i = 0; i < this.bands.length; i++) {
      const b = this.bands[i];
      const bx = this._freqToX(b.freq);
      const by = this._dbToY(b.gain);
      const isFocused = i === focusIdx;
      const color = getBandColor(i);
      const r = isFocused ? 11.5 : 8.5;

      ctx.save();
      if (isFocused) {
        ctx.beginPath();
        ctx.arc(bx, by, r + 4, 0, Math.PI * 2);
        ctx.fillStyle = pal.isLight ? 'rgba(0,122,255,0.16)' : 'rgba(64,200,224,0.22)';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fillStyle = isFocused ? color : pal.card;
      ctx.fill();
      ctx.lineWidth = isFocused ? 2.2 : 1.9;
      ctx.strokeStyle = isFocused ? (pal.isLight ? '#ffffff' : '#f5f5f7') : color;
      ctx.stroke();

      ctx.font = '700 9.5px -apple-system, ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = isFocused ? '#ffffff' : pal.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), bx, by + 0.5);
      ctx.restore();
    }
  }
}

export class DACFilterChart {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.filterCode = 1;
    this.labels = { rolloff: '频响滚降', nyquist: '0.5 fs', impulse: '脉冲响应', time: 't' };
    this.width = 500;
    this.height = 148;
    this._resizeObserver = new ResizeObserver(() => this.resize());
    this._resizeObserver.observe(canvas.parentElement || canvas);
    this.resize();
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(240, Math.floor(rect.width));
    this.height = Math.max(132, Math.floor(rect.height || 148));
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  }

  redraw() {
    this.draw();
  }

  setLabels(labels) {
    this.labels = { ...this.labels, ...labels };
    this.draw();
  }

  setFilter(code) {
    this.filterCode = code;
    this.draw();
  }

  _rolloffDb(code, normFreq) {
    switch (code) {
      case 1:
        if (normFreq < 0.85) return 0;
        return -90 / (1 + Math.exp(-(normFreq - 0.98) * 32));
      case 2:
        if (normFreq < 0.88) return 0;
        return -96 / (1 + Math.exp(-(normFreq - 0.99) * 38));
      case 3:
        return -72 / (1 + Math.exp(-(normFreq - 0.92) * 10));
      case 4:
        return -78 / (1 + Math.exp(-(normFreq - 0.95) * 12));
      case 5:
      default: {
        const x = Math.max(0.001, normFreq * Math.PI * 0.5);
        const sinc = Math.abs(Math.sin(x) / x);
        return Math.max(-40, 20 * Math.log10(sinc) * 2.2);
      }
    }
  }

  _impulseSample(code, t) {
    if (code === 5) {
      return t >= -0.05 && t <= 0.35 ? 1 - Math.abs(t - 0.15) * 0.2 : 0;
    }
    const isLinear = code === 2 || code === 4;
    const isFast = code === 1 || code === 2;
    const freq = isFast ? 14 : 7;
    const decay = isFast ? 2.4 : 4.2;

    if (isLinear) {
      const env = Math.exp(-Math.abs(t) * decay);
      const x = t * freq;
      return env * (Math.abs(x) < 1e-4 ? 1 : Math.sin(x) / x);
    }
    if (t < -0.06) return 0;
    const s = (t + 0.06) * freq * 1.1;
    const env = Math.exp(-Math.max(0, t + 0.06) * decay * 1.05);
    return env * (Math.abs(s) < 1e-4 ? 1 : Math.sin(s) / s);
  }

  draw() {
    const ctx = this.ctx;
    const pal = readThemePalette();
    ctx.clearRect(0, 0, this.width, this.height);

    const side = 12;
    const gap = 14;
    const halfW = (this.width - side * 2 - gap) / 2;
    const top = 22;
    const h = this.height - 40;

    this._drawPanel(
      ctx, pal, side, top, halfW, h,
      this.labels.rolloff, this.labels.nyquist,
      (u) => 1 - clamp((0 - this._rolloffDb(this.filterCode, u * 1.3)) / 100, 0, 1),
      pal.isLight ? pal.blue : pal.cyan,
      false
    );

    this._drawPanel(
      ctx, pal, side + halfW + gap, top, halfW, h,
      this.labels.impulse, this.labels.time,
      (u) => 0.25 + this._impulseSample(this.filterCode, u * 2 - 1) * 0.65,
      pal.orange,
      true
    );
  }

  _drawPanel(ctx, pal, x, y, w, h, title, xLabel, fn, color, baseline) {
    ctx.fillStyle = pal.surface;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);

    ctx.font = '600 10.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif';
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(title, x + 2, y - 5);

    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(xLabel, x + w / 2, y + h + 4);

    if (baseline) {
      const by = y + h * 0.75;
      ctx.strokeStyle = pal.grid;
      ctx.beginPath();
      ctx.moveTo(x, by);
      ctx.lineTo(x + w, by);
      ctx.stroke();
    } else {
      const nx = x + (1 / 1.3) * w;
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = pal.zeroLine;
      ctx.beginPath();
      ctx.moveTo(nx, y);
      ctx.lineTo(nx, y + h);
      ctx.stroke();
      ctx.restore();
    }

    ctx.beginPath();
    const steps = 120;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const v = clamp(fn(u), -0.15, 1.02);
      const px = x + u * w;
      const py = y + h - v * h;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}
