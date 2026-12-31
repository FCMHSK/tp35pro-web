# TP35 Pro Web（WebHID 免登录离线控制台）

纯静态、零构建、零依赖、免登录的 **EPZ TP35 Pro** USB 解码耳放（小尾巴）控制工具。参考 **`FCMHSK/aura-ble-web`** 的 **Apple Human Interface Guidelines (HIG)** 设计标准构建，保留官方 WalkPlay 网页驱动的核心硬件调试能力，支持 **PWA**、**本地一键启动**与 **GitHub Pages 直接部署**。

> 所有硬件参数（10 段 PEQ、DAC 工作模式、高低增益、声道平衡、5 种数字滤波、MIC 增益）均直接写入小尾巴板载存储；点击「**写入 Flash**」后，拔下插手机/平板/游戏机依然生效。

## 设计标准与界面架构

遵循 Apple HIG 风格：
- **毛玻璃导航栏 + 底部 3 标签栏**：`设备` / `调音` / `设置`
- **双色主题**：纯黑 OLED 深色模式与干净浅色模式（支持 `跟随系统 / 浅色 / 深色`）
- **3 款金属机身配色预览**：`曜石黑` / `月光银` / `幻彩渐变`（内联 SVG 精细还原双 `CS43198` 透明视窗、金迹电路与 `3.5mm / 4.4mm` 插孔）
- **3 步首次使用引导弹窗**：支持一键 `连接真机` 或 `先体验演示模式`
- **PWA 支持**：内置 `manifest.json` 与 `assets/icon.svg`，可添加到桌面独立窗口运行
- **纯本地零账号**：无后台、无遥测，自定义预设与外观偏好仅保存在浏览器 `localStorage`（MIT 开源协议）

## 主要功能

1. **设备页（`设备`）**
   - **硬件 Hero Stage**：机身状态实时展示 + 环形增益/模式仪表 + 一键 `写入 Flash` + 机身外观切换
   - **DAC 硬件输出**：`Class-H`（省电）/ `Class-AB`（高性能）、`Low` / `High` 增益、左右声道平衡（`±15 dB`）
   - **5 格数字滤波器选择器**：`FAST-LL` / `FAST-PC` / `SLOW-LL` / `SLOW-PC` / `NON OS` + 随主题自适应的频响滚降 / 脉冲响应图示
   - **快捷 EQ 预设条**：一键切换试听并直达调音页
2. **调音页（`调音`）**
   - **交互式频响曲线画布**：支持直接拖拽节点调整频点与增益，总增益 `Pre-Gain (-16 ~ +6 dB)`
   - **实时 RAM 试听开关** + **`写入硬件 Flash`**（带进度条，提交 RAM 后等待 `1000ms` 固化写入 Flash）
   - **10 段精调**：横向 10 段胶囊选择器 + 单段精调面板（`PK / LS / HS / LP / HP`）+ 可折叠「展开全部 10 段」总览表
   - **预设与导入导出**：内置 `Standard` / `CSGO` / `HiFi Music` 实测参数及游戏/Hi-Fi 曲线、本地自定义预设（Tag ID `100..250`）、**AutoEQ / EqualizerAPO `.txt`** 与 **JSON** 导入/导出、可选 WalkPlay 官方接口免登录同步
   - **声学测试与本地试听**：粉红噪声、白噪声、20–20kHz 扫频、左右声道、1kHz 正弦波及本地 MP3/WAV/FLAC 播放
3. **设置页（`设置`）**
   - **外观与机身配色**：3 色机身金属色板、主题切换（跟随系统 / 浅色 / 深色）、中英双语切换
   - **麦克风与监听**：MIC 增益偏置（`-15 ~ +15`，支持实时应用与写入 Flash）、本地 Web Audio 左右声道电平监听、AI ENC 不支持提示
   - **连接与调试**：演示模式开关、使用引导、可折叠 **HID TX/RX 十六进制协议日志**（支持复制/清空）、硬件重置确认弹窗
   - **设备信息与免责声明**：型号、VID/PID、固件版本、通信方案与开源声明

## 浏览器要求

- 必须使用支持 **WebHID** 的 Chromium 内核浏览器（**Google Chrome** 或 **Microsoft Edge**）。
- 必须通过 `http://127.0.0.1` / `http://localhost` 或 `https://` 访问（**不要**直接以 `file://` 方式打开 `index.html`）。

## 本地使用

### 方式 1：macOS 双击启动（推荐）
直接双击 `start.command`（或在终端运行 `./start.command`），自动寻找空闲端口启动服务并打开 Chrome/Edge。

### 方式 2：命令行启动
```bash
cd TP35Pro-Controller
python3 -m http.server 8765 --bind 127.0.0.1
```
在 Chrome / Edge 打开 `http://127.0.0.1:8765/`。

## 部署到 GitHub Pages（零构建，3 步）

1. 在 GitHub 新建仓库（如 `tp35pro-web`），推送到 `main` 分支：
   ```bash
   git add .
   git commit -m "Initial commit: TP35 Pro Web (Apple HIG)"
   git remote add origin https://github.com/<你的用户名>/tp35pro-web.git
   git push -u origin main
   ```
2. 进入仓库 **Settings → Pages → Build and deployment**，选择 **Source: Deploy from a branch (`main` / root)** 或 **GitHub Actions**（已内置 `.github/workflows/pages.yml`）。
3. 部署完成后访问 `https://<你的用户名>.github.io/tp35pro-web/` 即可免登录控制 `TP35 Pro`。

## 运行单元测试

```bash
node tests/protocol.test.mjs
```

## TP35 Pro WebHID 协议速查（Report ID `0x4B` / 75）

| 设备信息 | 数值 |
|---|---|
| VID / PID | `0x3302` / `0x43E6` |
| Usage Page | `0xFF01` |
| Report ID | `0x4B` (`75`) |
| 芯片方案 | TTGK / WalkPlay `CB` (`SchemeNo = 16`) |
| DSP 采样率 | `96000 Hz` |

| 功能 | 方向 | 指令帧 |
|---|---|---|
| 固件版本 | 读 | `[0x80, 0x0C]` |
| 当前 EQ Tag ID | 读 | `[0x80, 0x09, 0x00]` |
| 写入 PEQ 频段 (0..9) | 写 | 36 字节 `[0x01, 0x09, 0x18, 0x00, idx, 0x00, 0x00, biquad×20, freqLE×2, Q8.8×2, Gain8.8×2, type, offset, tagId]` |
| 设置 Pre-Gain (`-16..+6`) | 写 | `[0x01, 0x03, 0x02, 0x00, offset & 0xFF]` |
| 提交到 RAM | 写 | `[0x01, 0x0A, 0x04, 0x00, 0x00, 0xFF, 0xFF]` |
| 固化写入 Flash | 写 | `[0x01, 0x01, 0x00]`（RAM 提交后等待 `1000ms`） |
| DAC 数字滤波器 (`1..5`) | 读 / 写 | `[0x80, 0x11]` / `[0x01, 0x11, 0x01, code]` |
| DAC 工作模式 (`0`=H, `1`=AB) | 读 / 写 | `[0x80, 0x1D]` / `[0x01, 0x1D, 0x01, mode]` |
| 输出增益 (`0`=Low, `1`=High) | 读 / 写 | `[0x80, 0x19]` / `[0x01, 0x19, 0x01, mode]` |
| 声道平衡 | 读 / 写 | `[0x80, 0x16, 0x02, ch, 0x00]` / `[0x01, 0x16, 0x04, ch, rst, (-atten)&0xFF, 0x00]` |
| MIC 偏置 (`-15..+15`) | 读 / 写 | `[0x80, 0x02, 0x00]` / `[0x01, 0x02, 0x02, 0x80, offset & 0xFF]` |

> 注：TP35 Pro 固件在读取 MIC Offset (`0x02`) 与 EQ Offset (`0x03`) 时存在 `0x02 ↔ 0x03` 响应命令号互换现象，协议解析器已兼容处理并在日志中标注。
