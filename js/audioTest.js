/**
 * Pure Web Audio API test signal generator, local audio player, and MIC L/R level monitor.
 * Zero external audio files or CDN dependencies.
 */

export class TestSignalPlayer {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sourceNode = null;
    this.activeType = null;
    this.volume = 0.25;
    this.loopTimer = null;

    // Local audio element for user-selected MP3/WAV/FLAC files
    this.audioEl = new Audio();
    this.audioEl.loop = true;
    this.audioEl.volume = 0.4;
    this.fileUrl = null;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, Number(v)));
    if (this.masterGain) this.masterGain.gain.value = this.volume;
    this.audioEl.volume = Math.min(1, this.volume * 1.2);
  }

  setLoop(loop) {
    this.audioEl.loop = Boolean(loop);
  }

  stop() {
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.stop?.();
        this.sourceNode.disconnect();
      } catch {
        // ignore
      }
      this.sourceNode = null;
    }
    this.audioEl.pause();
    this.activeType = null;
  }

  play(type) {
    const wasSame = this.activeType === type;
    this.stop();
    if (wasSame) return null;

    if (type === 'file') {
      if (!this.fileUrl) return null;
      this.audioEl.play().catch(() => {});
      this.activeType = 'file';
      return 'file';
    }

    this._ensureContext();
    const sr = this.ctx.sampleRate;

    if (type === 'pink' || type === 'white') {
      const len = sr * 3;
      const buf = this.ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const out = buf.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          if (type === 'white') {
            out[i] = w * 0.4;
          } else {
            b0 = 0.99886 * b0 + w * 0.0555179;
            b1 = 0.99332 * b1 + w * 0.0750759;
            b2 = 0.96900 * b2 + w * 0.1538520;
            b3 = 0.86650 * b3 + w * 0.3104856;
            b4 = 0.55000 * b4 + w * 0.5329522;
            b5 = -0.7616 * b5 - w * 0.0168980;
            out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.08;
            b6 = w * 0.115926;
          }
        }
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(this.masterGain);
      src.start();
      this.sourceNode = src;
    } else if (type === 'sine1k') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 1000;
      osc.connect(this.masterGain);
      osc.start();
      this.sourceNode = osc;
    } else if (type === 'sweep') {
      const playSweep = () => {
        if (!this.ctx || this.activeType !== 'sweep') return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const now = this.ctx.currentTime;
        osc.frequency.setValueAtTime(20, now);
        osc.frequency.exponentialRampToValueAtTime(20000, now + 5.5);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.6, now + 0.15);
        g.gain.setValueAtTime(0.6, now + 5.3);
        g.gain.linearRampToValueAtTime(0.001, now + 5.5);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 5.55);
        this.sourceNode = osc;
      };
      this.activeType = 'sweep';
      playSweep();
      this.loopTimer = setInterval(playSweep, 6000);
      return 'sweep';
    } else if (type === 'lr') {
      let side = -1;
      const ping = () => {
        if (!this.ctx || this.activeType !== 'lr') return;
        const osc = this.ctx.createOscillator();
        const pan = this.ctx.createStereoPanner();
        const g = this.ctx.createGain();
        const now = this.ctx.currentTime;
        osc.type = 'triangle';
        osc.frequency.value = side < 0 ? 520 : 780;
        pan.pan.value = side;
        side = -side;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.7, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.connect(g);
        g.connect(pan);
        pan.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.48);
        this.sourceNode = osc;
      };
      this.activeType = 'lr';
      ping();
      this.loopTimer = setInterval(ping, 900);
      return 'lr';
    }

    this.activeType = type;
    return type;
  }

  loadFile(file) {
    if (this.fileUrl) {
      URL.revokeObjectURL(this.fileUrl);
    }
    this.fileUrl = URL.createObjectURL(file);
    this.audioEl.src = this.fileUrl;
    return file.name;
  }
}

export class MicMonitor {
  constructor(onLevel) {
    this.onLevel = onLevel;
    this.stream = null;
    this.ctx = null;
    this.rafId = null;
    this.running = false;
  }

  async start() {
    if (this.running) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    const src = ctx.createMediaStreamSource(stream);
    const splitter = ctx.createChannelSplitter(2);
    const analyserL = ctx.createAnalyser();
    const analyserR = ctx.createAnalyser();
    analyserL.fftSize = 256;
    analyserR.fftSize = 256;

    src.connect(splitter);
    splitter.connect(analyserL, 0);
    splitter.connect(analyserR, Math.min(1, src.channelCount - 1));

    const dataL = new Uint8Array(analyserL.frequencyBinCount);
    const dataR = new Uint8Array(analyserR.frequencyBinCount);

    this.stream = stream;
    this.ctx = ctx;
    this.running = true;

    const rms = (arr) => {
      let sum = 0;
      for (let i = 0; i < arr.length; i++) {
        const v = (arr[i] - 128) / 128;
        sum += v * v;
      }
      return Math.min(1, Math.sqrt(sum / arr.length) * 2.8);
    };

    const tick = () => {
      if (!this.running) return;
      analyserL.getByteTimeDomainData(dataL);
      analyserR.getByteTimeDomainData(dataR);
      this.onLevel(rms(dataL), rms(dataR));
      this.rafId = requestAnimationFrame(tick);
    };
    tick();
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.onLevel(0, 0);
  }
}
