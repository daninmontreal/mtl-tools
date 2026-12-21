# MTL Tools iOS App（Capacitor）— 第一步：远程加载

App 壳子直接加载线上网站 https://daninmontreal.github.io/mtl-tools/
（`capacitor.config.ts` 里的 `server.url`），不打包网站文件。
`www/index.html` 只是一个断网/加载失败时的本地兜底页。
以后第二步可以把整个网站打包进 App 本地运行。

这条路线不用 Mac：代码在 GitHub 上，编译在 GitHub Actions 的 macOS 机器上跑。

## 怎么编译

1. 本分支 `app-capacitor` 推送后，`.github/workflows/ios-build.yml` 自动触发
   （改 `app/**` 或 workflow 本身时）。合并到 main 后也能在 Actions 页手动触发。
2. 打开仓库 Actions 页，点开最新一次 “iOS build (Capacitor)” 运行。
3. 底部 Artifacts 下载 `mtl-tools-ios`，里面有：
   - `mtl-tools-unsigned.ipa`：真机包，未签名，拿去签名安装（见下）。
   - `mtl-tools-simulator-app.zip`：模拟器包，只能在 Mac 的 iOS 模拟器里跑。

## 怎么装到 iPhone

未签名 IPA 不能直接装，要先签名，二选一：

- **免费 Apple ID（7 天）**：SideStore / AltStore 在手机上签名安装，
  每 7 天刷新一次（SideStore 可同 Wi-Fi 自动刷新）。
- **付费开发者账号（US$99/年）**：TestFlight 分发，90 天有效，省心。

注意：纯网站套壳的 App 过不了 App Store 审核（Guideline 4.2），
这个只适合自己侧载测试，别指望上架。

## 说明

- App 里的 localStorage 是 App 自己的 WebView 存储，和 Safari 分开：
  学习笔迹、设置不会和 Safari 版互通。
- 网站更新后 App 里自动是新版，不用重新编译（这正是远程加载的好处）。
- 后端（sport-proxy、game-signal、qc-lookup）不用动。
- iOS 原生工程在 `app/ios/`（Capacitor 9，Swift Package Manager，无 CocoaPods）。
  本地有 Node 就能 `npm ci && npx cap sync ios`，不用 Mac 也能同步配置。

<!-- CI retrigger 2026-12-21 12:26 UTC: previous run cancelled in macOS runner queue -->
