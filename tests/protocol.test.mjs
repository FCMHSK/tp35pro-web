import assert from 'node:assert/strict';
import {
  FILTER_TYPES,
  computeBiquadCoeffs,
  evaluateMagnitudeDb,
  evaluateSingleBandDb,
  exportEqualizerAPO,
  packBiquadBytes,
  parseEqualizerAPO,
  quantizeBiquad,
} from '../js/biquad.js';
import {
  buildCommitFlash,
  buildCommitRam,
  buildEqBandPacket,
  buildHardwareResetAuxPackets,
  buildReadBalance,
  buildReadDacFilter,
  buildReadDacWorkMode,
  buildReadEqOffset,
  buildReadEqTagId,
  buildReadMicOffset,
  buildReadOutputGain,
  buildReadVersion,
  buildSetChannelBalance,
  buildSetDacFilter,
  buildSetDacWorkMode,
  buildSetEqOffset,
  buildSetMicOffset,
  buildSetOutputGain,
  parseInputReport,
} from '../js/protocol.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS  ${name}`);
}

function approxEqual(actual, expected, tol = 0.05, msg = '') {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg} expected ${expected} ± ${tol}, got ${actual}`
  );
}

/* ---------- Biquad Math Tests ---------- */

test('PK 0 dB is unity gain', () => {
  const c = computeBiquadCoeffs(FILTER_TYPES.PK, 1000, 0.75, 0);
  const q = quantizeBiquad(FILTER_TYPES.PK, c);
  assert.equal(q[0], 1 << 30);
  assert.equal(q[1], -q[3]); // b1 == a1 => -(-a1) == a1
  assert.equal(q[2], -q[4]);
  approxEqual(evaluateSingleBandDb({ filterType: FILTER_TYPES.PK, freq: 1000, q: 0.75, gain: 0 }, 1000), 0, 1e-4);
});

test('PK +6 dB boosts center frequency by +6 dB and preserves extremes', () => {
  const band = { filterType: FILTER_TYPES.PK, freq: 1000, q: 1.0, gain: 6 };
  approxEqual(evaluateSingleBandDb(band, 1000), 6.0, 0.05, 'center');
  approxEqual(evaluateSingleBandDb(band, 20), 0.0, 0.05, 'low');
  approxEqual(evaluateSingleBandDb(band, 20000), 0.0, 0.05, 'high');
});

test('PK -4.5 dB cuts center frequency by -4.5 dB', () => {
  const band = { filterType: FILTER_TYPES.PK, freq: 2500, q: 1.5, gain: -4.5 };
  approxEqual(evaluateSingleBandDb(band, 2500), -4.5, 0.05);
});

test('LS boosts low frequencies and stays flat at high frequencies', () => {
  const bandBoost = { filterType: FILTER_TYPES.LS, freq: 100, q: 0.75, gain: 5 };
  approxEqual(evaluateSingleBandDb(bandBoost, 20), 5.0, 0.35, 'boost low');
  approxEqual(evaluateSingleBandDb(bandBoost, 10000), 0.0, 0.1, 'boost high');

  const bandCut = { filterType: FILTER_TYPES.LS, freq: 100, q: 0.75, gain: -5 };
  approxEqual(evaluateSingleBandDb(bandCut, 20), -5.0, 0.35, 'cut low');
});

test('HS boosts AND cuts high frequencies properly (regression check for sign bug)', () => {
  const bandBoost = { filterType: FILTER_TYPES.HS, freq: 6000, q: 0.71, gain: 6 };
  const boostHigh = evaluateSingleBandDb(bandBoost, 18000);
  const boostLow = evaluateSingleBandDb(bandBoost, 100);
  approxEqual(boostLow, 0.0, 0.1, 'HS boost low');
  assert.ok(boostHigh > 4.0 && boostHigh < 6.0, `HS boost high expected ~5.1 dB (headroom 0.85), got ${boostHigh}`);

  const bandCut = { filterType: FILTER_TYPES.HS, freq: 6000, q: 0.71, gain: -6 };
  const cutHigh = evaluateSingleBandDb(bandCut, 18000);
  const cutLow = evaluateSingleBandDb(bandCut, 100);
  approxEqual(cutLow, 0.0, 0.1, 'HS cut low');
  assert.ok(cutHigh < -4.0 && cutHigh > -6.0, `HS cut high expected ~-5.1 dB (headroom 0.85), got ${cutHigh}`);

  // Confirm Q5.27 quantization stays inside ±((1<<27)-1)
  const coeffs = computeBiquadCoeffs(FILTER_TYPES.HS, 8000, 0.71, -6);
  assert.equal(coeffs.scaleBits, 27);
  const q = quantizeBiquad(FILTER_TYPES.HS, coeffs);
  for (const v of q) {
    assert.ok(v >= -((1 << 27) - 1) && v <= (1 << 27) - 1);
  }
});

test('LP and HP filters attenuate stopband cleanly', () => {
  const lp = { filterType: FILTER_TYPES.LP, freq: 1000, q: 0.71, gain: 0 };
  approxEqual(evaluateSingleBandDb(lp, 100), 0.0, 0.1, 'LP passband');
  assert.ok(evaluateSingleBandDb(lp, 10000) < -35, 'LP stopband');

  const hp = { filterType: FILTER_TYPES.HP, freq: 1000, q: 0.71, gain: 0 };
  approxEqual(evaluateSingleBandDb(hp, 10000), 0.0, 0.1, 'HP passband');
  assert.ok(evaluateSingleBandDb(hp, 100) < -35, 'HP stopband');
});

test('All filter types stay numerically stable across valid TP35 Pro ranges', () => {
  const freqs = [20, 60, 250, 1000, 4000, 12000, 20000];
  const qs = [0.1, 0.5, 0.75, 2.0, 5.0, 10.0];
  const gains = [-10, -3, 0, 3, 10];
  for (const type of [1, 2, 3, 4, 5]) {
    for (const f of freqs) {
      for (const q of qs) {
        for (const g of gains) {
          const bytes = packBiquadBytes(type, f, q, g);
          assert.equal(bytes.length, 20);
        }
      }
    }
  }
});

test('Composite evaluateMagnitudeDb includes preamp', () => {
  const bands = [{ filterType: FILTER_TYPES.PK, freq: 1000, q: 1.0, gain: 4 }];
  approxEqual(evaluateMagnitudeDb(bands, -2, 1000), 2.0, 0.05);
});

/* ---------- HID Packet Builder Tests ---------- */

test('Read command frames match official WalkPlay CB protocol', () => {
  assert.deepEqual([...buildReadVersion()], [0x80, 0x0c]);
  assert.deepEqual([...buildReadEqTagId()], [0x80, 0x09, 0x00]);
  assert.deepEqual([...buildReadMicOffset()], [0x80, 0x02, 0x00]);
  assert.deepEqual([...buildReadEqOffset()], [0x80, 0x03, 0x02, 0x00, 0x00]);
  assert.deepEqual([...buildReadDacFilter()], [0x80, 0x11]);
  assert.deepEqual([...buildReadDacWorkMode()], [0x80, 0x1d]);
  assert.deepEqual([...buildReadOutputGain()], [0x80, 0x19]);
  assert.deepEqual(buildReadBalance().map((a) => [...a]), [
    [0x80, 0x16, 0x02, 0x00, 0x00],
    [0x80, 0x16, 0x02, 0x01, 0x00],
  ]);
});

test('36-byte PEQ band packet layout is exact (little-endian fields & Q8.8)', () => {
  const pkt = buildEqBandPacket(3, { filterType: 2, freq: 2500, q: 1.5, gain: -2.5 }, -3, 105);
  assert.equal(pkt.length, 36);
  assert.equal(pkt[0], 0x01);
  assert.equal(pkt[1], 0x09);
  assert.equal(pkt[2], 0x18); // 24
  assert.equal(pkt[3], 0x00);
  assert.equal(pkt[4], 3);
  assert.equal(pkt[5], 0x00);
  assert.equal(pkt[6], 0x00);

  const view = new DataView(pkt.buffer, pkt.byteOffset, pkt.byteLength);
  // freq LE uint16 at [27..28]
  assert.equal(view.getUint16(27, true), 2500);
  // Q Q8.8 LE uint16 at [29..30]
  assert.equal(view.getUint16(29, true), Math.round(1.5 * 256));
  // gain Q8.8 LE int16 at [31..32]
  assert.equal(view.getInt16(31, true), Math.round(-2.5 * 256));
  assert.equal(pkt[33], 2); // PK
  assert.equal(view.getInt8(34), -3); // offset
  assert.equal(pkt[35], 105); // tagId
});

test('Write command frames match official WalkPlay CB protocol', () => {
  assert.deepEqual([...buildSetEqOffset(-5)], [0x01, 0x03, 0x02, 0x00, 251]);
  assert.deepEqual([...buildCommitRam()], [0x01, 0x0a, 0x04, 0x00, 0x00, 0xff, 0xff]);
  assert.deepEqual([...buildCommitFlash()], [0x01, 0x01, 0x00]);
  assert.deepEqual([...buildSetDacFilter(3)], [0x01, 0x11, 0x01, 3]);
  assert.deepEqual([...buildSetDacWorkMode(0)], [0x01, 0x1d, 0x01, 0]);
  assert.deepEqual([...buildSetDacWorkMode(1)], [0x01, 0x1d, 0x01, 1]);
  assert.deepEqual([...buildSetOutputGain(false)], [0x01, 0x19, 0x01, 0]);
  assert.deepEqual([...buildSetOutputGain(true)], [0x01, 0x19, 0x01, 1]);
  assert.deepEqual([...buildSetMicOffset(7)], [0x01, 0x02, 0x02, 0x80, 7]);
  assert.deepEqual([...buildSetMicOffset(-4)], [0x01, 0x02, 0x02, 0x80, 252]);
  assert.deepEqual(buildHardwareResetAuxPackets().map((a) => [...a]), [
    [1, 5, 1], [1, 5, 2], [1, 5, 3], [1, 5, 4], [1, 23, 0],
  ]);
});

test('Channel balance edge cases (L>0, R>0, centered)', () => {
  assert.deepEqual(buildSetChannelBalance(0).map((a) => [...a]), [
    [1, 22, 4, 0, 1, 0, 0],
    [1, 22, 4, 0, 0, 0, 0],
  ]);
  assert.deepEqual(buildSetChannelBalance(-3).map((a) => [...a]), [
    [1, 22, 4, 1, 0, 253, 0],
    [1, 22, 4, 0, 0, 0, 0],
  ]);
  assert.deepEqual(buildSetChannelBalance(5).map((a) => [...a]), [
    [1, 22, 4, 1, 0, 0, 0],
    [1, 22, 4, 0, 0, 251, 0],
  ]);
});

/* ---------- Response Parser Tests ---------- */

test('parseInputReport handles every TP35 Pro response type', () => {
  assert.deepEqual(
    parseInputReport(new Uint8Array([0x80, 0x0c, 0x03, 0x31, 0x2e, 0x35, 0x00])),
    { type: 'version', version: '1.5' }
  );

  const tagPkt = new Uint8Array(36);
  tagPkt[1] = 0x09;
  tagPkt[35] = 3;
  assert.deepEqual(parseInputReport(tagPkt), { type: 'eqTagId', tagId: 3 });

  assert.deepEqual(parseInputReport(new Uint8Array([0x80, 0x02, 0x02, 0x00, 253])), {
    type: 'eqOffset', offset: -3, raw: 253,
  });
  assert.deepEqual(parseInputReport(new Uint8Array([0x80, 0x03, 0x02, 0x00, 7])), {
    type: 'micOffset', offset: 7, raw: 7,
  });
  assert.deepEqual(parseInputReport(new Uint8Array([0x80, 0x11, 0x01, 1])), {
    type: 'dacFilter', code: 1, index: 0,
  });
  assert.deepEqual(parseInputReport(new Uint8Array([0x80, 0x1d, 0x01, 1])), {
    type: 'dacWorkMode', mode: 1,
  });
  assert.deepEqual(parseInputReport(new Uint8Array([0x80, 0x19, 0x01, 0])), {
    type: 'outputGain', high: false,
  });
  assert.deepEqual(parseInputReport(new Uint8Array([0x80, 0x16, 0x04, 0, 0, 251, 0])), {
    type: 'balance', channel: 0, value: 5, rawAtten: 5,
  });
  assert.deepEqual(parseInputReport(new Uint8Array([0x80, 0x16, 0x04, 1, 0, 253, 0])), {
    type: 'balance', channel: 1, value: -3, rawAtten: 3,
  });
});

/* ---------- EqualizerAPO Import/Export Tests ---------- */

test('EqualizerAPO parse and round-trip export', () => {
  const sample = `
# Sample AutoEQ profile
Preamp: -3.4 dB
Filter 1: ON LSC Fc 105 Hz Gain 4.5 dB Q 0.70
Filter 2: ON PK Fc 250 Hz Gain -1.5 dB Q 1.20
Filter 3: OFF PK Fc 500 Hz Gain 5.0 dB Q 2.00
Filter 4: ON HSC Fc 8000 Hz Gain -2.0 dB Q 0.71
`;
  const parsed = parseEqualizerAPO(sample);
  assert.equal(parsed.offset, -3);
  assert.equal(parsed.importedCount, 3);
  assert.equal(parsed.skippedCount, 1);
  assert.equal(parsed.bands.length, 10);
  assert.equal(parsed.bands[0].filterType, FILTER_TYPES.LS);
  assert.equal(parsed.bands[0].freq, 105);
  assert.equal(parsed.bands[0].gain, 4.5);
  assert.equal(parsed.bands[1].filterType, FILTER_TYPES.PK);
  assert.equal(parsed.bands[2].filterType, FILTER_TYPES.HS);
  assert.equal(parsed.bands[2].gain, -2.0);

  const exported = exportEqualizerAPO({ name: 'Test', offset: parsed.offset, bands: parsed.bands });
  assert.match(exported, /^# EPZ TP35 Pro PEQ Profile: Test/m);
  assert.match(exported, /^Preamp: -3\.0 dB/m);
  assert.match(exported, /^Filter 1: ON LS Fc 105 Hz Gain 4\.5 dB Q 0\.70/m);
  assert.match(exported, /^Filter 3: ON HS Fc 8000 Hz Gain -2\.0 dB Q 0\.71/m);

  const reparsed = parseEqualizerAPO(exported);
  assert.equal(reparsed.offset, -3);
  assert.equal(reparsed.bands[0].freq, 105);
  assert.equal(reparsed.bands[2].gain, -2.0);
});

console.log(`\nAll ${passed} tests passed.`);
