/**
 * TP35 Pro Web — Apple HIG WebHID Controller
 * Pure local ES module, zero dependencies, zero login.
 */

import {
  BAND_LIMITS,
  FILTER_TYPE_NAMES,
  clamp,
  createDefaultBands,
  exportEqualizerAPO,
  parseEqualizerAPO,
  sanitizeBand,
} from './biquad.js';
import { DAC_FILTERS, DEVICE_PID, DEVICE_VID, TP35ProController } from './protocol.js';
import {
  CURATED_HIFI_PRESETS,
  DEFAULT_PRESETS,
  cacheTagSnapshot,
  loadCustomPresets,
  loadPrefs,
  loadTagSnapshot,
  nextCustomTagId,
  saveCustomPresets,
  savePrefs,
  syncOfficialPresets,
} from './presets.js';
import { DACFilterChart, EQChart, getBandColor } from './chart.js';
import { MicMonitor, TestSignalPlayer } from './audioTest.js';

/* -------------------- i18n -------------------- */

const I18N = {
  zh: {
    statusDisconnected: '未连接',
    statusConnected: '已连接',
    statusDemo: '演示模式',
    btnConnect: '连接真机',
    btnDisconnect: '断开连接',
    hidWarning: '当前浏览器不支持 WebHID（请使用 Chrome / Edge 并通过 localhost 或 HTTPS 打开）。可先点击「演示模式」完整体验界面。',
    devicePageTitle: '我的设备',
    devicePageSub: '非官方 · 纯本地 WebHID 控制工具，免登录',
    btnQuickFlash: '写入 Flash',
    dacHwTitle: 'DAC 硬件输出',
    dacHwSub: '修改后立即通过 WebHID 写入 TP35 Pro 硬件',
    dacWorkModeTitle: '工作模式',
    dacWorkModeShort: 'Class-AB 更稳 · Class-H 省电',
    outGainTitle: '输出增益',
    outGainShort: '耳塞选 Low · 大耳选 High',
    balanceTitle: '左右声道平衡',
    btnCenter: '居中',
    btnZero: '归零',
    balanceCentered: '居中 (0 dB)',
    dacFilterTitle: '数字滤波器',
    quickPresetTitle: '快捷 EQ 预设',
    quickPresetSub: '点击即切换试听，进入「调音」页可精调 10 段曲线',
    gotoEq: '去精调 ›',
    eqPageTitle: '参数均衡器',
    eqPageSub: '10 段硬件 PEQ · DSP 96 kHz · 写入 Flash 后插手机生效',
    eqCurveTitle: '频响曲线',
    eqDragHint: '可拖动节点调整',
    preGainLabel: '总增益 Pre-Gain',
    liveRamLabel: '拖动时实时写入 RAM 试听',
    btnApplyRam: '应用到内存 (试听)',
    btnSaveFlash: '写入硬件 Flash',
    btnFlatEq: '平直归零',
    bandsTitle: '10 段精调',
    expandAllBands: '展开全部 10 段',
    collapseAllBands: '收起总览',
    btnBandZero: '此段归零',
    colBand: '段',
    colFilter: '类型',
    colFreq: '频点 (Hz)',
    colQ: 'Q 值',
    colGain: '增益 Gain (dB)',
    ptabDef: '内置预设',
    ptabCustom: '本地自定义',
    ptabIo: '导入导出',
    defSectionTitle: '官方预设槽位 (DEF)',
    hifiSectionTitle: 'Hi-Fi 推荐曲线',
    customNamePh: '输入新预设名称...',
    btnSaveCustom: '保存',
    ioApoTitle: 'AutoEQ / EqualizerAPO (.txt)',
    ioApoSub: '兼容 Squiglink / AutoEQ 导出格式',
    ioJsonTitle: '本地预设备份 (JSON)',
    ioJsonSub: '备份或迁移全部自定义预设',
    ioSyncTitle: '可选：从 WalkPlay 同步官方预设',
    ioSyncHint: '免登录拉取官方服务器上的 TP35 Pro 预设列表；若被跨域拦截或离线则保留本地预设。',
    btnSyncOfficial: '同步官方预设',
    btnImport: '导入',
    btnExport: '导出',
    sigTitle: '声学测试与本地试听',
    btnStop: '停止',
    sigPink: '粉红噪声',
    sigWhite: '白噪声',
    sigSweep: '扫频',
    sigLr: '左右声道',
    sigSine: '1kHz',
    sigFile: '本地音频',
    sigVolLabel: '音量',
    sigLoopLabel: '循环',
    btnLoadAudio: '选择 MP3 / WAV / FLAC ›',
    settingsPageTitle: '设置',
    groupAppearance: '外观与语言',
    themeTitle: '主题',
    themeAuto: '跟随系统',
    themeLight: '浅色',
    themeDark: '深色',
    langTitle: '语言',
    groupMic: '麦克风与监听',
    micOffsetTitle: '麦克风增益偏置',
    btnMicApply: '实时应用',
    btnMicSaveFlash: '写入 Flash',
    btnReset: '重置',
    micOffsetHint: 'TP35 Pro 仅在插入带麦 3.5mm TRRS 线控耳机时激活麦克风。',
    micMonitorTitle: '本地电平监听 (Web Audio)',
    micOff: '已关闭',
    micOn: '监听中',
    btnMicMonitorStart: '开启电平监听',
    btnMicMonitorStop: '关闭电平监听',
    encTitle: 'AI ENC 降噪',
    encUnsupported: '硬件不支持',
    groupDebug: '连接与调试',
    demoRowStart: '开启演示模式',
    demoRowStop: '退出演示模式',
    helpRow: '使用引导',
    logRow: 'HID 协议调试日志',
    btnHwReset: '硬件重置 (清空并写回 Flash)',
    logTitle: 'HID TX/RX 帧日志 (0x4B)',
    btnCopy: '复制',
    btnClear: '清空',
    btnClose: '收起',
    groupAbout: '设备信息与说明',
    infoModel: '设备型号',
    infoFw: '固件版本',
    infoScheme: '通信方案',
    disclaimerText: '本项目为非官方、免费、纯本地运行的 WebHID 工具（MIT 开源协议）。不收集账号或遥测数据，所有自定义预设仅保存于浏览器 localStorage，硬件参数直接写入 TP35 Pro 板载存储。',
    tabDevice: '设备',
    tabEq: '调音',
    tabSettings: '设置',
    onbTitle: '欢迎使用 TP35 Pro 控制台',
    onbSub: '免登录、纯本地 WebHID 调音工具，支持离线与手机通用。',
    onbS1Title: '插入 TP35 Pro 小尾巴',
    onbS1Desc: '通过 USB-C 连接到 Mac / PC，并确保未同时占用官方调音网页。',
    onbS2Title: 'Chrome / Edge 授权连接',
    onbS2Desc: '点击右上角「连接真机」，在浏览器弹窗中选择 TP35 Pro 即可。',
    onbS3Title: '写入 Flash 断电保存',
    onbS3Desc: '调好 10 段 PEQ 或滤波后点击「写入 Flash」，拔下插手机同样生效。',
    onbTryDemo: '先体验演示模式',
    tryBtn: '试听',
    flashBtn: '写入',
    emptyCustom: '还没有自定义预设，调好 EQ 后在上方输入名称点击「保存」。',
    confirmResetTitle: '确认硬件重置',
    confirmResetBody: '将发送官方 TP35 Pro 重置序列并写回 Flash，确定继续吗？',
    cancel: '取消',
    confirm: '确认重置',
    connectFirst: '请先连接真机或开启演示模式',
    rolloff: '频响滚降',
    impulse: '脉冲响应',
    verifiedTag: '实测',
    localTag: '本地',
    gainLowLabel: '低增益',
    gainHighLabel: '高增益',
  },
  en: {
    statusDisconnected: 'Offline',
    statusConnected: 'Connected',
    statusDemo: 'Demo Mode',
    btnConnect: 'Connect',
    btnDisconnect: 'Disconnect',
    hidWarning: 'WebHID is unavailable (use Chrome / Edge on localhost or HTTPS). Click Demo Mode to explore the UI.',
    devicePageTitle: 'My Device',
    devicePageSub: 'Unofficial local WebHID controller · No login required',
    btnQuickFlash: 'Flash',
    dacHwTitle: 'DAC Hardware Output',
    dacHwSub: 'Changes write directly to TP35 Pro over WebHID',
    dacWorkModeTitle: 'Work Mode',
    dacWorkModeShort: 'Class-AB stability · Class-H eco',
    outGainTitle: 'Output Gain',
    outGainShort: 'Low for IEMs · High for headphones',
    balanceTitle: 'Channel Balance',
    btnCenter: 'Center',
    btnZero: 'Zero',
    balanceCentered: 'Center (0 dB)',
    dacFilterTitle: 'Digital Filter',
    quickPresetTitle: 'Quick EQ Presets',
    quickPresetSub: 'Tap to switch; open EQ tab to fine-tune all 10 bands',
    gotoEq: 'Fine-tune ›',
    eqPageTitle: 'Parametric EQ',
    eqPageSub: '10-Band HW PEQ · 96 kHz DSP · Flash persists on mobile',
    eqCurveTitle: 'Frequency Response',
    eqDragHint: 'Drag nodes to adjust',
    preGainLabel: 'Pre-Gain',
    liveRamLabel: 'Live preview to RAM',
    btnApplyRam: 'Apply to RAM',
    btnSaveFlash: 'Save to Flash',
    btnFlatEq: 'Flatten',
    bandsTitle: '10-Band Editor',
    expandAllBands: 'Show all 10 bands',
    collapseAllBands: 'Hide list',
    btnBandZero: 'Zero band',
    colBand: 'Band',
    colFilter: 'Type',
    colFreq: 'Freq (Hz)',
    colQ: 'Q',
    colGain: 'Gain (dB)',
    ptabDef: 'Built-in',
    ptabCustom: 'Custom',
    ptabIo: 'Import/Export',
    defSectionTitle: 'Official DEF Slots',
    hifiSectionTitle: 'Curated Hi-Fi',
    customNamePh: 'Preset name...',
    btnSaveCustom: 'Save',
    ioApoTitle: 'AutoEQ / EqualizerAPO (.txt)',
    ioApoSub: 'Compatible with Squiglink / AutoEQ',
    ioJsonTitle: 'Local Backup (JSON)',
    ioJsonSub: 'Export or restore all custom presets',
    ioSyncTitle: 'Optional: Sync from WalkPlay API',
    ioSyncHint: 'Fetches official TP35 Pro presets without login; falls back cleanly if blocked.',
    btnSyncOfficial: 'Sync Official',
    btnImport: 'Import',
    btnExport: 'Export',
    sigTitle: 'Test Signals & Audio',
    btnStop: 'Stop',
    sigPink: 'Pink',
    sigWhite: 'White',
    sigSweep: 'Sweep',
    sigLr: 'L / R',
    sigSine: '1kHz',
    sigFile: 'Audio File',
    sigVolLabel: 'Vol',
    sigLoopLabel: 'Loop',
    btnLoadAudio: 'Load MP3 / WAV / FLAC ›',
    settingsPageTitle: 'Settings',
    groupAppearance: 'Appearance & Language',
    themeTitle: 'Theme',
    themeAuto: 'Auto',
    themeLight: 'Light',
    themeDark: 'Dark',
    langTitle: 'Language',
    groupMic: 'Microphone & Monitor',
    micOffsetTitle: 'Mic Gain Offset',
    btnMicApply: 'Apply',
    btnMicSaveFlash: 'Flash',
    btnReset: 'Reset',
    micOffsetHint: 'TP35 Pro enables the mic path only with a 3.5mm TRRS inline-mic headset.',
    micMonitorTitle: 'Local Level Monitor (Web Audio)',
    micOff: 'Off',
    micOn: 'Active',
    btnMicMonitorStart: 'Start Monitor',
    btnMicMonitorStop: 'Stop Monitor',
    encTitle: 'AI ENC Noise Reduction',
    encUnsupported: 'Unsupported',
    groupDebug: 'Connection & Debug',
    demoRowStart: 'Enable Demo Mode',
    demoRowStop: 'Exit Demo Mode',
    helpRow: 'Quick Guide',
    logRow: 'HID Protocol Log',
    btnHwReset: 'Hardware Reset (Flash)',
    logTitle: 'HID TX/RX Log (0x4B)',
    btnCopy: 'Copy',
    btnClear: 'Clear',
    btnClose: 'Hide',
    groupAbout: 'Device & About',
    infoModel: 'Model',
    infoFw: 'Firmware',
    infoScheme: 'Protocol',
    disclaimerText: 'Unofficial, free, local-only WebHID tool (MIT License). No accounts or telemetry; custom presets stay in browser localStorage and device settings write directly to TP35 Pro.',
    tabDevice: 'Device',
    tabEq: 'EQ',
    tabSettings: 'Settings',
    onbTitle: 'Welcome to TP35 Pro Web',
    onbSub: 'No-login local WebHID controller for desktop and mobile presets.',
    onbS1Title: 'Plug in TP35 Pro',
    onbS1Desc: 'Connect via USB-C and close any other WalkPlay tuning tab.',
    onbS2Title: 'Authorize via Chrome / Edge',
    onbS2Desc: 'Click Connect and pick TP35 Pro from the browser device chooser.',
    onbS3Title: 'Save to Hardware Flash',
    onbS3Desc: 'Click Flash after tuning so your EQ persists when plugged into a phone.',
    onbTryDemo: 'Try Demo Mode First',
    tryBtn: 'Try',
    flashBtn: 'Flash',
    emptyCustom: 'No custom presets yet. Save your current EQ above.',
    confirmResetTitle: 'Hardware Reset',
    confirmResetBody: 'Send the official TP35 Pro reset sequence and commit flat settings to Flash?',
    cancel: 'Cancel',
    confirm: 'Reset',
    connectFirst: 'Connect device or start Demo Mode first',
    rolloff: 'Roll-off',
    impulse: 'Impulse',
    verifiedTag: 'Verified',
    localTag: 'Local',
    gainLowLabel: 'Low',
    gainHighLabel: 'High',
  },
};

/* -------------------- State -------------------- */

const controller = new TP35ProController();
const signalPlayer = new TestSignalPlayer();
const savedPrefs = loadPrefs();
const systemLightQuery = window.matchMedia('(prefers-color-scheme: light)');

const state = {
  lang: savedPrefs.lang,
  theme: savedPrefs.theme, // 'auto' | 'light' | 'dark'
  liveRam: savedPrefs.liveRam,
  onboarded: savedPrefs.onboarded,
  bands: createDefaultBands(),
  offsetDb: 0,
  activeTagId: 3,
  activePresetName: 'HiFi Music',
  activeBand: 0,
  showAllBands: false,
  defPresets: DEFAULT_PRESETS.map((p) => ({ ...p, bands: p.bands.map((b) => ({ ...b })) })),
  customPresets: loadCustomPresets(),
  dacWorkMode: 1, // 0=Class-H, 1=Class-AB
  outputGainHigh: false,
  dacFilter: 1,
  balance: 0,
  micOffset: 7,
  fwVersion: '--',
  busy: false,
  logs: [],
};

let eqChart = null;
let dacChart = null;
let micMonitor = null;
let liveRamTimer = null;

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const t = (key) => I18N[state.lang]?.[key] || I18N.zh[key] || key;

function persistPrefs() {
  savePrefs({
    lang: state.lang,
    theme: state.theme,
    liveRam: state.liveRam,
    onboarded: state.onboarded,
  });
}

function toast(msg, type = 'info') {
  const container = $('#toast-container');
  while (container.children.length >= 2) container.removeChild(container.firstChild);
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}

/* -------------------- Theme & Finish -------------------- */

function resolveTheme() {
  if (state.theme === 'light') return 'light';
  if (state.theme === 'dark') return 'dark';
  return systemLightQuery.matches ? 'light' : 'dark';
}

function applyTheme() {
  document.documentElement.dataset.theme = resolveTheme();
  $$('#theme-seg .seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === state.theme);
  });
  requestAnimationFrame(() => {
    eqChart?.redraw();
    dacChart?.redraw();
  });
}

/* -------------------- Modals -------------------- */

function showOnboarding() {
  $('#onboarding-backdrop').classList.remove('hidden');
}

function hideOnboarding() {
  $('#onboarding-backdrop').classList.add('hidden');
  if (!state.onboarded) {
    state.onboarded = true;
    persistPrefs();
  }
}

function showConfirmModal(title, body, onConfirm) {
  $('#modal-title').textContent = title;
  $('#modal-body').textContent = body;
  const actions = $('#modal-actions');
  actions.innerHTML = '';

  const cancel = document.createElement('button');
  cancel.className = 'pill-btn pill-neutral btn-sm';
  cancel.textContent = t('cancel');
  cancel.onclick = () => $('#modal-backdrop').classList.add('hidden');

  const ok = document.createElement('button');
  ok.className = 'pill-btn btn-sm';
  ok.style.background = 'var(--red)';
  ok.style.color = '#fff';
  ok.textContent = t('confirm');
  ok.onclick = () => {
    $('#modal-backdrop').classList.add('hidden');
    onConfirm();
  };
  actions.append(cancel, ok);
  $('#modal-backdrop').classList.remove('hidden');
}

/* -------------------- UI Sync & Render -------------------- */

function applyLanguage() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  $$('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  $$('[data-i18n-placeholder]').forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
  $('#btn-lang').textContent = state.lang === 'zh' ? '中' : 'EN';
  $$('#lang-seg .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.lang === state.lang));

  dacChart?.setLabels({ rolloff: t('rolloff'), impulse: t('impulse'), nyquist: '0.5 fs', time: 't' });
  updateStatusUI();
  updateHeroTelemetry();
  renderFilterTiles();
  renderQuickPresets();
  renderBandPills();
  renderFocusedBand();
  renderBandsTable();
  renderPresets();
  updateBalanceUI();
}

function switchTab(tab) {
  $$('.tabbar-btn').forEach((b) => {
    const active = b.dataset.tab === tab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
  $$('.tab-view').forEach((v) => v.classList.toggle('active', v.id === `view-${tab}`));
  if (tab === 'device') dacChart?.resize();
  if (tab === 'eq') eqChart?.resize();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function updateStatusUI() {
  const pill = $('#status-pill');
  const txt = $('#status-text');
  const cta = $('#btn-connect-label');
  const connectBtn = $('#btn-connect');
  const iconConnect = $('#icon-connect');
  const iconDisconnect = $('#icon-disconnect');
  const heroCard = $('#hero-card');
  const demoRowLabel = $('#demo-row-label');

  pill.classList.remove('connected', 'demo', 'disconnected');
  heroCard.classList.remove('live');
  connectBtn.classList.remove('connected');

  if (controller.mode === 'hid') {
    pill.classList.add('connected');
    heroCard.classList.add('live');
    connectBtn.classList.add('connected');
    iconConnect.classList.add('hidden');
    iconDisconnect.classList.remove('hidden');
    txt.textContent = t('statusConnected');
    cta.textContent = t('btnDisconnect');
    demoRowLabel.textContent = t('demoRowStart');
  } else if (controller.mode === 'demo') {
    pill.classList.add('demo');
    heroCard.classList.add('live');
    iconConnect.classList.remove('hidden');
    iconDisconnect.classList.add('hidden');
    txt.textContent = t('statusDemo');
    cta.textContent = t('btnConnect');
    demoRowLabel.textContent = t('demoRowStop');
  } else {
    pill.classList.add('disconnected');
    iconConnect.classList.remove('hidden');
    iconDisconnect.classList.add('hidden');
    txt.textContent = t('statusDisconnected');
    cta.textContent = t('btnConnect');
    demoRowLabel.textContent = t('demoRowStart');
  }

  $('#meta-fw').textContent = `FW ${state.fwVersion}`;
  $('#settings-fw').textContent = state.fwVersion;
  $('#meta-vidpid').textContent = `0x${DEVICE_VID.toString(16).toUpperCase()} : 0x${DEVICE_PID.toString(16).toUpperCase()}`;
  updateHeroTelemetry();
}

function updateHeroTelemetry() {
  const modeStr = state.dacWorkMode ? 'Class-AB' : 'Class-H';
  const gainStr = state.outputGainHigh ? t('gainHighLabel') : t('gainLowLabel');
  const filterObj = DAC_FILTERS.find((f) => f.code === state.dacFilter) || DAC_FILTERS[0];

  $('#hero-status-text').textContent = `${modeStr} · ${gainStr}`;
  $('#hero-status-badge').classList.toggle('live', controller.mode !== 'disconnected');
  $('#hero-preset-pill').textContent = state.activePresetName;
  $('#active-preset-badge').textContent = `${state.activePresetName} · #${state.activeTagId}`;

  $('#ring-gain-val').textContent = state.outputGainHigh ? 'HIGH' : 'LOW';
  $('#ring-mode-val').textContent = modeStr;
  $('#ring-filter-caption').textContent = filterObj.key;
  $('#ring-pregain-caption').textContent = `Pre-Gain ${state.offsetDb > 0 ? '+' : ''}${state.offsetDb} dB`;

  // Progress ring visually reflects High vs Low gain & Class-AB vs H
  const ring = $('#ring-progress');
  const pct = state.outputGainHigh ? (state.dacWorkMode ? 0.90 : 0.72) : (state.dacWorkMode ? 0.56 : 0.38);
  ring.style.strokeDashoffset = String(314.16 * (1 - pct));
  ring.style.stroke = state.outputGainHigh ? 'var(--orange)' : 'var(--cyan)';
}

function renderFilterTiles() {
  const wrap = $('#dac-filter-tiles');
  wrap.innerHTML = '';
  const activeObj = DAC_FILTERS.find((f) => f.code === state.dacFilter) || DAC_FILTERS[0];
  $('#dac-filter-desc').textContent = state.lang === 'zh' ? activeObj.descZh : activeObj.descEn;

  DAC_FILTERS.forEach((f) => {
    const btn = document.createElement('button');
    btn.className = `filter-tile ${state.dacFilter === f.code ? 'active' : ''}`;
    btn.innerHTML = `<span class="filter-tile-key">${f.key}</span><span class="filter-tile-sub">${state.lang === 'zh' ? f.zh.slice(0, 4) : f.code}</span>`;
    btn.onclick = async () => {
      state.dacFilter = f.code;
      renderFilterTiles();
      updateHeroTelemetry();
      dacChart?.setFilter(f.code);
      if (controller.mode !== 'disconnected') {
        try {
          await controller.setDacFilter(f.code);
          toast(`${f.key}`, 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
      }
    };
    wrap.appendChild(btn);
  });
}

function updateDacModeUI() {
  $$('#dac-mode-group .seg-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.mode) === state.dacWorkMode));
  $$('#dac-gain-group .seg-btn').forEach((b) => b.classList.toggle('active', (Number(b.dataset.gain) === 1) === state.outputGainHigh));
  updateHeroTelemetry();
}

function updateBalanceUI() {
  const v = state.balance;
  $('#balance-slider').value = String(v);
  if (v === 0) $('#balance-value').textContent = t('balanceCentered');
  else if (v < 0) $('#balance-value').textContent = `L +${-v} dB`;
  else $('#balance-value').textContent = `R +${v} dB`;
}

function updateOffsetUI() {
  $('#eq-offset-slider').value = String(state.offsetDb);
  $('#eq-offset-value').textContent = `${state.offsetDb > 0 ? '+' : ''}${state.offsetDb} dB`;
  updateHeroTelemetry();
}

function updateMicUI() {
  $('#mic-offset-slider').value = String(state.micOffset);
  $('#mic-offset-value').textContent = `${state.micOffset > 0 ? '+' : ''}${state.micOffset}`;
}

/* -------------------- Frequency Log Slider Mapping -------------------- */

function freqToSlider(f) {
  return Math.round((Math.log10(clamp(f, 20, 20000) / 20) / Math.log10(1000)) * 1000);
}

function sliderToFreq(v) {
  return Math.round(20 * Math.pow(1000, clamp(v, 0, 1000) / 1000));
}

function fmtFreq(f) {
  return f >= 1000 ? `${(f / 1000).toFixed(f % 1000 === 0 ? 0 : 1)}k` : `${f}`;
}

/* -------------------- 10-Band Pill Selector + Focused Editor -------------------- */

function renderBandPills() {
  const grid = $('#band-pill-grid');
  grid.innerHTML = '';
  state.bands.forEach((b, i) => {
    const btn = document.createElement('button');
    btn.className = `band-pill ${i === state.activeBand ? 'active' : ''}`;
    const gStr = `${b.gain > 0 ? '+' : ''}${Number(b.gain).toFixed(1)}`;
    btn.innerHTML = `
      <span class="bp-num"><span class="bp-dot" style="background:${getBandColor(i)}"></span>B${i + 1}</span>
      <span class="bp-freq">${fmtFreq(b.freq)}</span>
      <span class="bp-gain">${gStr}</span>
    `;
    btn.onclick = () => selectBand(i);
    grid.appendChild(btn);
  });
}

function renderFocusedBand() {
  const i = state.activeBand;
  const b = state.bands[i];
  if (!b) return;
  $('#focused-band-title').innerHTML = `<span style="color:${getBandColor(i)}">●</span> Band ${i + 1} · ${FILTER_TYPE_NAMES[b.filterType]}`;
  $$('#focused-filter-seg .seg-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.ftype) === b.filterType);
  });
  $('#focused-freq-num').value = String(b.freq);
  $('#focused-freq-slider').value = String(freqToSlider(b.freq));
  $('#focused-q-num').value = Number(b.q).toFixed(2);
  $('#focused-q-slider').value = String(b.q);
  $('#focused-gain-num').value = Number(b.gain).toFixed(1);
  $('#focused-gain-slider').value = String(b.gain);
}

function renderBandsTable() {
  const tbody = $('#eq-bands-body');
  tbody.innerHTML = '';
  state.bands.forEach((b, i) => {
    const tr = document.createElement('tr');
    if (i === state.activeBand) tr.classList.add('active-row');
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td>B${i + 1}</td>
      <td>${FILTER_TYPE_NAMES[b.filterType]}</td>
      <td>${b.freq}</td>
      <td>${Number(b.q).toFixed(2)}</td>
      <td>${b.gain > 0 ? '+' : ''}${Number(b.gain).toFixed(1)}</td>
    `;
    tr.onclick = () => selectBand(i);
    tbody.appendChild(tr);
  });
}

function selectBand(idx) {
  state.activeBand = idx;
  renderBandPills();
  renderFocusedBand();
  renderBandsTable();
  eqChart?.setState(state.bands, state.offsetDb, idx);
}

function updateActiveBand(patch, commit = false) {
  const i = state.activeBand;
  state.bands[i] = sanitizeBand({ ...state.bands[i], ...patch });
  renderBandPills();
  renderFocusedBand();
  renderBandsTable();
  eqChart?.setState(state.bands, state.offsetDb, i);
  if (commit) scheduleLiveRam();
}

/* -------------------- Presets -------------------- */

function renderQuickPresets() {
  const wrap = $('#quick-preset-list');
  wrap.innerHTML = '';
  const all = [...state.defPresets.slice(0, 6), ...state.customPresets.slice(0, 4)];
  all.forEach((p) => {
    const btn = document.createElement('button');
    btn.className = `quick-chip ${p.tagId === state.activeTagId ? 'active' : ''}`;
    btn.textContent = state.lang === 'zh' ? p.nameZh || p.name : p.name;
    btn.onclick = () => loadPreset(p, 'ram');
    wrap.appendChild(btn);
  });
}

function renderPresetList(sel, list, isCustom = false) {
  const wrap = $(sel);
  wrap.innerHTML = '';
  if (!list.length) {
    wrap.innerHTML = `<div class="empty-state">${t('emptyCustom')}</div>`;
    return;
  }
  list.forEach((p) => {
    const item = document.createElement('div');
    item.className = `preset-item ${p.tagId === state.activeTagId && !isCustom ? 'active' : ''}`;

    const info = document.createElement('div');
    info.className = 'preset-info';
    const name = document.createElement('div');
    name.className = 'preset-name';
    name.textContent = state.lang === 'zh' ? p.nameZh || p.name : p.name;
    const meta = document.createElement('div');
    meta.className = 'preset-meta';
    meta.textContent = isCustom
      ? `Tag #${p.tagId} · Preamp ${p.offset >= 0 ? '+' : ''}${p.offset} dB`
      : `Tag #${p.tagId} · ${p.verified ? t('verifiedTag') : t('localTag')}`;
    info.append(name, meta);

    const actions = document.createElement('div');
    actions.className = 'preset-actions';
    const bTry = document.createElement('button');
    bTry.className = 'pill-btn pill-soft btn-sm';
    bTry.textContent = t('tryBtn');
    bTry.onclick = () => loadPreset(p, 'ram');
    const bFlash = document.createElement('button');
    bFlash.className = 'pill-btn pill-amber btn-sm';
    bFlash.textContent = t('flashBtn');
    bFlash.onclick = () => loadPreset(p, 'flash');
    actions.append(bTry, bFlash);

    if (isCustom) {
      const bDel = document.createElement('button');
      bDel.className = 'pill-btn pill-neutral btn-sm';
      bDel.textContent = '✕';
      bDel.onclick = () => {
        state.customPresets = state.customPresets.filter((x) => x.id !== p.id);
        saveCustomPresets(state.customPresets);
        renderPresets();
        renderQuickPresets();
      };
      actions.appendChild(bDel);
    }

    item.append(info, actions);
    wrap.appendChild(item);
  });
}

function renderPresets() {
  renderPresetList('#preset-list-def', state.defPresets, false);
  renderPresetList('#preset-list-hifi', CURATED_HIFI_PRESETS, false);
  renderPresetList('#preset-list-custom', state.customPresets, true);
}

/* -------------------- Hardware Actions -------------------- */

function scheduleLiveRam() {
  if (!state.liveRam || controller.mode === 'disconnected' || state.busy) return;
  if (liveRamTimer) clearTimeout(liveRamTimer);
  liveRamTimer = setTimeout(async () => {
    try {
      await controller.applyEqToRam(state.bands, state.offsetDb, state.activeTagId);
    } catch (err) {
      toast(err.message, 'error');
    }
  }, 120);
}

async function applyCurrentRam() {
  if (controller.mode === 'disconnected') return toast(t('connectFirst'), 'error');
  if (state.busy) return;
  state.busy = true;
  try {
    await controller.applyEqToRam(state.bands, state.offsetDb, state.activeTagId);
    cacheTagSnapshot(state.activeTagId, {
      name: state.activePresetName,
      offset: state.offsetDb,
      bands: state.bands,
    });
    toast(state.lang === 'zh' ? '已应用到内存 (试听)' : 'Applied to RAM', 'success');
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    state.busy = false;
  }
}

async function saveCurrentFlash() {
  if (controller.mode === 'disconnected') return toast(t('connectFirst'), 'error');
  if (state.busy) return;
  state.busy = true;
  const bar = $('#flash-progress');
  const fill = $('#flash-progress-fill');
  const txt = $('#flash-progress-text');
  bar.classList.remove('hidden');
  fill.style.width = '8%';
  $('#hero-card').classList.add('flashing');

  try {
    await controller.saveEqToFlash(state.bands, state.offsetDb, state.activeTagId, (prog) => {
      if (prog.stage === 'bands') {
        fill.style.width = `${Math.round((prog.current / prog.total) * 55)}%`;
        txt.textContent = state.lang === 'zh' ? `写入频段 ${prog.current}/${prog.total}...` : `Band ${prog.current}/${prog.total}...`;
      } else if (prog.stage === 'offset') {
        fill.style.width = '64%';
        txt.textContent = 'Pre-Gain...';
      } else if (prog.stage === 'ram') {
        fill.style.width = '74%';
        txt.textContent = 'RAM commit...';
      } else if (prog.stage === 'wait') {
        fill.style.width = '84%';
        txt.textContent = state.lang === 'zh' ? '等待硬件同步...' : 'Syncing DSP...';
      } else if (prog.stage === 'flash') {
        fill.style.width = '94%';
        txt.textContent = state.lang === 'zh' ? '固化写入 Flash...' : 'Flashing...';
      } else if (prog.stage === 'done') {
        fill.style.width = '100%';
        txt.textContent = state.lang === 'zh' ? '已完成！插手机生效' : 'Saved to Flash!';
      }
    });
    cacheTagSnapshot(state.activeTagId, {
      name: state.activePresetName,
      offset: state.offsetDb,
      bands: state.bands,
    });
    toast(state.lang === 'zh' ? '已写入硬件 Flash（断电保存）' : 'Saved to Flash (persists offline)', 'success');
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    state.busy = false;
    $('#hero-card').classList.remove('flashing');
    setTimeout(() => bar.classList.add('hidden'), 1600);
  }
}

async function loadPreset(preset, target = 'ram') {
  state.bands = preset.bands.map(sanitizeBand);
  state.offsetDb = clamp(Math.round(preset.offset || 0), BAND_LIMITS.offsetMin, BAND_LIMITS.offsetMax);
  state.activeTagId = preset.tagId ?? 100;
  state.activePresetName = state.lang === 'zh' ? preset.nameZh || preset.name : preset.name;
  updateOffsetUI();
  renderBandPills();
  renderFocusedBand();
  renderBandsTable();
  renderPresets();
  renderQuickPresets();
  eqChart?.setState(state.bands, state.offsetDb, state.activeBand);

  if (controller.mode === 'disconnected') {
    toast(state.activePresetName, 'info');
    return;
  }
  if (target === 'flash') await saveCurrentFlash();
  else await applyCurrentRam();
}

function appendLog(entry) {
  state.logs.push(entry);
  if (state.logs.length > 300) state.logs.shift();
  $('#log-count').textContent = String(state.logs.length);
  const list = $('#log-list');
  const row = document.createElement('div');
  row.className = 'log-row';
  row.innerHTML = `
    <span class="log-time">${entry.time.toTimeString().slice(0, 8)}</span>
    <span class="log-dir ${entry.direction.toLowerCase()}">${entry.direction}</span>
    <span class="log-hex">${entry.hex}</span>
    <span class="log-note">${entry.note || ''}</span>
  `;
  list.appendChild(row);
  while (list.children.length > 300) list.removeChild(list.firstChild);
  list.scrollTop = list.scrollHeight;
}

/* -------------------- Controller Events -------------------- */

controller.on('status', (info) => {
  updateStatusUI();
  if (info.reason === 'unplugged') {
    toast(state.lang === 'zh' ? 'TP35 Pro 已断开' : 'TP35 Pro unplugged', 'error');
  }
});

controller.on('log', appendLog);

controller.on('report', (msg) => {
  if (msg.type === 'version') {
    state.fwVersion = msg.version;
    updateStatusUI();
  } else if (msg.type === 'eqTagId') {
    state.activeTagId = msg.tagId;
    const cached = loadTagSnapshot(msg.tagId);
    const match = state.defPresets.find((p) => p.tagId === msg.tagId) || state.customPresets.find((p) => p.tagId === msg.tagId);
    if (cached && cached.bands?.length === 10) {
      state.bands = cached.bands.map(sanitizeBand);
      state.offsetDb = cached.offset || 0;
      state.activePresetName = cached.name || `Tag #${msg.tagId}`;
    } else if (match) {
      state.bands = match.bands.map(sanitizeBand);
      state.offsetDb = match.offset || 0;
      state.activePresetName = state.lang === 'zh' ? match.nameZh || match.name : match.name;
    } else {
      state.activePresetName = `Tag #${msg.tagId}`;
    }
    updateOffsetUI();
    renderBandPills();
    renderFocusedBand();
    renderBandsTable();
    renderPresets();
    renderQuickPresets();
    eqChart?.setState(state.bands, state.offsetDb, state.activeBand);
  } else if (msg.type === 'eqOffset') {
    state.offsetDb = clamp(msg.offset, BAND_LIMITS.offsetMin, BAND_LIMITS.offsetMax);
    updateOffsetUI();
    eqChart?.setState(state.bands, state.offsetDb, state.activeBand);
  } else if (msg.type === 'micOffset') {
    state.micOffset = clamp(msg.offset, -15, 15);
    updateMicUI();
  } else if (msg.type === 'dacFilter') {
    state.dacFilter = clamp(msg.code, 1, 5);
    renderFilterTiles();
    updateHeroTelemetry();
    dacChart?.setFilter(state.dacFilter);
  } else if (msg.type === 'dacWorkMode') {
    state.dacWorkMode = msg.mode ? 1 : 0;
    updateDacModeUI();
  } else if (msg.type === 'outputGain') {
    state.outputGainHigh = Boolean(msg.high);
    updateDacModeUI();
  } else if (msg.type === 'balance') {
    if (msg.channel === 0 && msg.value > 0) state.balance = msg.value;
    else if (msg.channel === 1 && msg.value < 0) state.balance = msg.value;
    else if (msg.channel === 0 && msg.value === 0 && state.balance > 0) state.balance = 0;
    else if (msg.channel === 1 && msg.value === 0 && state.balance < 0) state.balance = 0;
    updateBalanceUI();
  }
});

/* -------------------- DOM Event Bindings -------------------- */

async function handleConnectClick() {
  if (controller.mode === 'hid') {
    await controller.disconnect();
    return;
  }
  try {
    const ok = await controller.connect();
    if (ok) {
      hideOnboarding();
      toast(state.lang === 'zh' ? 'TP35 Pro 连接成功' : 'Connected', 'success');
    }
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function handleToggleDemo() {
  if (controller.mode === 'demo') {
    await controller.disconnect();
    toast(state.lang === 'zh' ? '已退出演示模式' : 'Exited demo mode', 'info');
  } else {
    await controller.connectDemo();
    hideOnboarding();
    toast(state.lang === 'zh' ? '演示模式已开启（模拟真实 HID）' : 'Demo mode active', 'info');
  }
}

function bindEvents() {
  $('#btn-connect').onclick = handleConnectClick;
  $('#btn-onb-connect').onclick = handleConnectClick;
  $('#btn-onb-demo').onclick = handleToggleDemo;
  $('#btn-demo-row').onclick = handleToggleDemo;

  $('#btn-help').onclick = showOnboarding;
  $('#btn-help-row').onclick = showOnboarding;
  $('#onboarding-backdrop').onclick = (e) => {
    if (e.target === $('#onboarding-backdrop')) hideOnboarding();
  };

  $('#btn-lang').onclick = () => {
    state.lang = state.lang === 'zh' ? 'en' : 'zh';
    persistPrefs();
    applyLanguage();
  };
  $$('#lang-seg .seg-btn').forEach((b) => {
    b.onclick = () => {
      state.lang = b.dataset.lang;
      persistPrefs();
      applyLanguage();
    };
  });

  $$('#theme-seg .seg-btn').forEach((b) => {
    b.onclick = () => {
      state.theme = b.dataset.theme;
      persistPrefs();
      applyTheme();
    };
  });
  systemLightQuery.addEventListener?.('change', () => {
    if (state.theme === 'auto') applyTheme();
  });

  // Bottom tab bar navigation
  $$('.tabbar-btn').forEach((btn) => (btn.onclick = () => switchTab(btn.dataset.tab)));
  $('#btn-goto-eq').onclick = () => switchTab('eq');

  // Hero quick flash
  $('#btn-hero-flash').onclick = saveCurrentFlash;

  // DAC controls
  $$('#dac-mode-group .seg-btn').forEach((btn) => {
    btn.onclick = async () => {
      state.dacWorkMode = Number(btn.dataset.mode);
      updateDacModeUI();
      if (controller.mode !== 'disconnected') {
        try {
          await controller.setDacWorkMode(state.dacWorkMode);
          toast(state.dacWorkMode ? 'Class-AB' : 'Class-H', 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
      }
    };
  });
  $$('#dac-gain-group .seg-btn').forEach((btn) => {
    btn.onclick = async () => {
      state.outputGainHigh = Number(btn.dataset.gain) === 1;
      updateDacModeUI();
      if (controller.mode !== 'disconnected') {
        try {
          await controller.setOutputGain(state.outputGainHigh);
          toast(state.outputGainHigh ? 'High Gain' : 'Low Gain', 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
      }
    };
  });

  $('#balance-slider').oninput = (e) => {
    state.balance = Number(e.target.value);
    updateBalanceUI();
  };
  $('#balance-slider').onchange = async () => {
    if (controller.mode !== 'disconnected') {
      try {
        await controller.setChannelBalance(state.balance);
      } catch (err) {
        toast(err.message, 'error');
      }
    }
  };
  $('#btn-balance-center').onclick = async () => {
    state.balance = 0;
    updateBalanceUI();
    if (controller.mode !== 'disconnected') {
      await controller.setChannelBalance(0).catch((err) => toast(err.message, 'error'));
      toast(t('balanceCentered'), 'success');
    }
  };

  // EQ Pre-Gain & Actions
  $('#eq-offset-slider').oninput = (e) => {
    state.offsetDb = Number(e.target.value);
    updateOffsetUI();
    eqChart?.setState(state.bands, state.offsetDb, state.activeBand);
  };
  $('#eq-offset-slider').onchange = () => scheduleLiveRam();
  $('#btn-offset-zero').onclick = () => {
    state.offsetDb = 0;
    updateOffsetUI();
    eqChart?.setState(state.bands, state.offsetDb, state.activeBand);
    scheduleLiveRam();
  };

  $('#toggle-live-ram').checked = state.liveRam;
  $('#toggle-live-ram').onchange = (e) => {
    state.liveRam = e.target.checked;
    persistPrefs();
  };

  $('#btn-apply-ram').onclick = applyCurrentRam;
  $('#btn-save-flash').onclick = saveCurrentFlash;
  $('#btn-flat-eq').onclick = () => {
    state.bands = createDefaultBands();
    state.offsetDb = 0;
    state.activePresetName = state.lang === 'zh' ? '平直' : 'Flat';
    updateOffsetUI();
    renderBandPills();
    renderFocusedBand();
    renderBandsTable();
    eqChart?.setState(state.bands, state.offsetDb, state.activeBand);
    scheduleLiveRam();
  };

  // Focused Band Controls
  $$('#focused-filter-seg .seg-btn').forEach((btn) => {
    btn.onclick = () => updateActiveBand({ filterType: Number(btn.dataset.ftype) }, true);
  });
  $('#focused-freq-slider').oninput = (e) => updateActiveBand({ freq: sliderToFreq(Number(e.target.value)) }, false);
  $('#focused-freq-slider').onchange = () => scheduleLiveRam();
  $('#focused-freq-num').onchange = (e) => updateActiveBand({ freq: clamp(e.target.value, 20, 20000) }, true);

  $('#focused-q-slider').oninput = (e) => updateActiveBand({ q: Number(e.target.value) }, false);
  $('#focused-q-slider').onchange = () => scheduleLiveRam();
  $('#focused-q-num').onchange = (e) => updateActiveBand({ q: clamp(e.target.value, 0.1, 10) }, true);

  $('#focused-gain-slider').oninput = (e) => updateActiveBand({ gain: Number(e.target.value) }, false);
  $('#focused-gain-slider').onchange = () => scheduleLiveRam();
  $('#focused-gain-num').onchange = (e) => updateActiveBand({ gain: clamp(e.target.value, -10, 10) }, true);

  $('#btn-focused-zero').onclick = () => updateActiveBand({ gain: 0 }, true);

  $('#btn-toggle-all-bands').onclick = () => {
    state.showAllBands = !state.showAllBands;
    $('#all-bands-wrap').classList.toggle('hidden', !state.showAllBands);
    $('#btn-toggle-all-bands').textContent = state.showAllBands ? t('collapseAllBands') : t('expandAllBands');
  };

  // Preset sub-tabs
  $$('#preset-tabs .seg-btn').forEach((btn) => {
    btn.onclick = () => {
      const target = btn.dataset.ptab;
      $$('#preset-tabs .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.ptab === target));
      $$('.preset-pane').forEach((p) => p.classList.toggle('active', p.id === `ptab-${target}`));
    };
  });

  $('#btn-save-custom').onclick = () => {
    const name = $('#custom-preset-name').value.trim() || `Custom ${state.customPresets.length + 1}`;
    const tagId = nextCustomTagId(state.customPresets);
    state.customPresets.unshift({
      id: `custom_${Date.now()}`,
      tagId,
      name,
      offset: state.offsetDb,
      bands: state.bands.map(sanitizeBand),
      updatedAt: new Date().toISOString(),
    });
    saveCustomPresets(state.customPresets);
    state.activeTagId = tagId;
    state.activePresetName = name;
    $('#custom-preset-name').value = '';
    updateHeroTelemetry();
    renderPresets();
    renderQuickPresets();
    toast(name, 'success');
  };

  // Import/Export AutoEQ .txt & JSON
  $('#btn-import-apo').onclick = () => $('#input-import-apo').click();
  $('#input-import-apo').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = parseEqualizerAPO(await file.text());
    state.bands = parsed.bands;
    state.offsetDb = parsed.offset;
    state.activeTagId = nextCustomTagId(state.customPresets);
    state.activePresetName = file.name.replace(/\.txt$/i, '');
    updateOffsetUI();
    renderBandPills();
    renderFocusedBand();
    renderBandsTable();
    eqChart?.setState(state.bands, state.offsetDb, state.activeBand);
    toast(`${parsed.importedCount} filters imported`, 'success');
    e.target.value = '';
  };
  $('#btn-export-apo').onclick = () => {
    const txt = exportEqualizerAPO({ name: state.activePresetName, offset: state.offsetDb, bands: state.bands });
    downloadText(`${state.activePresetName.replace(/\s+/g, '_')}.txt`, txt, 'text/plain');
  };

  $('#btn-export-json').onclick = () => {
    downloadText(
      'tp35pro_presets.json',
      JSON.stringify({ app: 'TP35Pro-Web', version: 1, customPresets: state.customPresets }, null, 2),
      'application/json'
    );
  };
  $('#btn-import-json').onclick = () => $('#input-import-json').click();
  $('#input-import-json').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      const arr = Array.isArray(json.customPresets) ? json.customPresets : Array.isArray(json) ? json : [];
      arr.forEach((p) => {
        state.customPresets.push({
          id: p.id || `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          tagId: nextCustomTagId(state.customPresets),
          name: String(p.name || 'Imported'),
          offset: Number(p.offset) || 0,
          bands: (p.bands || createDefaultBands()).slice(0, 10).map(sanitizeBand),
          updatedAt: new Date().toISOString(),
        });
      });
      saveCustomPresets(state.customPresets);
      renderPresets();
      renderQuickPresets();
      toast(`+${arr.length}`, 'success');
    } catch {
      toast('Invalid JSON', 'error');
    }
    e.target.value = '';
  };

  $('#btn-sync-official').onclick = async () => {
    $('#sync-status').textContent = '...';
    try {
      const synced = await syncOfficialPresets();
      state.defPresets = synced;
      renderPresets();
      renderQuickPresets();
      $('#sync-status').textContent = `${synced.length} presets synced`;
    } catch (err) {
      $('#sync-status').textContent = `Offline / CORS: ${err.message}`;
    }
  };

  // Acoustic test signals
  $$('.sig-btn').forEach((btn) => {
    btn.onclick = () => {
      const sig = btn.dataset.sig;
      const active = signalPlayer.play(sig);
      $$('.sig-btn').forEach((b) => b.classList.toggle('playing', b.dataset.sig === active));
      if (sig === 'file' && !signalPlayer.fileUrl) $('#input-audio-file').click();
    };
  });
  $('#btn-sig-stop').onclick = () => {
    signalPlayer.stop();
    $$('.sig-btn').forEach((b) => b.classList.remove('playing'));
  };
  $('#sig-volume').oninput = (e) => signalPlayer.setVolume(e.target.value);
  $('#sig-loop').onchange = (e) => signalPlayer.setLoop(e.target.checked);
  $('#btn-load-audio').onclick = () => $('#input-audio-file').click();
  $('#input-audio-file').onchange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    $('#loaded-audio-name').textContent = signalPlayer.loadFile(file);
    e.target.value = '';
  };

  // MIC Controls
  $('#mic-offset-slider').oninput = (e) => {
    state.micOffset = Number(e.target.value);
    updateMicUI();
  };
  $('#btn-mic-apply').onclick = async () => {
    if (controller.mode === 'disconnected') return toast(t('connectFirst'), 'error');
    await controller.setMicOffset(state.micOffset, false).catch((err) => toast(err.message, 'error'));
    toast(`MIC Offset ${state.micOffset}`, 'success');
  };
  $('#btn-mic-save-flash').onclick = async () => {
    if (controller.mode === 'disconnected') return toast(t('connectFirst'), 'error');
    await controller.setMicOffset(state.micOffset, true).catch((err) => toast(err.message, 'error'));
    toast('MIC saved to Flash', 'success');
  };
  $('#btn-mic-reset').onclick = async () => {
    state.micOffset = 0;
    updateMicUI();
    if (controller.mode !== 'disconnected') await controller.setMicOffset(0, false);
  };

  micMonitor = new MicMonitor((l, r) => {
    $('#vu-left').style.width = `${Math.round(l * 100)}%`;
    $('#vu-right').style.width = `${Math.round(r * 100)}%`;
  });
  $('#btn-mic-monitor').onclick = async () => {
    if (micMonitor.running) {
      micMonitor.stop();
      $('#btn-mic-monitor').textContent = t('btnMicMonitorStart');
      $('#mic-monitor-status').textContent = t('micOff');
    } else {
      try {
        await micMonitor.start();
        $('#btn-mic-monitor').textContent = t('btnMicMonitorStop');
        $('#mic-monitor-status').textContent = t('micOn');
      } catch (err) {
        toast(err.message, 'error');
      }
    }
  };

  // Debug Log Drawer & Hardware Reset
  $('#btn-toggle-log').onclick = () => $('#log-drawer').classList.toggle('hidden');
  $('#btn-log-close').onclick = () => $('#log-drawer').classList.add('hidden');
  $('#btn-log-clear').onclick = () => {
    state.logs = [];
    $('#log-list').innerHTML = '';
    $('#log-count').textContent = '0';
  };
  $('#btn-log-copy').onclick = async () => {
    const text = state.logs.map((l) => `${l.time.toTimeString().slice(0, 8)} [${l.direction}] ${l.hex}  # ${l.note}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied', 'success');
    } catch {
      toast('Copy failed', 'error');
    }
  };

  $('#btn-hw-reset').onclick = () => {
    if (controller.mode === 'disconnected') return toast(t('connectFirst'), 'error');
    showConfirmModal(t('confirmResetTitle'), t('confirmResetBody'), async () => {
      try {
        await controller.hardwareReset();
        state.bands = createDefaultBands();
        state.offsetDb = 0;
        state.activeTagId = 1;
        state.activePresetName = 'Standard';
        updateOffsetUI();
        renderBandPills();
        renderFocusedBand();
        renderBandsTable();
        eqChart?.setState(state.bands, state.offsetDb, state.activeBand);
        toast('Reset OK', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  };

  $('#modal-backdrop').onclick = (e) => {
    if (e.target === $('#modal-backdrop')) $('#modal-backdrop').classList.add('hidden');
  };
}

function downloadText(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* -------------------- Init -------------------- */

function init() {
  if (!TP35ProController.isWebHIDSupported()) {
    $('#hid-warning').classList.remove('hidden');
  }

  eqChart = new EQChart($('#eq-canvas'), {
    onSelectBand: (idx) => selectBand(idx),
    onChange: (idx, patch) => {
      state.activeBand = idx;
      state.bands[idx] = sanitizeBand({ ...state.bands[idx], ...patch });
      renderBandPills();
      renderFocusedBand();
      renderBandsTable();
      eqChart?.setState(state.bands, state.offsetDb, idx);
    },
    onCommit: () => scheduleLiveRam(),
  });

  dacChart = new DACFilterChart($('#dac-filter-canvas'));
  dacChart.setFilter(state.dacFilter);

  bindEvents();
  applyTheme();
  applyLanguage();
  updateDacModeUI();
  updateOffsetUI();
  updateMicUI();
  eqChart.setState(state.bands, state.offsetDb, state.activeBand);

  if (!state.onboarded) {
    showOnboarding();
  }

  controller.tryAutoReconnect();
}

init();
