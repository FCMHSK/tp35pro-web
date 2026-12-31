/**
 * EPZ TP35 Pro (TTGK / WalkPlay CB chipset) WebHID Protocol & Transport.
 * Report ID: 0x4B (75), Usage Page: 0xFF01, VID: 0x3302, PID: 0x43E6.
 */

import { BAND_LIMITS, FILTER_TYPE_NAMES, clamp, packBiquadBytes, sanitizeBand } from './biquad.js';

export const DEVICE_VID = 0x3302;
export const DEVICE_PID = 0x43e6;
export const REPORT_ID = 0x4b; // 75
export const USAGE_PAGE = 0xff01;
export const BAND_COUNT = 10;

export const DAC_FILTERS = Object.freeze([
  { code: 1, key: 'FAST-LL', zh: '快速低延迟', en: 'Fast Low-Latency', descZh: '声音暖厚有力，适合人声与慢节奏音乐', descEn: 'Warm and full-bodied, great for vocals and relaxed tracks' },
  { code: 2, key: 'FAST-PC', zh: '快速相位补偿', en: 'Fast Phase-Comp', descZh: '还原自然，适合节奏紧凑、动态鲜明的曲目', descEn: 'Natural transient response for tight, energetic music' },
  { code: 3, key: 'SLOW-LL', zh: '慢速低延迟', en: 'Slow Low-Latency', descZh: '增强声场与细节层次，适合交响与现场', descEn: 'Enhances soundstage and micro-details, ideal for orchestral' },
  { code: 4, key: 'SLOW-PC', zh: '慢速相位补偿', en: 'Slow Phase-Comp', descZh: '通透自然，高保真监听风格', descEn: 'Clear and transparent monitoring-style presentation' },
  { code: 5, key: 'NON OS', zh: '无过采样 (NOS)', en: 'Non-Oversampling', descZh: '模拟直出味，保留原始信号特征', descEn: 'Preserves raw signal characteristics with minimal ringing' },
]);

/* -------------------- Pure Packet Builders -------------------- */

export function buildReadVersion() {
  return new Uint8Array([0x80, 0x0c]);
}

export function buildReadEqTagId() {
  return new Uint8Array([0x80, 0x09, 0x00]);
}

export function buildReadMicOffset() {
  return new Uint8Array([0x80, 0x02, 0x00]);
}

export function buildReadEqOffset() {
  return new Uint8Array([0x80, 0x03, 0x02, 0x00, 0x00]);
}

export function buildReadDacFilter() {
  return new Uint8Array([0x80, 0x11]);
}

export function buildReadDacWorkMode() {
  return new Uint8Array([0x80, 0x1d]);
}

export function buildReadOutputGain() {
  return new Uint8Array([0x80, 0x19]);
}

export function buildReadBalance() {
  return [
    new Uint8Array([0x80, 0x16, 0x02, 0x00, 0x00]),
    new Uint8Array([0x80, 0x16, 0x02, 0x01, 0x00]),
  ];
}

/**
 * Build the exact 36-byte WalkPlay CB PEQ band write packet.
 */
export function buildEqBandPacket(bandIndex, band, offsetDb = 0, tagId = 100) {
  const idx = clamp(Math.floor(bandIndex), 0, BAND_COUNT - 1);
  const clean = sanitizeBand(band);
  const biquadBytes = packBiquadBytes(clean.filterType, clean.freq, clean.q, clean.gain);

  const packet = new Uint8Array(36);
  packet[0] = 0x01; // Write header
  packet[1] = 0x09; // EQ Band command
  packet[2] = 4 + biquadBytes.length; // 24 (0x18)
  packet[3] = 0x00;
  packet[4] = idx & 0xff;
  packet[5] = 0x00;
  packet[6] = 0x00;

  for (let i = 0; i < 20; i++) {
    packet[7 + i] = biquadBytes[i];
  }

  const qFixed = Math.round(256 * clean.q); // Q8.8 unsigned
  const gainFixed = Math.round(256 * clean.gain); // Q8.8 signed
  const offInt8 = Math.round(clamp(offsetDb, BAND_LIMITS.offsetMin, BAND_LIMITS.offsetMax)) & 0xff;

  packet[27] = clean.freq & 0xff;
  packet[28] = (clean.freq >> 8) & 0xff;
  packet[29] = qFixed & 0xff;
  packet[30] = (qFixed >> 8) & 0xff;
  packet[31] = gainFixed & 0xff;
  packet[32] = (gainFixed >> 8) & 0xff;
  packet[33] = clean.filterType & 0xff;
  packet[34] = offInt8;
  packet[35] = tagId & 0xff;

  return packet;
}

export function buildSetEqOffset(offsetDb) {
  const val = Math.round(clamp(offsetDb, BAND_LIMITS.offsetMin, BAND_LIMITS.offsetMax));
  return new Uint8Array([0x01, 0x03, 0x02, 0x00, val & 0xff]);
}

export function buildCommitRam() {
  return new Uint8Array([0x01, 0x0a, 0x04, 0x00, 0x00, 0xff, 0xff]);
}

export function buildCommitFlash() {
  return new Uint8Array([0x01, 0x01, 0x00]);
}

export function buildSetDacFilter(code) {
  const c = Math.round(clamp(code, 1, 5));
  return new Uint8Array([0x01, 0x11, 0x01, c]);
}

/**
 * mode: 0 = Class-H, 1 = Class-AB
 */
export function buildSetDacWorkMode(mode) {
  return new Uint8Array([0x01, 0x1d, 0x01, mode ? 1 : 0]);
}

/**
 * high: false = Low gain (0), true = High gain (1)
 */
export function buildSetOutputGain(high) {
  return new Uint8Array([0x01, 0x19, 0x01, high ? 1 : 0]);
}

/**
 * val in [-15, +15]: negative = louder Left (attenuate Right), positive = louder Right (attenuate Left).
 */
export function buildSetChannelBalance(val) {
  const v = Math.round(clamp(val, -15, 15));
  if (v < 0) {
    const l = -v;
    return [
      new Uint8Array([0x01, 0x16, 0x04, 0x01, 0x00, (-l) & 0xff, 0x00]),
      new Uint8Array([0x01, 0x16, 0x04, 0x00, 0x00, 0x00, 0x00]),
    ];
  }
  if (v > 0) {
    const r = v;
    return [
      new Uint8Array([0x01, 0x16, 0x04, 0x01, 0x00, 0x00, 0x00]),
      new Uint8Array([0x01, 0x16, 0x04, 0x00, 0x00, (-r) & 0xff, 0x00]),
    ];
  }
  return [
    new Uint8Array([0x01, 0x16, 0x04, 0x00, 0x01, 0x00, 0x00]),
    new Uint8Array([0x01, 0x16, 0x04, 0x00, 0x00, 0x00, 0x00]),
  ];
}

export function buildSetMicOffset(val) {
  const v = Math.round(clamp(val, -15, 15));
  return new Uint8Array([0x01, 0x02, 0x02, 0x80, v & 0xff]);
}

export function buildHardwareResetAuxPackets() {
  return [
    new Uint8Array([0x01, 0x05, 0x01]),
    new Uint8Array([0x01, 0x05, 0x02]),
    new Uint8Array([0x01, 0x05, 0x03]),
    new Uint8Array([0x01, 0x05, 0x04]),
    new Uint8Array([0x01, 0x17, 0x00]),
  ];
}

/* -------------------- Response Parser -------------------- */

export function parseInputReport(data) {
  const e = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (e.length < 2) return { type: 'unknown', raw: e };

  const cmd = e[1];
  switch (cmd) {
    case 0x0c: { // 12 - Firmware version
      let version = '';
      for (let i = 3; i <= 5 && i < e.length; i++) {
        if (e[i] <= 0) break;
        version += String.fromCharCode(e[i]);
      }
      return { type: 'version', version: version || '?' };
    }

    case 0x09: { // 9 - EQ Tag ID
      const tagId = e.length > 35 ? e[35] : 0;
      return { type: 'eqTagId', tagId };
    }

    case 0x02: { // 2 - EQ Offset quirk response
      const raw = e.length > 4 ? e[4] : 0;
      const offset = raw > 127 ? raw - 256 : raw;
      return { type: 'eqOffset', offset, raw };
    }

    case 0x03: { // 3 - MIC Offset quirk response
      const raw = e.length > 4 ? e[4] : 0;
      const offset = raw > 127 ? raw - 256 : raw;
      return { type: 'micOffset', offset, raw };
    }

    case 0x11: { // 17 - DAC digital filter
      const code = e.length > 3 ? e[3] : 1;
      return { type: 'dacFilter', code, index: Math.max(0, code - 1) };
    }

    case 0x1d: { // 29 - DAC working mode
      const mode = e.length > 3 ? e[3] : 1;
      return { type: 'dacWorkMode', mode: mode ? 1 : 0 };
    }

    case 0x19: { // 25 - Output gain mode
      const raw = e.length > 3 ? e[3] : 0;
      return { type: 'outputGain', high: raw === 1 };
    }

    case 0x16: { // 22 - Channel balance
      const channel = e.length > 3 ? e[3] : 0;
      let r = e.length > 5 ? e[5] : 0;
      if (r !== 0) r = 256 - r;
      const value = channel === 0 ? r : -r;
      return { type: 'balance', channel, value, rawAtten: r };
    }

    default:
      return { type: 'unknown', cmd, raw: e };
  }
}

/* -------------------- Formatting Helpers -------------------- */

export function formatHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
}

export function describePacket(bytes, direction = 'TX') {
  if (!bytes || bytes.length < 2) return '';
  const hdr = bytes[0];
  const cmd = bytes[1];
  const isRead = direction === 'TX' && hdr === 0x80;

  if (cmd === 0x0c) return isRead ? '读取固件版本' : '固件版本应答';
  if (cmd === 0x09) {
    if (isRead) return '读取当前 EQ Tag ID';
    if (direction === 'TX' && bytes.length >= 36) {
      const idx = bytes[4] + 1;
      const freq = bytes[27] | (bytes[28] << 8);
      const qRaw = bytes[29] | (bytes[30] << 8);
      let gRaw = bytes[31] | (bytes[32] << 8);
      if (gRaw > 32767) gRaw -= 65536;
      const fName = FILTER_TYPE_NAMES[bytes[33]] || bytes[33];
      const tag = bytes[35];
      return `写入 Band #${idx} (${fName} ${freq}Hz Q=${(qRaw / 256).toFixed(2)} G=${(gRaw / 256).toFixed(1)}dB tag=${tag})`;
    }
    return `EQ Tag ID 应答 (tag=${bytes[35] ?? '?'})`;
  }
  if (cmd === 0x0a) return '应用 EQ 到 RAM 内存';
  if (cmd === 0x01) return '提交保存到 Flash (断电保存)';
  if (cmd === 0x03) {
    if (isRead) return '读取 EQ Pre-Gain 音量';
    if (direction === 'TX') {
      const v = bytes[4] > 127 ? bytes[4] - 256 : bytes[4];
      return `设置 EQ Pre-Gain: ${v >= 0 ? '+' : ''}${v} dB`;
    }
    const v = bytes[4] > 127 ? bytes[4] - 256 : bytes[4];
    return `MIC Offset 应答 (0x03 quirk): ${v}`;
  }
  if (cmd === 0x02) {
    if (isRead) return '读取 MIC 增益偏置';
    if (direction === 'TX') {
      const v = bytes[4] > 127 ? bytes[4] - 256 : bytes[4];
      return `设置 MIC Offset: ${v >= 0 ? '+' : ''}${v}`;
    }
    const v = bytes[4] > 127 ? bytes[4] - 256 : bytes[4];
    return `EQ Offset 应答 (0x02 quirk): ${v} dB`;
  }
  if (cmd === 0x11) {
    if (isRead) return '读取 DAC 数字滤波器';
    const f = DAC_FILTERS.find((x) => x.code === bytes[3]);
    return `${direction === 'TX' ? '设置' : '响应'} DAC 滤波器: ${f ? f.key : bytes[3]}`;
  }
  if (cmd === 0x1d) {
    if (isRead) return '读取 DAC 工作模式';
    return `${direction === 'TX' ? '设置' : '响应'} DAC 模式: ${bytes[3] ? 'Class-AB' : 'Class-H'}`;
  }
  if (cmd === 0x19) {
    if (isRead) return '读取输出增益模式';
    return `${direction === 'TX' ? '设置' : '响应'} 输出增益: ${bytes[3] ? 'High' : 'Low'}`;
  }
  if (cmd === 0x16) {
    if (isRead) return `读取声道平衡 (ch=${bytes[3]})`;
    return `${direction === 'TX' ? '设置' : '响应'} 声道平衡 (ch=${bytes[3]}, atten=${bytes[5] === 0 ? 0 : 256 - bytes[5]}dB)`;
  }
  if (cmd === 0x05) return `硬件重置子指令 #${bytes[2]}`;
  if (cmd === 0x17) return '硬件重置完成指令';
  return `CMD 0x${cmd.toString(16).toUpperCase().padStart(2, '0')}`;
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* -------------------- WebHID & Demo Transport Controller -------------------- */

export class TP35ProController {
  constructor() {
    this.device = null;
    this.mode = 'disconnected'; // 'disconnected' | 'hid' | 'demo'
    this.listeners = new Map();
    this._queue = Promise.resolve();
    this._onInputReportBound = (e) => this._handleInputReport(e);
    this._onDisconnectBound = (e) => this._handleDisconnect(e);

    // Virtual state for Demo Mode
    this._demoState = {
      version: '1.5',
      tagId: 3, // HiFi Music
      eqOffset: 0,
      micOffset: 7,
      dacFilter: 1, // FAST-LL
      dacWorkMode: 1, // Class-AB
      outputGainHigh: false, // Low
      balance: 0, // Centered
    };

    if (typeof navigator !== 'undefined' && navigator.hid) {
      navigator.hid.addEventListener('disconnect', this._onDisconnectBound);
    }
  }

  static isWebHIDSupported() {
    return typeof navigator !== 'undefined' && !!navigator.hid;
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(fn);
    return () => this.listeners.get(event)?.delete(fn);
  }

  _emit(event, payload) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(payload);
      } catch (err) {
        console.error('[TP35ProController listener error]', err);
      }
    }
  }

  _log(direction, bytes, note) {
    this._emit('log', {
      time: new Date(),
      direction,
      reportId: REPORT_ID,
      hex: formatHex(bytes),
      note: note || describePacket(bytes, direction),
    });
  }

  _enqueue(task) {
    const next = this._queue.then(task, task);
    this._queue = next.catch(() => {});
    return next;
  }

  async tryAutoReconnect() {
    if (!TP35ProController.isWebHIDSupported() || this.mode !== 'disconnected') return false;
    try {
      const devices = await navigator.hid.getDevices();
      const target = devices.find((d) => d.vendorId === DEVICE_VID && d.productId === DEVICE_PID);
      if (target) {
        await this._openDevice(target);
        return true;
      }
    } catch {
      // Ignore silent auto-reconnect failure
    }
    return false;
  }

  async connect() {
    if (!TP35ProController.isWebHIDSupported()) {
      throw new Error('当前浏览器不支持 WebHID，请使用 Chrome 或 Edge 并通过 localhost / HTTPS 打开。');
    }

    const devices = await navigator.hid.requestDevice({
      filters: [{ vendorId: DEVICE_VID, productId: DEVICE_PID }],
    });
    if (!devices || devices.length === 0) {
      return false;
    }

    // Prefer the vendor-defined 0xFF01 collection if multiple HID interfaces appear
    const chosen =
      devices.find((d) => d.collections?.some((c) => c.usagePage === USAGE_PAGE)) || devices[0];

    await this._openDevice(chosen);
    return true;
  }

  async _openDevice(hidDevice) {
    if (this.mode !== 'disconnected') {
      await this.disconnect();
    }
    if (!hidDevice.opened) {
      await hidDevice.open();
    }
    this.device = hidDevice;
    this.mode = 'hid';
    this.device.addEventListener('inputreport', this._onInputReportBound);
    this._emit('status', {
      mode: 'hid',
      connected: true,
      productName: this.device.productName || 'TP35 Pro',
      vendorId: this.device.vendorId,
      productId: this.device.productId,
    });
    await this.readAllDeviceState();
  }

  async connectDemo() {
    if (this.mode === 'hid') {
      await this.disconnect();
    }
    this.mode = 'demo';
    this._emit('status', {
      mode: 'demo',
      connected: true,
      productName: 'TP35 Pro (Demo)',
      vendorId: DEVICE_VID,
      productId: DEVICE_PID,
    });
    await this.readAllDeviceState();
  }

  async disconnect() {
    const prevMode = this.mode;
    this.mode = 'disconnected';
    if (this.device) {
      try {
        this.device.removeEventListener('inputreport', this._onInputReportBound);
        if (this.device.opened) {
          await this.device.close();
        }
      } catch {
        // Ignore close errors
      }
      this.device = null;
    }
    if (prevMode !== 'disconnected') {
      this._emit('status', { mode: 'disconnected', connected: false });
    }
  }

  _handleDisconnect(event) {
    if (this.device && event.device === this.device) {
      this.device.removeEventListener('inputreport', this._onInputReportBound);
      this.device = null;
      this.mode = 'disconnected';
      this._emit('status', { mode: 'disconnected', connected: false, reason: 'unplugged' });
    }
  }

  _handleInputReport(event) {
    const data = new Uint8Array(event.data.buffer);
    const parsed = parseInputReport(data);
    this._log('RX', data);
    this._emit('report', parsed);
  }

  _simulateResponse(txBytes) {
    const hdr = txBytes[0];
    const cmd = txBytes[1];

    if (hdr === 0x80) {
      const resp = new Uint8Array(63);
      resp[0] = 0x80;
      if (cmd === 0x0c) {
        resp[1] = 0x0c;
        resp[2] = 3;
        for (let i = 0; i < this._demoState.version.length; i++) {
          resp[3 + i] = this._demoState.version.charCodeAt(i);
        }
      } else if (cmd === 0x09) {
        resp[1] = 0x09;
        resp[35] = this._demoState.tagId & 0xff;
      } else if (cmd === 0x02) {
        // Mirror observed TP35 Pro 0x02->0x03 firmware quirk
        resp[1] = 0x03;
        resp[4] = this._demoState.micOffset & 0xff;
      } else if (cmd === 0x03) {
        resp[1] = 0x02;
        resp[4] = this._demoState.eqOffset & 0xff;
      } else if (cmd === 0x11) {
        resp[1] = 0x11;
        resp[3] = this._demoState.dacFilter;
      } else if (cmd === 0x1d) {
        resp[1] = 0x1d;
        resp[3] = this._demoState.dacWorkMode;
      } else if (cmd === 0x19) {
        resp[1] = 0x19;
        resp[3] = this._demoState.outputGainHigh ? 1 : 0;
      } else if (cmd === 0x16) {
        const ch = txBytes[3];
        resp[1] = 0x16;
        resp[3] = ch;
        let atten = 0;
        if (ch === 0 && this._demoState.balance > 0) atten = this._demoState.balance;
        if (ch === 1 && this._demoState.balance < 0) atten = -this._demoState.balance;
        resp[5] = atten === 0 ? 0 : (256 - atten) & 0xff;
      } else {
        return;
      }
      setTimeout(() => {
        if (this.mode !== 'demo') return;
        const parsed = parseInputReport(resp);
        this._log('RX', resp.slice(0, cmd === 0x09 ? 36 : 8));
        this._emit('report', parsed);
      }, 20);
      return;
    }

    // Track demo writes
    if (hdr === 0x01) {
      if (cmd === 0x09 && txBytes.length >= 36) this._demoState.tagId = txBytes[35];
      else if (cmd === 0x03) {
        this._demoState.eqOffset = txBytes[4] > 127 ? txBytes[4] - 256 : txBytes[4];
      } else if (cmd === 0x02) {
        this._demoState.micOffset = txBytes[4] > 127 ? txBytes[4] - 256 : txBytes[4];
      } else if (cmd === 0x11) this._demoState.dacFilter = txBytes[3];
      else if (cmd === 0x1d) this._demoState.dacWorkMode = txBytes[3];
      else if (cmd === 0x19) this._demoState.outputGainHigh = txBytes[3] === 1;
      else if (cmd === 0x16 && txBytes.length >= 6) {
        const ch = txBytes[3];
        const raw = txBytes[5];
        const atten = raw === 0 ? 0 : 256 - raw;
        if (txBytes[4] === 1) this._demoState.balance = 0;
        else if (ch === 1 && atten > 0) this._demoState.balance = -atten;
        else if (ch === 0 && atten > 0) this._demoState.balance = atten;
      }
    }
  }

  sendReport(bytes, delayAfterMs = 25) {
    return this._enqueue(async () => {
      if (this.mode === 'disconnected') {
        throw new Error('设备未连接');
      }
      const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      this._log('TX', u8);
      if (this.mode === 'hid') {
        await this.device.sendReport(REPORT_ID, u8);
      } else if (this.mode === 'demo') {
        this._simulateResponse(u8);
      }
      if (delayAfterMs > 0) {
        await sleep(delayAfterMs);
      }
    });
  }

  /**
   * Official WalkPlay CB connect read sequence (180ms spacing).
   */
  async readAllDeviceState() {
    const balanceCmds = buildReadBalance();
    const seq = [
      buildReadVersion(),
      buildReadEqTagId(),
      buildReadMicOffset(),
      buildReadDacFilter(),
      buildReadDacWorkMode(),
      buildReadOutputGain(),
      balanceCmds[0],
      balanceCmds[1],
    ];
    for (const pkt of seq) {
      if (this.mode === 'disconnected') break;
      await this.sendReport(pkt, 180);
    }
  }

  /**
   * Write all 10 PEQ bands + Pre-Gain and commit to RAM (volatile preview).
   */
  async applyEqToRam(bands, offsetDb, tagId = 100) {
    for (let i = 0; i < Math.min(bands.length, BAND_COUNT); i++) {
      const pkt = buildEqBandPacket(i, bands[i], offsetDb, tagId);
      await this.sendReport(pkt, 25);
    }
    await this.sendReport(buildSetEqOffset(offsetDb), 25);
    await this.sendReport(buildCommitRam(), 25);
  }

  /**
   * Write all 10 PEQ bands + Pre-Gain, commit to RAM, wait 1000ms, then commit to Flash.
   */
  async saveEqToFlash(bands, offsetDb, tagId = 100, onProgress = null) {
    const total = Math.min(bands.length, BAND_COUNT);
    for (let i = 0; i < total; i++) {
      onProgress?.({ stage: 'bands', current: i + 1, total });
      const pkt = buildEqBandPacket(i, bands[i], offsetDb, tagId);
      await this.sendReport(pkt, 25);
    }
    onProgress?.({ stage: 'offset' });
    await this.sendReport(buildSetEqOffset(offsetDb), 25);
    onProgress?.({ stage: 'ram' });
    await this.sendReport(buildCommitRam(), 25);
    onProgress?.({ stage: 'wait' });
    await sleep(this.mode === 'demo' ? 600 : 1000);
    onProgress?.({ stage: 'flash' });
    await this.sendReport(buildCommitFlash(), 50);
    onProgress?.({ stage: 'done' });
  }

  async setDacFilter(code) {
    await this.sendReport(buildSetDacFilter(code), 30);
  }

  async setDacWorkMode(mode) {
    await this.sendReport(buildSetDacWorkMode(mode), 30);
  }

  async setOutputGain(high) {
    await this.sendReport(buildSetOutputGain(high), 30);
  }

  async setChannelBalance(val) {
    const [p1, p2] = buildSetChannelBalance(val);
    await this.sendReport(p1, 30);
    await this.sendReport(p2, 30);
  }

  async setMicOffset(val, saveFlash = false) {
    await this.sendReport(buildSetMicOffset(val), 30);
    if (saveFlash) {
      await sleep(100);
      await this.sendReport(buildCommitFlash(), 50);
    }
  }

  async hardwareReset() {
    await this.sendReport(buildSetEqOffset(0), 25);
    const flatBand = { freq: 1000, q: 0.75, gain: 0, filterType: 2 };
    const defaultFreqs = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
    for (let i = 0; i < 8; i++) {
      await this.sendReport(buildEqBandPacket(i, { ...flatBand, freq: defaultFreqs[i] }, 0, 1), 25);
    }
    await this.sendReport(buildCommitRam(), 30);
    await this.sendReport(buildCommitFlash(), 60);
    for (const pkt of buildHardwareResetAuxPackets()) {
      await this.sendReport(pkt, 30);
    }
  }
}
