/**
 * EPZ TP35 Pro (WalkPlay / TTGK CB) Biquad DSP math & EqualizerAPO parser.
 * Sample rate: 96000 Hz.
 * Filter codes: 1=LS, 2=PK, 3=HS, 4=LP, 5=HP.
 */

export const DSP_SAMPLE_RATE = 96000;

export const FILTER_TYPES = Object.freeze({
  LS: 1,
  PK: 2,
  HS: 3,
  LP: 4,
  HP: 5,
});

export const FILTER_TYPE_NAMES = Object.freeze({
  1: 'LS',
  2: 'PK',
  3: 'HS',
  4: 'LP',
  5: 'HP',
});

export const FILTER_TYPE_LABELS = Object.freeze({
  zh: {
    1: 'LS 低架',
    2: 'PK 峰值',
    3: 'HS 高架',
    4: 'LP 低通',
    5: 'HP 高通',
  },
  en: {
    1: 'LS Low Shelf',
    2: 'PK Peaking',
    3: 'HS High Shelf',
    4: 'LP Low Pass',
    5: 'HP High Pass',
  },
});

export const BAND_LIMITS = Object.freeze({
  freqMin: 20,
  freqMax: 20000,
  qMin: 0.1,
  qMax: 10.0,
  gainMin: -10.0,
  gainMax: 10.0,
  offsetMin: -16,
  offsetMax: 6,
});

export function clamp(val, min, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeBand(band) {
  const type = [1, 2, 3, 4, 5].includes(Number(band.filterType ?? band.type))
    ? Number(band.filterType ?? band.type)
    : FILTER_TYPES.PK;
  return {
    freq: Math.round(clamp(band.freq ?? 1000, BAND_LIMITS.freqMin, BAND_LIMITS.freqMax)),
    q: Math.round(clamp(band.q ?? 0.75, BAND_LIMITS.qMin, BAND_LIMITS.qMax) * 100) / 100,
    gain: Math.round(clamp(band.gain ?? 0, BAND_LIMITS.gainMin, BAND_LIMITS.gainMax) * 10) / 10,
    filterType: type,
  };
}

/**
 * Compute floating-point biquad coefficients { b: [b0, b1, b2], a: [1, a1, a2] }
 * at sampleRate = 96000 Hz, matching WalkPlay CB chip conventions.
 */
export function computeBiquadCoeffs(type, freq, Q, gain, sampleRate = DSP_SAMPLE_RATE) {
  const filterType = Number(type);
  const f = clamp(freq, BAND_LIMITS.freqMin, BAND_LIMITS.freqMax);
  const q = clamp(Q, BAND_LIMITS.qMin, BAND_LIMITS.qMax);
  const g = clamp(gain, BAND_LIMITS.gainMin, BAND_LIMITS.gainMax);

  switch (filterType) {
    case FILTER_TYPES.PK: {
      const A = Math.sqrt(Math.pow(10, g / 20));
      const w0 = (2 * Math.PI * f) / sampleRate;
      const cosW0 = Math.cos(w0);
      const alpha = Math.sin(w0) / (2 * q);
      const a0 = 1 + alpha / A;
      return {
        b: [(1 + alpha * A) / a0, (-2 * cosW0) / a0, (1 - alpha * A) / a0],
        a: [1, (-2 * cosW0) / a0, (1 - alpha / A) / a0],
        scaleBits: 30,
      };
    }

    case FILTER_TYPES.LP: {
      const w0 = (2 * Math.PI * f) / sampleRate;
      const cosW0 = Math.cos(w0);
      const alpha = Math.sin(w0) / (2 * q);
      const a0 = 1 + alpha;
      return {
        b: [((1 - cosW0) / 2) / a0, (1 - cosW0) / a0, ((1 - cosW0) / 2) / a0],
        a: [1, (-2 * cosW0) / a0, (1 - alpha) / a0],
        scaleBits: 30,
      };
    }

    case FILTER_TYPES.HP: {
      const w0 = (2 * Math.PI * f) / sampleRate;
      const cosW0 = Math.cos(w0);
      const alpha = Math.sin(w0) / (2 * q);
      const a0 = 1 + alpha;
      return {
        b: [((1 + cosW0) / 2) / a0, -(1 + cosW0) / a0, ((1 + cosW0) / 2) / a0],
        a: [1, (-2 * cosW0) / a0, (1 - alpha) / a0],
        scaleBits: 30,
      };
    }

    case FILTER_TYPES.LS: {
      // WalkPlay Low Shelf with hardcoded 0.25 slope factor in alpha
      const A = Math.pow(10, g / 40);
      const w0 = (2 * Math.PI * f) / sampleRate;
      const c = Math.cos(w0);
      const alpha = (Math.sin(w0) / 2) * Math.sqrt(0.25 * (A + 1 / A) + 2);
      const sq = Math.sqrt(A);
      const a0 = A + 1 + (A - 1) * c + 2 * sq * alpha;
      return {
        b: [
          (A * (A + 1 - (A - 1) * c + 2 * sq * alpha)) / a0,
          (2 * A * (A - 1 - (A + 1) * c)) / a0,
          (A * (A + 1 - (A - 1) * c - 2 * sq * alpha)) / a0,
        ],
        a: [
          1,
          (-2 * (A - 1 + (A + 1) * c)) / a0,
          (A + 1 + (A - 1) * c - 2 * sq * alpha) / a0,
        ],
        scaleBits: 30,
      };
    }

    case FILTER_TYPES.HS: {
      // High Shelf: Q5.27 scale, headroom=0.85, keeping g's sign in A so negative gain cuts properly
      const fc = clamp(f, 20, 0.99 * (sampleRate / 2));
      const hsQ = clamp(q, 0.5, 5);
      const hsG = clamp(g, -12, 12) * 0.85;
      const A = Math.pow(10, hsG / 40);
      const sq = Math.sqrt(A);
      const w0 = (2 * Math.PI * fc) / sampleRate;
      const c = Math.cos(w0);
      const alpha = (Math.sin(w0) / 2) * Math.sqrt(Math.max(0.01, (A + 1 / A) * (1 / hsQ - 1) + 2));
      const d = A + 1 - (A - 1) * c + 2 * sq * alpha;
      const b = [
        (A * (A + 1 + (A - 1) * c + 2 * sq * alpha)) / d,
        (-2 * A * (A - 1 + (A + 1) * c)) / d,
        (A * (A + 1 + (A - 1) * c - 2 * sq * alpha)) / d,
      ];
      const a = [
        1,
        (2 * (A - 1 - (A + 1) * c)) / d,
        (A + 1 - (A - 1) * c - 2 * sq * alpha) / d,
      ];
      if (
        !Number.isFinite(a[2]) ||
        Math.abs(a[2]) >= 0.99999 ||
        1 + a[1] + a[2] <= 0 ||
        1 - a[1] + a[2] <= 0
      ) {
        throw new Error(`Unstable HS biquad filter (a1=${a[1]}, a2=${a[2]}) for f=${fc}, Q=${hsQ}, g=${hsG}`);
      }
      return { b, a, scaleBits: 27 };
    }

    default:
      throw new Error(`Unsupported filter type: ${filterType}`);
  }
}

/**
 * Quantize floating-point biquad coefficients to 5 signed int32 values:
 * [b0, b1, b2, -a1, -a2]
 */
export function quantizeBiquad(type, coeffs) {
  const { b, a, scaleBits = type === FILTER_TYPES.HS ? 27 : 30 } = coeffs;
  const scale = 1 << scaleBits;
  const raw = [b[0], b[1], b[2], -a[1], -a[2]];

  if (scaleBits === 27) {
    const maxVal = scale - 1;
    const minVal = -maxVal;
    return raw.map((x) => {
      const q = Math.round(x * scale);
      return Math.max(minVal, Math.min(maxVal, q));
    });
  }

  return raw.map((x) => {
    const q = Math.round(x * scale);
    return Math.max(-2147483648, Math.min(2147483647, q));
  });
}

/**
 * Pack 5 quantized int32 coefficients into a 20-byte little-endian Uint8Array.
 */
export function packBiquadBytes(type, freq, Q, gain, sampleRate = DSP_SAMPLE_RATE) {
  const coeffs = computeBiquadCoeffs(type, freq, Q, gain, sampleRate);
  const ints = quantizeBiquad(type, coeffs);
  const buf = new ArrayBuffer(20);
  const view = new DataView(buf);
  for (let i = 0; i < 5; i++) {
    view.setInt32(i * 4, ints[i], true);
  }
  return new Uint8Array(buf);
}

/**
 * Compute magnitude response in dB of a single biquad filter at freqHz.
 */
export function evaluateBiquadDb(coeffs, freqHz, sampleRate = DSP_SAMPLE_RATE) {
  const w = (2 * Math.PI * freqHz) / sampleRate;
  const cosW = Math.cos(w);
  const sinW = Math.sin(w);
  const cos2W = Math.cos(2 * w);
  const sin2W = Math.sin(2 * w);

  const [b0, b1, b2] = coeffs.b;
  const [a0, a1, a2] = coeffs.a;

  const numRe = b0 + b1 * cosW + b2 * cos2W;
  const numIm = -(b1 * sinW + b2 * sin2W);
  const denRe = a0 + a1 * cosW + a2 * cos2W;
  const denIm = -(a1 * sinW + a2 * sin2W);

  const numMag2 = numRe * numRe + numIm * numIm;
  const denMag2 = denRe * denRe + denIm * denIm;
  if (denMag2 <= 1e-30 || numMag2 <= 1e-30) return -60;
  return 10 * Math.log10(numMag2 / denMag2);
}

export function evaluateSingleBandDb(band, freqHz, sampleRate = DSP_SAMPLE_RATE) {
  try {
    const clean = sanitizeBand(band);
    if (clean.filterType !== FILTER_TYPES.LP && clean.filterType !== FILTER_TYPES.HP && Math.abs(clean.gain) < 1e-6) {
      return 0;
    }
    const coeffs = computeBiquadCoeffs(clean.filterType, clean.freq, clean.q, clean.gain, sampleRate);
    return evaluateBiquadDb(coeffs, freqHz, sampleRate);
  } catch {
    return 0;
  }
}

export function evaluateMagnitudeDb(bands, preampDb, freqHz, sampleRate = DSP_SAMPLE_RATE) {
  let total = Number(preampDb) || 0;
  for (let i = 0; i < bands.length; i++) {
    total += evaluateSingleBandDb(bands[i], freqHz, sampleRate);
  }
  return total;
}

export function createDefaultBands() {
  const defaultFreqs = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  return defaultFreqs.map((freq) => ({
    freq,
    q: 0.75,
    gain: 0,
    filterType: FILTER_TYPES.PK,
  }));
}

/**
 * Parse AutoEQ / EqualizerAPO .txt format into { offset, bands[10], importedCount, skippedCount }.
 */
export function parseEqualizerAPO(text) {
  const lines = String(text || '').split(/\r?\n/);
  let offset = 0;
  const parsedBands = [];
  let skippedCount = 0;

  const typeMap = {
    PK: FILTER_TYPES.PK,
    PEQ: FILTER_TYPES.PK,
    LS: FILTER_TYPES.LS,
    LSC: FILTER_TYPES.LS,
    HS: FILTER_TYPES.HS,
    HSC: FILTER_TYPES.HS,
    LP: FILTER_TYPES.LP,
    LPQ: FILTER_TYPES.LP,
    HP: FILTER_TYPES.HP,
    HPQ: FILTER_TYPES.HP,
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const preampMatch = line.match(/^Preamp:\s*([+-]?\d+(?:\.\d+)?)\s*dB/i);
    if (preampMatch) {
      offset = Math.round(clamp(parseFloat(preampMatch[1]), BAND_LIMITS.offsetMin, BAND_LIMITS.offsetMax));
      continue;
    }

    const filterMatch = line.match(
      /^Filter(?:\s+\d+)?:\s*(ON|OFF)\s+([A-Z]+)\s+Fc\s+(\d+(?:\.\d+)?)\s*Hz(?:\s+Gain\s+([+-]?\d+(?:\.\d+)?)\s*dB)?(?:\s+Q\s+(\d+(?:\.\d+)?))?/i
    );
    if (!filterMatch) continue;

    const enabled = filterMatch[1].toUpperCase() === 'ON';
    const rawType = filterMatch[2].toUpperCase();
    const mappedType = typeMap[rawType];
    if (!enabled || !mappedType) {
      skippedCount++;
      continue;
    }

    if (parsedBands.length >= 10) {
      skippedCount++;
      continue;
    }

    const freq = parseFloat(filterMatch[3]);
    const gain = filterMatch[4] !== undefined ? parseFloat(filterMatch[4]) : 0;
    const q = filterMatch[5] !== undefined ? parseFloat(filterMatch[5]) : 0.75;

    parsedBands.push(
      sanitizeBand({
        filterType: mappedType,
        freq,
        gain,
        q,
      })
    );
  }

  const defaults = createDefaultBands();
  const bands = defaults.map((def, i) => (i < parsedBands.length ? parsedBands[i] : def));

  return {
    offset,
    bands,
    importedCount: parsedBands.length,
    skippedCount,
  };
}

/**
 * Export preset to standard EqualizerAPO .txt format.
 */
export function exportEqualizerAPO(preset) {
  const offset = clamp(Math.round(preset.offset ?? 0), BAND_LIMITS.offsetMin, BAND_LIMITS.offsetMax);
  const lines = [
    `# EPZ TP35 Pro PEQ Profile: ${preset.name || 'Custom'}`,
    `Preamp: ${offset.toFixed(1)} dB`,
  ];
  const bands = preset.bands || [];
  for (let i = 0; i < bands.length; i++) {
    const b = sanitizeBand(bands[i]);
    const typeName = FILTER_TYPE_NAMES[b.filterType] || 'PK';
    const gainStr = `${b.gain >= 0 ? '' : ''}${b.gain.toFixed(1)}`;
    if (b.filterType === FILTER_TYPES.LP || b.filterType === FILTER_TYPES.HP) {
      lines.push(`Filter ${i + 1}: ON ${typeName}Q Fc ${b.freq} Hz Q ${b.q.toFixed(2)}`);
    } else {
      lines.push(`Filter ${i + 1}: ON ${typeName} Fc ${b.freq} Hz Gain ${gainStr} dB Q ${b.q.toFixed(2)}`);
    }
  }
  return lines.join('\n');
}
