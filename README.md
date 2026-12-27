# MTL Tools（华人社区工具页）

中英双语、深色酷炫风的工具门户：https://daninmontreal.github.io/mtl-tools/
首页磁贴：医疗 / 保险 / 体育 / 工具 / 娱乐 / 学习（版本号在首页底部，如 v2026.12.27-home2，改主页时递增）。

## 结构（2026-12-27 整理）

学习、象棋、网球已拆为独立站（同域名，语言/主题设置共享 localStorage）：
- 学习 https://daninmontreal.github.io/education-tools/ （repo: education-tools）
- 象棋 https://daninmontreal.github.io/chess-analysis/ （repo: chess-analysis）
- 网球 https://daninmontreal.github.io/tennis-analysis/ （repo: tennis-analysis）

本仓库只留社区门户本身：
- `index.html` — 首页 + 急诊状态查询（MSSS 数据经 Données Québec API，邮编/定位、成人/儿童模式）；语言记在本机 `mtlToolsLang`
- `er-data.js` — 医院坐标表 + 魁省 FSA 坐标表
- `sports.html` — 体育页：🎾 Tennis Analysis / ♟ Chess Analysis / ⚽ Soccer Tactics Board 三个入口
- `soccertactics.html` — 足球战术板
- `tools.html` — 工具页（诊所预约 RVSQ/TELUS + 一键填表脚本、IGA 订场助手入口）
- `iga-booking.html` — IGA 订场助手安装说明 + 脚本下载
- `insurance/` — 保险：`index.html` 主页、`intake.html` 客户资料表（+ `licence.js`/`vin.js`，CourtiaQC 表单深色副本，字段改动需与原版手动同步）、`policy-organizer.html` / `policy-formatter.html` 保单整理、`eval.html` + `eval-data.json` 车辆保险评估（IBC 风险指数）
- `games/` — 游戏：`index.html` 大厅、`2048.html`、`flight3d.html`、`gomoku.html`、`tennis3d.html`；新游戏放这里，大厅加一行入口
- `scripts/` — 油猴脚本：诊所预约填表、IGA 订场、国际象棋查询、TQ 网球查询、网球测速（公开脱敏版）
- `libs/` — Tesseract OCR 引擎与语言包（intake 驾照识别用）
- `sport-proxy/`、`game-signal/` — Cloudflare Worker 源码（象棋/网球查询代理、五子棋联机信令）
- `tools/update_eval_data.py` + `.github/workflows/update-eval-data.yml` — 每月 1 号自动更新 IBC 数据到 `insurance/eval-data.json`

## 说明

- 语言选择 `mtlToolsLang` 全站共享，独立站同域名下也共享。
- 保险录入页是 CourtiaQC 的第二份拷贝，原版改字段/文案时这边要同步。
