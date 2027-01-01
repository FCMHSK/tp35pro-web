# TP35 Pro Web — Unofficial WebHID Compatibility & PEQ Utility

> **⚠️ 重要声明 / IMPORTANT NOTICE**
> 本项目为**非官方、免费、非商业、无广告、无打赏**的个人开源 **WebHID 兼容性测试与本地音频参数调试工具**，仅用于个人已购硬件的本地互操作性与学习研究。
> 本项目与 **EPZ**、**TTGK Technology**、**深圳市九州电子有限公司（Shenzhen Jiuzhou Electronic Co., Ltd）**、**WalkPlay** 及 **Cirrus Logic** 均无任何隶属、合作、授权、赞助或背书关系。
>
> *This is an **unofficial, free, non-commercial, local-only** WebHID compatibility and personal audio EQ utility created solely for personal hardware interoperability and educational testing. It is **not affiliated with, endorsed by, sponsored by, or authorized by** EPZ, TTGK Technology, Shenzhen Jiuzhou Electronic Co., Ltd, WalkPlay, or Cirrus Logic. All trademarks, product names, and model numbers belong to their respective owners and are used strictly for nominative identification of compatible hardware.*

---

## 免责声明与合规说明（Disclaimer & Legal Notice）

1. **非官方与无关联（Non-Affiliation & Nominative Fair Use）**
   - 本项目为独立编写的开源前端代码（[MIT License](LICENSE)），**不包含任何厂商闭源源码、官方客户端二进制文件、官方固件文件或官方商品宣传图**。
   - 文中及界面中提及的 `EPZ`、`TP35 Pro`、`CS43198`、`TTGK` 等名称仅用于说明所测试兼容的硬件型号（指示性合理使用）。
2. **仅限互操作性与本地使用（Interoperability & Local-Only）**
   - 工具完全在用户本地浏览器中运行，通过 W3C 标准 **WebHID API** 与用户自有 USB 音频外设通信。
   - **无账号系统、无云端后台、无商业化、无广告、无捐赠收款、无任何用户行为追踪或遥测数据采集**。自定义预设与界面设置仅保存在浏览器本地 `localStorage`。
   - **不提供任何固件刷写、固件提取、救砖或付费功能破解能力**；如需固件升级或官方售后支持，请务必使用厂商官方渠道。
3. **硬件风险与听力保护（Hardware Risk & Hearing Safety）**
   - 通过 WebHID 向硬件 RAM / Flash 写入音频参数存在固有风险。写入 Flash 期间请保持 USB 连接稳定，**切勿中途拔出设备**。
   - 切换 **High（高增益）**、调节声道平衡或大幅提升 EQ 增益前，**请先将播放设备音量调低**，防止瞬间大声压损伤听力或烧毁耳机单元。
4. **按“现状”提供与责任豁免（AS-IS / No Warranty）**
   - 本软件依据 [MIT License](LICENSE) 按“现状（AS IS）”提供，不附带任何明示或暗示的适销性、特定用途适用性或不侵权担保。因使用或无法使用本工具产生的任何硬件损坏、数据丢失、听力损伤或其他直接/间接损失，作者及贡献者均不承担任何法律或经济责任。
5. **权利人通知与快速处理（Rights-Holder Takedown Policy）**
   - 如任何商标权人、著作权人或相关厂商认为本仓库中的任何文字、名称、技术描述或示意图涉及侵权或不适，请直接通过 **GitHub Issue** 联系维护者，核实后将在第一时间无条件修改或移除相关内容。

完整中英双语法律声明与协议归属请参阅 [NOTICE.md](NOTICE.md)。

---

## 功能概览

纯静态、零构建、零外部依赖（支持离线运行与 PWA 桌面安装）：

- **设备页（`设备`）**：深/浅双色自适应高清示意图、实时模式/增益仪表、DAC 工作模式（`Class-H / Class-AB`）、输出增益（`Low / High`）、左右声道平衡（`±15 dB`）、5 种 DAC 数字滤波器（`FAST-LL / FAST-PC / SLOW-LL / SLOW-PC / NON OS`）及滤波响应图示、快捷预设条。
- **调音页（`调音`）**：10 段硬件 PEQ（`96 kHz` DSP，支持 `PK / LS / HS / LP / HP` 与节点拖拽）、总增益 `Pre-Gain (-16 ~ +6 dB)`、RAM 实时试听与 Flash 持久化写入、本地自定义预设、`AutoEQ / EqualizerAPO (.txt)` 与 `JSON` 导入导出、纯 Web Audio 声学测试信号与本地音频试听。
- **设置页（`设置`）**：主题（跟随系统 / 浅色 / 深色）、中英双语切换、麦克风增益偏置与本地 Web Audio 电平监听、无硬件演示模式（Demo Mode）、可折叠 WebHID TX/RX 帧调试日志、硬件重置。

---

## 浏览器与运行要求

- 需使用支持 **WebHID API** 的 Chromium 内核浏览器（**Google Chrome** 或 **Microsoft Edge**）。
- WebHID 要求安全上下文（`https://` 或 `http://127.0.0.1` / `http://localhost`），**不可**直接以 `file://` 打开。

### 本地运行
- **macOS 一键启动**：双击 [start.command](start.command)（自动查找空闲端口并打开 Chrome/Edge）。
- **命令行启动**：
  ```bash
  python3 -m http.server 8765 --bind 127.0.0.1
  ```
  然后在 Chrome / Edge 打开 `http://127.0.0.1:8765/`。

### GitHub Pages 部署
纯静态根目录结构，无需任何构建流程：
1. 推送至 GitHub 仓库 `main` 分支；
2. 打开 **Settings → Pages → Build and deployment**，选择 **Source: Deploy from a branch (`main` / `/ (root)`)** 并保存即可。

### 单元测试
```bash
node tests/protocol.test.mjs
```

---

## 开源许可与致谢

- 源代码采用 [MIT License](LICENSE) 开源。
- 音频参数均衡器（Biquad）算法基于公开标准的 Audio EQ Cookbook 数学公式；USB HID 互操作帧格式参考开源社区公开资料（如 `devicePEQ`、`dongleCTRL` 等社区讨论），独立重新实现。
