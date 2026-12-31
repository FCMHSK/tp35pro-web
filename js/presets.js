/**
 * Built-in presets, localStorage persistence, and optional official WalkPlay API sync.
 */

import { FILTER_TYPES, createDefaultBands, sanitizeBand } from './biquad.js';

const STORAGE_CUSTOM_KEY = 'tp35pro_custom_presets_v1';
const STORAGE_TAG_CACHE_KEY = 'tp35pro_tag_cache_v1';
const STORAGE_PREFS_KEY = 'tp35pro_prefs_v1';
const WALKPLAY_XOR_KEY = 'd2Fsa3BsYXlAMjAyNS4uLw==';

function makeBands(freqs, qs, gains, types = null) {
  return freqs.map((freq, i) =>
    sanitizeBand({
      freq,
      q: qs[i] ?? 0.75,
      gain: gains[i] ?? 0,
      filterType: types ? types[i] : FILTER_TYPES.PK,
    })
  );
}

/**
 * Built-in DEF presets:
 * - Standard (tag 1), CSGO (tag 2), HiFi Music (tag 3): exact verified parameters from TP35 Pro.
 * - Tags 4..8: carefully tuned local profiles matching official preset categories (can be updated via API sync).
 */
export const DEFAULT_PRESETS = Object.freeze([
  {
    tagId: 1,
    name: 'Standard',
    nameZh: '标准 (平直)',
    category: 'def',
    verified: true,
    offset: 0,
    bands: makeBands(
      [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
      [0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75],
      [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    ),
  },
  {
    tagId: 2,
    name: 'CSGO',
    nameZh: 'CSGO',
    category: 'def',
    verified: true,
    offset: 0,
    bands: makeBands(
      [20, 50, 125, 250, 500, 1000, 2000, 4000, 7000, 16000],
      [0.5, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.6, 1.5, 0.75],
      [2.5, 1.0, 0, 0, 0, 0, 0, 0, -2.0, 0]
    ),
  },
  {
    tagId: 3,
    name: 'HiFi Music',
    nameZh: 'HiFi 音乐',
    category: 'def',
    verified: true,
    offset: 0,
    bands: makeBands(
      [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
      [0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75],
      [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    ),
  },
  {
    tagId: 4,
    name: 'VALORANT',
    nameZh: '无畏契约',
    category: 'def',
    verified: false,
    offset: 0,
    bands: makeBands(
      [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
      [0.75, 0.75, 0.8, 0.9, 1.0, 1.0, 1.1, 1.0, 1.2, 0.75],
      [-2.0, -1.5, -1.0, 0, 0.5, 1.5, 2.5, 2.0, -1.0, -1.5]
    ),
  },
  {
    tagId: 5,
    name: 'PUBG Mobile',
    nameZh: '和平精英 / PUBG',
    category: 'def',
    verified: false,
    offset: 0,
    bands: makeBands(
      [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
      [0.75, 0.75, 0.75, 0.8, 0.9, 1.0, 1.0, 1.0, 1.2, 0.75],
      [-3.0, -2.0, -0.5, 1.0, 1.5, 1.5, 2.0, 2.5, 0.5, -2.0]
    ),
  },
  {
    tagId: 6,
    name: 'Cinema',
    nameZh: '影院模式',
    category: 'def',
    verified: false,
    offset: -2,
    bands: makeBands(
      [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
      [0.75, 0.75, 0.8, 0.75, 0.75, 0.9, 0.9, 0.8, 0.8, 0.75],
      [3.5, 3.0, 1.5, 0, -0.5, 1.0, 1.5, 1.0, 1.5, 1.0]
    ),
  },
  {
    tagId: 7,
    name: 'Delta Force',
    nameZh: '三角洲行动',
    category: 'def',
    verified: false,
    offset: 0,
    bands: makeBands(
      [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
      [0.75, 0.75, 0.8, 0.8, 0.9, 1.0, 1.2, 1.0, 1.3, 0.75],
      [-2.5, -1.5, 0, 1.0, 1.0, 1.5, 2.5, 2.0, -1.5, -2.0]
    ),
  },
  {
    tagId: 8,
    name: 'Arena Breakout',
    nameZh: '暗区突围',
    category: 'def',
    verified: false,
    offset: 0,
    bands: makeBands(
      [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
      [0.75, 0.75, 0.8, 0.8, 1.0, 1.0, 1.1, 1.0, 1.2, 0.75],
      [-2.0, -1.0, 0.5, 1.0, 1.5, 2.0, 2.5, 1.5, -1.0, -1.5]
    ),
  },
]);

export const CURATED_HIFI_PRESETS = Object.freeze([
  {
    tagId: 90,
    name: 'Harman Subtle Bass',
    nameZh: 'Harman 低频微增',
    category: 'hifi',
    offset: -2,
    bands: makeBands(
      [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
      [0.7, 0.8, 0.9, 1.0, 0.9, 1.0, 1.2, 1.4, 1.2, 0.75],
      [2.5, 2.0, 0.5, -0.5, -0.5, 0, 1.0, 1.0, 0.5, 0],
      [1, 2, 2, 2, 2, 2, 2, 2, 2, 3]
    ),
  },
  {
    tagId: 91,
    name: 'Pop Vocal',
    nameZh: '流行人声',
    category: 'hifi',
    offset: -2,
    bands: makeBands(
      [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
      [0.75, 0.8, 0.9, 1.0, 1.0, 1.1, 1.2, 1.2, 1.0, 0.75],
      [1.0, 1.5, 0.5, -0.5, 0.5, 1.5, 2.0, 1.0, 0.5, 0.5]
    ),
  },
  {
    tagId: 92,
    name: 'Warm Smooth',
    nameZh: '暖声耐听',
    category: 'hifi',
    offset: -1,
    bands: makeBands(
      [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
      [0.7, 0.8, 0.8, 0.9, 0.9, 1.0, 1.0, 1.2, 1.0, 0.75],
      [1.5, 2.0, 1.5, 0.5, 0, 0, -0.5, -1.5, -1.0, -0.5]
    ),
  },
]);

/* -------------------- localStorage Helpers -------------------- */

export function loadCustomPresets() {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.map((p, i) => ({
      id: p.id || `custom_${Date.now()}_${i}`,
      tagId: Number.isInteger(p.tagId) && p.tagId >= 100 ? p.tagId : 100 + (i % 150),
      name: String(p.name || `Custom ${i + 1}`),
      offset: Number(p.offset) || 0,
      bands: Array.isArray(p.bands) && p.bands.length ? p.bands.slice(0, 10).map(sanitizeBand) : createDefaultBands(),
      updatedAt: p.updatedAt || new Date().toISOString(),
    }));
  } catch {
    return [];
  }
}

export function saveCustomPresets(list) {
  localStorage.setItem(STORAGE_CUSTOM_KEY, JSON.stringify(list));
}

export function nextCustomTagId(existingList) {
  const used = new Set(existingList.map((p) => p.tagId));
  for (let id = 100; id <= 250; id++) {
    if (!used.has(id)) return id;
  }
  return 100;
}

export function cacheTagSnapshot(tagId, snapshot) {
  try {
    const raw = localStorage.getItem(STORAGE_TAG_CACHE_KEY);
    const cache = raw ? JSON.parse(raw) : {};
    cache[String(tagId)] = {
      name: snapshot.name || `Tag ${tagId}`,
      offset: Number(snapshot.offset) || 0,
      bands: snapshot.bands.map(sanitizeBand),
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_TAG_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
}

export function loadTagSnapshot(tagId) {
  try {
    const raw = localStorage.getItem(STORAGE_TAG_CACHE_KEY);
    if (!raw) return null;
    const cache = JSON.parse(raw);
    return cache[String(tagId)] || null;
  } catch {
    return null;
  }
}

export function loadPrefs() {
  const defaults = {
    lang: 'zh',
    theme: 'dark',
    liveRam: false,
    onboarded: false,
  };
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (!raw) return defaults;
    const p = JSON.parse(raw);
    return {
      lang: p.lang === 'en' ? 'en' : 'zh',
      theme: ['auto', 'light', 'dark'].includes(p.theme) ? p.theme : 'dark',
      liveRam: Boolean(p.liveRam),
      onboarded: Boolean(p.onboarded),
    };
  } catch {
    return defaults;
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

/* -------------------- Official WalkPlay API Optional Sync -------------------- */

function decryptWalkPlayPayload(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i) ^ WALKPLAY_XOR_KEY.charCodeAt(i % WALKPLAY_XOR_KEY.length);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

/**
 * Optional browser fetch to WalkPlay's public product EQ endpoint.
 * Falls back cleanly if CORS or offline blocks the request.
 */
export async function syncOfficialPresets() {
  const res = await fetch('https://walkplay-api.szwalkplay.com/api/v3/eq/queryEQListByPidAndVid', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pid: '0x43E6', vid: '0x3302' }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const text = await res.text();
  let payload;
  try {
    const json = JSON.parse(text);
    if (typeof json?.data === 'string') {
      payload = JSON.parse(decryptWalkPlayPayload(json.data));
    } else {
      payload = json?.data ?? json;
    }
  } catch {
    payload = JSON.parse(decryptWalkPlayPayload(text.trim().replace(/^"|"$/g, '')));
  }

  const list = Array.isArray(payload) ? payload : payload?.list || payload?.rows || [];
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error('接口返回为空');
  }

  return list.map((item, idx) => {
    const tagId = Number(item.tag ?? item.Tag ?? item.id ?? idx + 1);
    const name = String(item.titleEn || item.TitleEn || item.name || item.title || `Preset ${tagId}`);
    const nameZh = String(item.titleZh || item.TitleZh || item.title || name);
    const offset = Number(item.offset ?? item.Offset ?? item.eqOffset ?? 0);
    let bands = createDefaultBands();

    const rawList = item.eqList || item.eq_list || item.eqParam || item.params;
    if (Array.isArray(rawList) && rawList.length > 0) {
      bands = rawList.slice(0, 10).map((b) =>
        sanitizeBand({
          freq: b.freq ?? b.frequency ?? b.f ?? 1000,
          q: b.q ?? b.Q ?? 0.75,
          gain: b.gain ?? b.Gain ?? b.g ?? 0,
          filterType: b.filterType ?? b.type ?? FILTER_TYPES.PK,
        })
      );
      while (bands.length < 10) bands.push(createDefaultBands()[bands.length]);
    }
    return { tagId, name, nameZh, category: 'def', verified: true, offset, bands };
  });
}
