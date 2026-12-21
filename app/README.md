# MTL Tools iOS App（Capacitor）

把整个 mtl-tools 网站原样包进 iPhone App，入口是首页 `index.html`，界面不变。
这条路线不用 Mac：代码在 GitHub 上，编译在 GitHub Actions 的 macOS 机器上跑。

## 怎么编译

1. 本分支 `app-capacitor` 推送后，`.github/workflows/ios-build.yml` 会自动触发
   （改了 `app/**`、根目录 html/js/json、`libs/`、`tennis-proto-assets/` 都会触发）。
   合并到 main 后也可以在 Actions 页面手动 Run workflow。
2. 打开仓库的 Actions 页，点开最新一次 “iOS build (Capacitor)” 运行。
3. 在页面底部 Artifacts 下载 `mtl-tools-ios`，里面有：
   - `mtl-tools-unsigned.ipa`：真机包，未签名，拿去签名安装（见下）。
   - `mtl-tools-simulator-app.zip`：模拟器包，只能在 Mac 的 iOS 模拟器里跑。

## 怎么装到 iPhone

未签名的 IPA 不能直接装，要先签名，二选一：

- **免费 Apple ID（7 天）**：用 SideStore 或 AltStore 在手机上签名安装，
  每 7 天要刷新一次签名（SideStore 可在同一 Wi-Fi 下自动刷新）。
- **付费开发者账号（US$99/年）**：走 TestFlight 分发，一次装好管 90 天，
  也不用折腾刷新。以后真要长期用建议这个。

## 内容说明

- `scripts/sync-www.mjs` 把仓库根目录的 html/js/json、`libs/`、
  `tennis-proto-assets/` 复制进 `app/www`（生成目录，不进 git）。
- pdf.js 已打包进 App（`app/vendor/`）；KaTeX（公式页）和 three.js r128
  （flight3d）暂时还是走 CDN，离线时这两页受影响。
- `study/` 的 PDF 不打包，仍按网站原样在线拉取（GitHub/proxy）。
- App 里的 localStorage 和 Safari 是分开的：学习笔迹、设置不会和
  Safari 版互通，各存各的。
- 后端（sport-proxy、game-signal、qc-lookup）不用动，App 里照常在线调用。

## 本地命令（有 Node 就行，不用 Mac 也能同步）

```bash
cd app
npm ci
node scripts/sync-www.mjs   # 重新生成 www
npx cap sync ios            # 把 www 同步进 ios 工程
```

iOS 原生工程在 `app/ios/`（Capacitor 9，Swift Package Manager，无 CocoaPods）。
