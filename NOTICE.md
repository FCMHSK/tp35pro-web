# NOTICE & LEGAL DISCLAIMER / 法律声明与免责条款

---

## 中文声明

### 1. 非官方、非商业与无关联声明
**TP35 Pro Web** 是由个人独立开发的**非官方、完全免费、非商业、无广告、无赞助/打赏**开源项目，旨在提供标准 W3C **WebHID API** 的兼容性测试与个人已购 USB 音频外设的本地参数互操作工具。

本项目与 **EPZ Audio**、**TTGK Technology**、**深圳市九州电子有限公司（Shenzhen Jiuzhou Electronic Co., Ltd）**、**WalkPlay** 或 **Cirrus Logic** 均不存在任何隶属、授权、合作、代理、赞助或官方背书关系。所有品牌名、产品名及芯片型号均归各自商标权人所有，在本项目中仅作为指示性描述（Nominative Fair Use）以说明硬件兼容性。

### 2. 独立实现与知识产权边界
- 本项目前端页面、交互逻辑与 Biquad DSP 数学计算均为独立编写，遵循 **MIT License**。
- 本仓库**不包含、不分发、不提供**任何厂商闭源程序代码、官方驱动程序、官方固件镜像（Firmware）、官方宣传摄影图或受版权保护的音频文件。
- 本项目**不提供**固件刷写、固件提取、救砖、账号绕过或付费功能解锁等功能。如需固件更新或硬件维修，请始终通过原厂官方渠道进行。

### 3. 纯本地运行与隐私保护
- 本工具完全运行在用户本地浏览器中，无云端服务器、无账号系统、无广告、无第三方统计/遥测代码。
- 用户的自定义 EQ 预设与界面偏好（语言、深浅主题等）仅存储于当前浏览器的 `localStorage` 中，不向作者或任何第三方上传。

### 4. 硬件写入风险与听力安全提示
- 本工具通过 WebHID 直接向兼容的 USB 解码耳放写入音频参数（包含 RAM 临时生效与 Flash 断电持久化）。写入 Flash 期间请勿断开 USB 连接或关闭页面，以免参数写入不完整。
- 切换 **High（高增益）**、大幅提升 EQ 增益或调整声道平衡前，**请务必先调低播放端系统音量**，避免过高声压对听力造成永久性损伤或损坏耳机单元。

### 5. 无担保与责任豁免（AS IS）
本软件按“现状（AS IS）”提供，不附带任何明示或暗示的担保（包括但不限于适销性、特定用途适用性及不侵权担保）。在适用法律允许的最大范围内，因使用、误用或无法使用本软件而导致的任何直接、间接、偶然或后果性损害（包括但不限于设备故障、听力受损、数据丢失或保修失效），作者与贡献者均不承担任何责任。

### 6. 权利人联系与快速移除机制
本项目尊重所有第三方的知识产权与商标权益。如任何权利人认为本仓库中的任何名称、图示、技术说明或内容存在侵权或不当之处，请通过本仓库 **GitHub Issues** 提交说明。维护者在核实后将第一时间配合修改、匿名化处理或下架相关内容。

---

## English Legal Notice

### 1. Unofficial, Non-Commercial & Non-Affiliation
**TP35 Pro Web** is an independent, **unofficial, free, non-commercial, ad-free, and donation-free** open-source utility developed strictly for W3C **WebHID** compatibility testing and personal hardware interoperability with user-owned USB audio peripherals.

This project is **not affiliated with, endorsed by, sponsored by, or authorized by** EPZ Audio, TTGK Technology, Shenzhen Jiuzhou Electronic Co., Ltd, WalkPlay, or Cirrus Logic. All trademarks, brand names, and product identifiers belong to their respective owners and are referenced solely for nominative identification of compatible devices.

### 2. Clean-Room Interoperability & Intellectual Property
- All source code in this repository is independently written and released under the **MIT License**.
- This repository contains **no** proprietary vendor code, official binaries, firmware images, official marketing photography, or copyrighted media assets.
- This project intentionally does **not** implement firmware flashing, firmware dumping, unbricking, DRM circumvention, or paid-feature unlocking. Always use official manufacturer tools for firmware updates and warranty service.

### 3. Local-Only Execution & Privacy
- The application runs entirely locally in the user's browser with zero backend servers, zero user accounts, zero ads, and zero analytics or telemetry.
- User presets and UI preferences are stored strictly in browser `localStorage`.

### 4. Hardware & Hearing Safety Warning
- Writing parameters to hardware RAM/Flash carries inherent risk. Never unplug the device during a Flash write.
- Always lower your playback volume before switching to **High Gain** or applying significant EQ boosts to prevent hearing damage or earphone driver damage.

### 5. Disclaimer of Warranty & Limitation of Liability
THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES, HARDWARE MALFUNCTION, HEARING INJURY, WARRANTY VOIDANCE, OR OTHER LIABILITY ARISING FROM THE USE OF THIS SOFTWARE.

### 6. Rights-Holder Takedown & Contact
If any rights holder believes that any reference, visual illustration, or technical detail in this repository infringes their rights, please open a **GitHub Issue** on this repository. The maintainer will promptly review and modify or remove the content in good faith.
