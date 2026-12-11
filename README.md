# MTL Tools（华人社区工具页）

中英双语、深色酷炫风的工具门户，首页四张卡（顺序：急诊、房产、体育、工具）：

- **急诊状态查询** — MSSS 急诊数据（经 Données Québec 开放数据 API 直连，无需服务器），邮编/定位、成人/儿童模式、附近 20 家按距离排序
- **房产信息查询** — 调 qc-lookup 服务查评估卷（建造年份、面积、评估价），支持地址和邮编
- **体育** — 一个页面两个 tab（♙ 国际象棋 / 🎾 网球），记住上次看的 tab，`sports.html#chess` / `#tennis` 可直达对应 tab：
  - 国际象棋查询 — CMA（Chess'n Math）+ FQE 合并查询：姓名/编号搜索、同名选人、等级分、合并比赛列表（可展开逐轮战绩）、年份筛选、交手记录、常见对手表、FQE 手动绑定。数据经 sport-proxy Worker 转发（两站不允许网页跨域直连）
  - 网球选手查询 — Tennis Québec（tq.tournamentsoftware.com）选手查询：姓名/会员号搜索、同名选人、全国排名、生涯/今年胜负、近况、冠军/决赛、比赛记录（年份筛选）、交手记录、对阵表。数据经同一个 sport-proxy Worker 转发
- **工具**（首页最底端）— 诊所预约入口（RVSQ / TELUS 官方链接、811 说明、iPhone 一键填表脚本与安装说明，只支持 iPhone）+ 保险信息录入（CourtiaQC 客户表单的深色版副本，见下）+ 网球测速网页版（speed.html，慢动作视频测平均球速，本地处理）+ 油猴脚本下载：诊所预约填表、国际象棋查询、TQ 网球选手查询、网球测速（均为公开脱敏版，无个人快捷方式/默认查询）

## 文件

- `index.html` — 首页 + 急诊/房产/工具/预约四页（双语切换，语言选择记在本机 `mtlToolsLang`；预约页从工具页进入，返回也回工具页）
- `sports.html` — 体育页外壳（tab 切换 + iframe 内嵌下面两页；上次 tab 记在本机 `mtlSportsTab`，语言与首页共用 `mtlToolsLang`，切换语言会重载内页）
- `chess.html` — 国际象棋查询页（与首页共用语言选择；缓存与 CMA↔FQE 绑定记在本机 localStorage；带 `?embed=1` 时隐藏自己的顶栏，供 sports.html 内嵌，单独打开不变）
- `tennis.html` — 网球选手查询页（与首页共用语言选择；打开为空，不预置选手；`?embed=1` 同上）
- `er-data.js` — 医院坐标表（148 个许可号）+ 魁省 FSA 坐标表（421 个）
- `qc-health-booking.user.js` — 预约填表脚本（与油猴版同文件，更新时覆盖即可）
- `cma-fqe-chess-lookup.user.js` — 国际象棋查询油猴（公开脱敏版，由 chess-math-extension-public 构建；更新时从公开版源重建，不要用个人版覆盖）
- `tq-tennis-lookup.user.js` — TQ 网球选手查询油猴（公开脱敏版，由 tq-tennis-extension-public 构建；同上）
- `speed.html` — 网球测速网页版（中英双语共用 `mtlToolsLang`；导入慢动作视频、自动读帧率、标离拍/落地帧算平均速度、历史记在本机 `tennisSpeedHistory`；逻辑源自 tennis-speed-tool 油猴版，更新测速逻辑时两边同步）
- `tennis-speed.user.js` — 网球测速油猴（与 tennis-speed-tool 同文件，更新时覆盖即可）
- `insurance.html` + `licence.js` + `vin.js` + `libs/`（Tesseract OCR 引擎与 eng/fra 语言包，约 32MB）— 保险信息录入页，是 CourtiaQC 客户表单（courtiaqc-form）的副本，仅换成本站深色风格，功能/文案/复制格式与原版一致（三语、默认英文、驾照拍照识别、VIN 解码、本地处理）。**注意：这是第二份拷贝，原版 CourtiaQC 改了字段或文案时，这边要手动同步**（重新复制 index.html 并套用深色 CSS，或逐项对照改）
- `sport-proxy/` — Cloudflare Worker 代理（`worker.js` + `wrangler.toml`），只转发 chess-math.org、fqechecs.qc.ca 与 tq.tournamentsoftware.com（象棋、网球两页共用这一个 Worker）

## 部署 sport-proxy（国际象棋页、网球页的前提，先做这步）

国际象棋页与网球页所有请求都走 `https://sport-proxy.daninmontreal.workers.dev/?u=<目标URL>`，代理没部署之前查不了。**注意：2026-12-11 起代理白名单新增了 tq.tournamentsoftware.com（网球页用），之前部署过的要重新部署一次**（同一条命令），否则网球页会 403。用你自己的 Cloudflare API token 部署（和 qc-lookup 同一个账号）：

```bash
cd sport-proxy
CLOUDFLARE_API_TOKEN=<你的token> npx wrangler deploy
```

部署成功后访问 `https://sport-proxy.daninmontreal.workers.dev/?u=https%3A%2F%2Fchess-math.org%2F` 应能看到 chess-math.org 首页 HTML。

## 部署到 GitHub Pages

1. 在 GitHub 新建公开仓库（建议名 `mtl-tools`）。
2. 把本文件夹文件上传到仓库根目录（`sport-proxy/` 可传可不传，Pages 用不到；留着方便以后改代理）。
3. 仓库 Settings → Pages → Source 选 `Deploy from a branch`，分支 `main`、目录 `/ (root)`，保存。
4. 等一两分钟，访问 `https://daninmontreal.github.io/mtl-tools/`。

注意：房产查询调的 qc-lookup 服务、国际象棋与网球调的 sport-proxy，跨域白名单都只认 `daninmontreal.github.io`（另加 localhost 便于本地测试），所以正式使用必须部署在 GitHub Pages 上。

## 以后加工具

首页卡片在 `index.html` 的 `viewHome()` 里，加一张卡即可；新工具可以是 index.html 里的视图，也可以像 sports.html 一样独立成页。
