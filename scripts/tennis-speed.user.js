// ==UserScript==
// @name         Tennis Speed 网球测速（平均速度）
// @namespace    daninmontreal.tennis
// @version      1.4.0
// @description  Import a 240fps slow-motion video, mark the release and landing frames to get the average ball speed. Auto-detects the frame rate from the video file (MP4/MOV container). Full-width video, immersive mode and pinch zoom for frame picking. Bilingual UI (中文 / English, switchable, remembered). Results saved on this device (GM storage). Open the panel on the Tennis Québec site (tennis.qc.ca).
// @match        *://tennis.qc.ca/*
// @match        *://www.tennis.qc.ca/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @run-at       document-idle
// ==/UserScript==
(function () {
  'use strict';
  if (window.__tennisSpeedLoaded) return;
  window.__tennisSpeedLoaded = true;

  /* ---------- 存储：优先 GM（跨页面持久），退回 localStorage ---------- */
  function storeGet(key, def) {
    try {
      if (typeof GM_getValue === 'function') {
        var v = GM_getValue(key);
        if (v !== undefined && v !== null) return v;
      }
    } catch (e) {}
    try {
      var s = localStorage.getItem(key);
      return s === null ? def : s;
    } catch (e) { return def; }
  }
  function storeSet(key, val) {
    try {
      if (typeof GM_setValue === 'function') { GM_setValue(key, val); return; }
    } catch (e) {}
    try { localStorage.setItem(key, val); } catch (e) {}
  }
  function storeDel(key) {
    try {
      if (typeof GM_deleteValue === 'function') { GM_deleteValue(key); return; }
    } catch (e) {}
    try { localStorage.removeItem(key); } catch (e) {}
  }

  /* ---------- 双语文案 ---------- */
  var STR = {
    zh: {
      fab: '🎾 测速',
      title: '🎾 网球测速',
      intro: '导入 240fps 慢动作视频，标离拍帧和落地帧，出平均速度。<br>视频只在本地处理，不上传；成绩存本机，关掉页面不丢。',
      importBtn: '📹 导入视频<small>从相册选一段 240fps 慢动作录像（.mov / .mp4）</small>',
      frameBadge: function (f, t) { return '第 ' + f + ' 帧 · ' + t + 's'; },
      play: '播放', pause: '暂停',
      stepB10: '−10帧', stepB1: '−1帧', stepF1: '+1帧', stepF10: '+10帧',
      markReleaseT: '离拍帧', markLandT: '落地帧', notMarked: '未标记',
      frameN: function (f) { return '第 ' + f + ' 帧'; },
      clearMarks: '清除标记',
      shots: { serve: '发球', forehand: '正手', backhand: '反手', smash: '高压' },
      distLabel: '飞行距离（按落点微调）',
      fpsLabel: '拍摄帧率（须与拍摄时一致）',
      fpsDetected: function (f, n, dur) { return '已自动读取帧率：' + f + ' fps · 共 ' + n + ' 帧 · 时长 ' + dur + 's（不对可点上方按钮手动改）'; },
      fpsDetectFail: '没读到帧率，请手动选帧率',
      subIdle: '先标记离拍帧和落地帧',
      subNeedRelease: '先标记离拍帧',
      subNeedLand: '再标记落地帧',
      subInvalid: '标记有误',
      hintBadOrder: function (r, l) { return '落地帧须在离拍帧之后：请重新标记（当前离拍 ' + r + ' 帧，落地 ' + l + ' 帧）。'; },
      resultSub: function (mph, frames, sec, dist) { return '平均速度 · ' + mph + ' mph<br>飞行 ' + frames + ' 帧 = ' + sec + ' 秒 · 距离 ' + dist + ' m'; },
      save: '＋ 保存这次成绩', saved: '✓ 已保存',
      histTitle: '历史记录', clear: '清空', histEmpty: '还没有测量记录',
      histStats: function (max, avg, n) { return '最快 ' + max + ' · 平均 ' + avg + ' km/h · 共 ' + n + ' 次'; },
      del: '删除', close: '关闭',
      expand: '⛶ 放大', exitExpand: '退出放大 ✕',
      foot: '这是平均速度（离拍→落地全程），比雷达枪的出拍初速低约一到两成，<br>自己前后对比用同一口径即可。iPhone 慢动作默认 240fps。视频上可双指缩放、双击还原。'
    },
    en: {
      fab: '🎾 Speed',
      title: '🎾 Tennis Speed',
      intro: 'Import a 240fps slow-motion video, mark the release and landing frames, and get the average speed.<br>The video is processed locally and never uploaded. Results are saved on this device.',
      importBtn: '📹 Import video<small>Pick a 240fps slow-motion clip from your library (.mov / .mp4)</small>',
      frameBadge: function (f, t) { return 'Frame ' + f + ' · ' + t + 's'; },
      play: 'Play', pause: 'Pause',
      stepB10: '−10', stepB1: '−1', stepF1: '+1', stepF10: '+10',
      markReleaseT: 'Release frame', markLandT: 'Landing frame', notMarked: 'Not marked',
      frameN: function (f) { return 'Frame ' + f; },
      clearMarks: 'Clear marks',
      shots: { serve: 'Serve', forehand: 'Forehand', backhand: 'Backhand', smash: 'Smash' },
      distLabel: 'Flight distance (adjust to the landing spot)',
      fpsLabel: 'Capture frame rate (must match the recording)',
      fpsDetected: function (f, n, dur) { return 'Detected frame rate: ' + f + ' fps · ' + n + ' frames · ' + dur + 's (tap a button above to override)'; },
      fpsDetectFail: 'Could not read the frame rate — please select it manually',
      subIdle: 'Mark the release frame, then the landing frame',
      subNeedRelease: 'Mark the release frame first',
      subNeedLand: 'Now mark the landing frame',
      subInvalid: 'Invalid marks',
      hintBadOrder: function (r, l) { return 'The landing frame must come after the release frame. Please re-mark (release: frame ' + r + ', landing: frame ' + l + ').'; },
      resultSub: function (mph, frames, sec, dist) { return 'Average speed · ' + mph + ' mph<br>Flight: ' + frames + ' frames = ' + sec + ' s · Distance ' + dist + ' m'; },
      save: '＋ Save this result', saved: '✓ Saved',
      histTitle: 'History', clear: 'Clear', histEmpty: 'No measurements yet',
      histStats: function (max, avg, n) { return 'Best ' + max + ' · Avg ' + avg + ' km/h · ' + n + ' saved'; },
      del: 'Delete', close: 'Close',
      expand: '⛶ Expand', exitExpand: 'Exit ✕',
      foot: "This is the average speed over the full flight (release to landing), roughly 15-20% below a radar gun's initial reading. Compare like with like over time. iPhone slow motion defaults to 240fps. Pinch the video to zoom, double-tap to reset."
    }
  };
  var lang = storeGet('tennisSpeedLang', 'zh');
  if (lang !== 'zh' && lang !== 'en') lang = 'zh';
  function T() { return STR[lang]; }

  var HIST_KEY = 'tennisSpeedHistory';
  var history = [];
  try { history = JSON.parse(storeGet(HIST_KEY, '[]') || '[]'); } catch (e) { history = []; }
  if (!Array.isArray(history)) history = [];
  function saveHistory() { storeSet(HIST_KEY, JSON.stringify(history)); }

  /* ---------- 样式（全部限定在 #ts-panel / #ts-fab 内，不污染宿主页面） ---------- */
  var css = [
    '#ts-fab{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:2147483000;background:#2e7d32;color:#fff;border:none;border-radius:999px;padding:11px 18px;font-size:15px;font-weight:600;box-shadow:0 3px 10px rgba(0,0,0,.3);cursor:pointer;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;}',
    '#ts-panel{position:fixed;inset:0;height:100dvh;z-index:2147483001;background:#eceff3;overflow-y:auto;-webkit-overflow-scrolling:touch;display:none;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#1a1a1a;}',
    '#ts-panel *{box-sizing:border-box;margin:0;padding:0;}',
    '#ts-panel .ts-head{position:sticky;top:0;z-index:5;height:42px;background:#2e7d32;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 8px 0 14px;}',
    '#ts-panel .ts-title{font-size:16px;font-weight:700;}',
    '#ts-panel .ts-headbtns{display:flex;align-items:center;}',
    '#ts-panel .ts-lang{background:transparent;border:1px solid rgba(255,255,255,.65);color:#fff;border-radius:999px;font-size:12px;padding:3px 9px;margin-right:6px;cursor:pointer;}',
    '#ts-panel .ts-lang.on{background:#fff;color:#2e7d32;font-weight:700;border-color:#fff;}',
    '#ts-panel .ts-close{background:rgba(255,255,255,.18);border:none;color:#fff;width:30px;height:30px;border-radius:50%;font-size:16px;line-height:30px;text-align:center;cursor:pointer;}',
    '#ts-panel .ts-body{max-width:520px;margin:0 auto;padding:12px 12px calc(28px + env(safe-area-inset-bottom));}',
    '#ts-panel .ts-intro{text-align:center;color:#57606a;font-size:12.5px;margin-bottom:12px;line-height:1.5;}',
    '#ts-panel .ts-card{background:#fff;border-radius:10px;padding:12px;margin-bottom:10px;box-shadow:0 1px 4px rgba(0,0,0,.06);}',
    '#ts-panel .ts-vcard{padding:0;margin-left:-12px;margin-right:-12px;border-radius:0;overflow:hidden;}',
    '#ts-panel .ts-vctl{padding:0 12px 10px;}',
    '#ts-panel .ts-videoWrap{position:relative;background:#111;overflow:hidden;touch-action:none;}',
    '#ts-panel video{display:block;width:100%;max-height:56dvh;background:#111;transform-origin:center center;}',
    '#ts-panel .ts-expand{position:absolute;right:8px;bottom:8px;z-index:3;font-size:12.5px;color:#fff;background:rgba(0,0,0,.62);border:none;border-radius:999px;padding:6px 12px;cursor:pointer;}',
    '#ts-panel .ts-vbadge{position:absolute;font-size:12px;color:#fff;background:rgba(0,0,0,.62);border-radius:4px;padding:3px 8px;pointer-events:none;}',
    '#ts-panel .ts-vbadge.tl{left:8px;top:8px;}',
    '#ts-panel .ts-vbadge.tr{right:8px;top:8px;background:#2e7d32;}',
    '#ts-panel .ts-importBtn{display:block;width:100%;padding:44px 12px;background:#111;color:#fff;border:none;border-radius:8px;font-size:16px;cursor:pointer;}',
    '#ts-panel .ts-importBtn small{display:block;margin-top:6px;font-size:12px;color:#aaa;}',
    '#ts-panel input[type=range]{width:100%;margin:10px 0 4px;accent-color:#2e7d32;}',
    '#ts-panel .ts-stepbar{display:flex;gap:6px;margin:8px 0 2px;}',
    '#ts-panel .ts-step{flex:1;text-align:center;background:#eef2f7;color:#1450a0;border:none;border-radius:6px;font-size:13px;padding:11px 0;cursor:pointer;}',
    '#ts-panel .ts-step.play{background:#1450a0;color:#fff;}',
    '#ts-panel .ts-step:disabled{opacity:.45;cursor:default;}',
    '#ts-panel .ts-markbar{display:flex;gap:8px;margin-top:8px;}',
    '#ts-panel .ts-mark{flex:1;border-radius:8px;padding:11px;text-align:center;border:2px dashed #c4ccd4;color:#57606a;background:#fff;font-size:14px;cursor:pointer;}',
    '#ts-panel .ts-mark.set{border:2px solid #2e7d32;color:#1a1a1a;background:#f2f8f2;}',
    '#ts-panel .ts-mark .s{font-size:12px;color:#57606a;margin-top:2px;}',
    '#ts-panel .ts-mark:disabled{opacity:.45;cursor:default;}',
    '#ts-panel .ts-chips{display:flex;flex-wrap:wrap;gap:6px;}',
    '#ts-panel .ts-chip{background:#eef2f7;color:#33404d;border:none;border-radius:999px;padding:7px 14px;font-size:13px;cursor:pointer;}',
    '#ts-panel .ts-chip.on{background:#2e7d32;color:#fff;font-weight:600;}',
    '#ts-panel .ts-rowline{display:flex;align-items:center;justify-content:space-between;margin-top:12px;}',
    '#ts-panel .ts-rowline .lab{font-size:13.5px;color:#33404d;}',
    '#ts-panel .ts-stepper{display:flex;align-items:center;gap:10px;font-size:15px;font-weight:600;}',
    '#ts-panel .ts-stepper .pm{width:30px;height:30px;border:none;border-radius:50%;background:#eef2f7;color:#1450a0;text-align:center;line-height:30px;font-size:17px;cursor:pointer;}',
    '#ts-panel .ts-result{text-align:center;padding:16px 12px 12px;}',
    '#ts-panel .ts-speed{font-size:52px;font-weight:800;color:#2e7d32;line-height:1;}',
    '#ts-panel .ts-speed small{font-size:19px;font-weight:600;}',
    '#ts-panel .ts-speed.idle{color:#9aa3ad;}',
    '#ts-panel .ts-sub{color:#57606a;font-size:12.5px;margin-top:7px;line-height:1.6;}',
    '#ts-panel .ts-saveBtn{margin-top:12px;background:#2e7d32;color:#fff;border:none;border-radius:8px;padding:11px 22px;font-size:14.5px;font-weight:600;cursor:pointer;}',
    '#ts-panel .ts-saveBtn:disabled{background:#c4ccd4;cursor:default;}',
    '#ts-panel .ts-hint{color:#b3261e;font-size:12.5px;margin-top:8px;line-height:1.5;}',
    '#ts-panel .ts-hist{font-size:13px;}',
    '#ts-panel .ts-hrow{display:flex;justify-content:space-between;align-items:center;padding:7px 2px;border-top:1px solid #eef1f4;}',
    '#ts-panel .ts-hrow:first-of-type{border-top:none;}',
    '#ts-panel .ts-hs{font-weight:700;white-space:nowrap;}',
    '#ts-panel .ts-hdel{background:none;border:none;color:#b3261e;font-size:14px;cursor:pointer;padding:2px 6px;}',
    '#ts-panel .ts-hmeta{color:#8a939c;font-size:11.5px;}',
    '#ts-panel .ts-linkbtn{background:none;border:none;color:#1450a0;font-size:12.5px;cursor:pointer;padding:4px 0;}',
    '#ts-panel .ts-foot{text-align:center;color:#8a939c;font-size:11.5px;line-height:1.6;margin-top:6px;}',
    /* 沉浸模式：只剩视频 + 底部控制条，横屏接近全屏 */
    '#ts-panel.ts-immersive{overflow:hidden;background:#000;}',
    '#ts-panel.ts-immersive .ts-head,#ts-panel.ts-immersive .ts-intro,#ts-panel.ts-immersive .ts-other,#ts-panel.ts-immersive .ts-foot{display:none;}',
    '#ts-panel.ts-immersive .ts-body{max-width:none;margin:0;padding:0;}',
    '#ts-panel.ts-immersive .ts-vcard{margin:0;height:100dvh;display:flex;flex-direction:column;background:#000;border-radius:0;box-shadow:none;}',
    '#ts-panel.ts-immersive .ts-videoWrap{flex:1;display:flex;align-items:center;justify-content:center;background:#000;}',
    '#ts-panel.ts-immersive video{width:100%;height:100%;max-height:none;object-fit:contain;}',
    '#ts-panel.ts-immersive .ts-vctl{background:rgba(20,20,20,.96);padding:2px 12px calc(12px + env(safe-area-inset-bottom));}',
    '#ts-panel.ts-immersive .ts-step{background:#2c2c2c;color:#9ec5ff;padding:13px 0;font-size:14px;}',
    '#ts-panel.ts-immersive .ts-step.play{background:#1450a0;color:#fff;}',
    '#ts-panel.ts-immersive .ts-mark{border-color:#555;color:#bbb;background:transparent;padding:13px 0;}',
    '#ts-panel.ts-immersive .ts-mark.set{border-color:#4caf50;background:#1d2b1d;color:#fff;}',
    '#ts-panel.ts-immersive .ts-mark .s{color:#999;}',
    '#ts-panel.ts-immersive .ts-linkbtn{color:#9ec5ff;}'
  ].join('\n');

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- 悬浮按钮 ---------- */
  var fab = document.createElement('button');
  fab.id = 'ts-fab';
  fab.textContent = T().fab;
  document.body.appendChild(fab);

  /* ---------- 面板 ---------- */
  var panel = document.createElement('div');
  panel.id = 'ts-panel';
  panel.innerHTML = [
    '<div class="ts-head"><span class="ts-title" id="ts-title"></span><span class="ts-headbtns"><button class="ts-lang" id="ts-langZh">中文</button><button class="ts-lang" id="ts-langEn">EN</button><button class="ts-close" id="ts-close">✕</button></span></div>',
    '<div class="ts-body">',
    '<p class="ts-intro" id="ts-intro"></p>',

    '<div class="ts-card ts-vcard">',
    '  <div class="ts-videoWrap" id="ts-videoWrap">',
    '    <button class="ts-importBtn" id="ts-importBtn"></button>',
    '    <video id="ts-video" playsinline preload="auto" style="display:none"></video>',
    '    <span class="ts-vbadge tl" id="ts-frameBadge" style="display:none"></span>',
    '    <span class="ts-vbadge tr" id="ts-fpsBadge" style="display:none">240 fps</span>',
    '    <button class="ts-expand" id="ts-expandBtn" style="display:none"></button>',
    '  </div>',
    '  <div class="ts-vctl">',
    '  <input type="file" id="ts-fileInput" accept="video/*" style="display:none">',
    '  <input type="range" id="ts-scrub" min="0" max="0" step="0.001" value="0" disabled>',
    '  <div class="ts-stepbar">',
    '    <button class="ts-step" id="ts-back10" disabled></button>',
    '    <button class="ts-step" id="ts-back1" disabled></button>',
    '    <button class="ts-step play" id="ts-playBtn" disabled></button>',
    '    <button class="ts-step" id="ts-fwd1" disabled></button>',
    '    <button class="ts-step" id="ts-fwd10" disabled></button>',
    '  </div>',
    '  <div class="ts-markbar">',
    '    <button class="ts-mark" id="ts-markRelease" disabled><div class="t"></div><div class="s"></div></button>',
    '    <button class="ts-mark" id="ts-markLand" disabled><div class="t"></div><div class="s"></div></button>',
    '  </div>',
    '  <div style="text-align:right"><button class="ts-linkbtn" id="ts-resetMarks"></button></div>',
    '  </div>',
    '</div>',

    '<div class="ts-card ts-other">',
    '  <div class="ts-chips" id="ts-shotChips">',
    '    <button class="ts-chip on" data-shot="serve" data-dist="18.5"></button>',
    '    <button class="ts-chip" data-shot="forehand" data-dist="23.8"></button>',
    '    <button class="ts-chip" data-shot="backhand" data-dist="23.8"></button>',
    '    <button class="ts-chip" data-shot="smash" data-dist="18.5"></button>',
    '  </div>',
    '  <div class="ts-rowline">',
    '    <div class="lab" id="ts-distLab"></div>',
    '    <div class="ts-stepper"><button class="pm" id="ts-distMinus">−</button><span id="ts-distVal">18.5 m</span><button class="pm" id="ts-distPlus">+</button></div>',
    '  </div>',
    '  <div class="ts-rowline">',
    '    <div class="lab" id="ts-fpsLab"></div>',
    '    <div class="ts-chips" id="ts-fpsChips">',
    '      <button class="ts-chip on" data-fps="240">240</button>',
    '      <button class="ts-chip" data-fps="120">120</button>',
    '      <button class="ts-chip" data-fps="60">60</button>',
    '    </div>',
    '  </div>',
    '  <div id="ts-fpsNote" style="display:none;font-size:12px;color:#57606a;margin-top:8px;"></div>',
    '</div>',

    '<div class="ts-card ts-result ts-other">',
    '  <div class="ts-speed idle" id="ts-speedVal">—<small> km/h</small></div>',
    '  <div class="ts-sub" id="ts-speedSub"></div>',
    '  <div class="ts-hint" id="ts-hint" style="display:none"></div>',
    '  <button class="ts-saveBtn" id="ts-saveBtn" disabled></button>',
    '</div>',

    '<div class="ts-card ts-hist ts-other">',
    '  <div style="display:flex;justify-content:space-between;align-items:baseline;">',
    '    <div style="font-weight:600;font-size:14px;"><span id="ts-histTitle"></span> <span id="ts-histStats" style="font-weight:400;color:#57606a;font-size:12.5px;"></span></div>',
    '    <button class="ts-linkbtn" id="ts-clearHist"></button>',
    '  </div>',
    '  <div id="ts-histList"></div>',
    '</div>',

    '<p class="ts-foot" id="ts-foot"></p>',
    '</div>'
  ].join('\n');
  document.body.appendChild(panel);

  function $(id) { return panel.querySelector('#' + id); }
  var video = $('ts-video');
  var fileInput = $('ts-fileInput');
  var importBtn = $('ts-importBtn');
  var scrub = $('ts-scrub');
  var frameBadge = $('ts-frameBadge');
  var fpsBadge = $('ts-fpsBadge');
  var speedVal = $('ts-speedVal');
  var speedSub = $('ts-speedSub');
  var hint = $('ts-hint');
  var saveBtn = $('ts-saveBtn');
  var histList = $('ts-histList');
  var histStats = $('ts-histStats');

  var fps = 240;
  var distance = 18.5;
  var shot = 'serve';
  var releaseFrame = null;
  var landFrame = null;
  var lastResult = null; // {kmh, frames, seconds} — 当前可保存的成绩

  function frameOf(t) { return Math.round(t * fps); }
  function timeOf(f) { return f / fps; }

  function updateFrameUI() {
    var f = frameOf(video.currentTime || 0);
    frameBadge.textContent = T().frameBadge(f, (video.currentTime || 0).toFixed(3));
    if (video.duration) scrub.value = video.currentTime;
  }

  function enableControls(on) {
    ['ts-back10', 'ts-back1', 'ts-playBtn', 'ts-fwd1', 'ts-fwd10', 'ts-markRelease', 'ts-markLand'].forEach(function (id) {
      $(id).disabled = !on;
    });
    scrub.disabled = !on;
  }

  function seekToFrame(f) {
    if (!video.duration) return;
    var maxF = Math.floor(video.duration * fps);
    f = Math.max(0, Math.min(maxF, f));
    video.pause();
    $('ts-playBtn').textContent = T().play;
    video.currentTime = timeOf(f);
  }
  function stepFrames(n) { seekToFrame(frameOf(video.currentTime || 0) + n); }

  function markSub(which) {
    var b = which === 'release' ? $('ts-markRelease') : $('ts-markLand');
    var f = which === 'release' ? releaseFrame : landFrame;
    b.querySelector('.s').textContent = f === null ? T().notMarked : T().frameN(f);
  }

  function setMark(which) {
    var f = frameOf(video.currentTime || 0);
    if (which === 'release') {
      releaseFrame = f;
      $('ts-markRelease').classList.add('set');
    } else {
      landFrame = f;
      $('ts-markLand').classList.add('set');
    }
    markSub(which);
    compute();
  }

  // 核心算式：速度 = 距离 ÷ (帧数差 ÷ 帧率)，再换算 km/h
  function calcSpeed(distM, frames, fpsVal) {
    var seconds = frames / fpsVal;
    if (seconds <= 0) return null;
    var ms = distM / seconds;
    return { kmh: ms * 3.6, mph: ms * 2.23694, seconds: seconds };
  }

  function compute() {
    hint.style.display = 'none';
    lastResult = null;
    saveBtn.disabled = true;
    if (releaseFrame === null || landFrame === null) {
      speedVal.innerHTML = '—<small> km/h</small>';
      speedVal.classList.add('idle');
      speedSub.textContent = releaseFrame === null ? (landFrame === null ? T().subIdle : T().subNeedRelease) : T().subNeedLand;
      return;
    }
    var frames = landFrame - releaseFrame;
    if (frames <= 0) {
      hint.textContent = T().hintBadOrder(releaseFrame, landFrame);
      hint.style.display = 'block';
      speedVal.innerHTML = '—<small> km/h</small>';
      speedVal.classList.add('idle');
      speedSub.textContent = T().subInvalid;
      return;
    }
    var r = calcSpeed(distance, frames, fps);
    speedVal.innerHTML = r.kmh.toFixed(0) + '<small> km/h</small>';
    speedVal.classList.remove('idle');
    speedSub.innerHTML = T().resultSub(r.mph.toFixed(0), frames, r.seconds.toFixed(3), distance.toFixed(1));
    lastResult = { kmh: r.kmh, frames: frames, seconds: r.seconds };
    saveBtn.disabled = false;
  }

  saveBtn.addEventListener('click', function () {
    if (!lastResult) return;
    history.unshift({
      shot: shot, kmh: Math.round(lastResult.kmh),
      dist: distance, fps: Math.round(fps * 10) / 10, frames: lastResult.frames, at: Date.now()
    });
    if (history.length > 100) history.length = 100;
    saveHistory();
    renderHistory();
    saveBtn.disabled = true;
    saveBtn.textContent = T().saved;
    setTimeout(function () { saveBtn.textContent = T().save; if (lastResult) saveBtn.disabled = false; }, 1200);
  });

  function fmtDate(ts) {
    var d = new Date(ts);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return (d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function renderHistory() {
    if (!history.length) {
      histList.innerHTML = '<div style="color:#8a939c;padding:6px 2px;">' + T().histEmpty + '</div>';
      histStats.textContent = '';
      return;
    }
    var max = Math.max.apply(null, history.map(function (h) { return h.kmh; }));
    var avg = history.reduce(function (s, h) { return s + h.kmh; }, 0) / history.length;
    histStats.textContent = T().histStats(max, avg.toFixed(0), history.length);
    histList.innerHTML = history.map(function (h, i) {
      var label = T().shots[h.shot] || h.shot;
      return '<div class="ts-hrow"><span>' + label + ' <span class="ts-hmeta">' + fmtDate(h.at) + ' · ' + h.dist.toFixed(1) + 'm · ' + h.fps + 'fps</span></span>' +
        '<span><span class="ts-hs">' + h.kmh + ' km/h</span><button class="ts-hdel" data-del="' + i + '" aria-label="' + T().del + '">✕</button></span></div>';
    }).join('');
  }

  histList.addEventListener('click', function (e) {
    var b = e.target.closest('[data-del]');
    if (!b) return;
    history.splice(parseInt(b.getAttribute('data-del'), 10), 1);
    saveHistory();
    renderHistory();
  });

  /* ---------- 语言切换 ---------- */
  function applyLang() {
    var s = T();
    fab.textContent = s.fab;
    $('ts-title').textContent = s.title;
    $('ts-close').setAttribute('aria-label', s.close);
    $('ts-langZh').classList.toggle('on', lang === 'zh');
    $('ts-langEn').classList.toggle('on', lang === 'en');
    $('ts-intro').innerHTML = s.intro;
    importBtn.innerHTML = s.importBtn;
    $('ts-back10').textContent = s.stepB10;
    $('ts-back1').textContent = s.stepB1;
    $('ts-fwd1').textContent = s.stepF1;
    $('ts-fwd10').textContent = s.stepF10;
    $('ts-playBtn').textContent = video.paused ? s.play : s.pause;
    $('ts-markRelease').querySelector('.t').textContent = s.markReleaseT;
    $('ts-markLand').querySelector('.t').textContent = s.markLandT;
    markSub('release');
    markSub('land');
    $('ts-resetMarks').textContent = s.clearMarks;
    $('ts-expandBtn').textContent = panel.classList.contains('ts-immersive') ? s.exitExpand : s.expand;
    panel.querySelectorAll('#ts-shotChips .ts-chip').forEach(function (c) {
      c.textContent = s.shots[c.getAttribute('data-shot')] || c.getAttribute('data-shot');
    });
    $('ts-distLab').textContent = s.distLabel;
    $('ts-fpsLab').textContent = s.fpsLabel;
    saveBtn.textContent = s.save;
    $('ts-histTitle').textContent = s.histTitle;
    $('ts-clearHist').textContent = s.clear;
    $('ts-foot').innerHTML = s.foot;
    renderFpsNote();
    updateFrameUI();
    compute();
    renderHistory();
  }
  function setLang(l) {
    if (l === lang) return;
    lang = l;
    storeSet('tennisSpeedLang', l);
    applyLang();
  }
  $('ts-langZh').addEventListener('click', function () { setLang('zh'); });
  $('ts-langEn').addEventListener('click', function () { setLang('en'); });

  /* ---------- 读取视频文件帧率（解析 MP4/MOV 容器：mdhd 时基 + stts 采样表） ---------- */
  function parseMp4Fps(buf) {
    try {
      var dv = new DataView(buf);
      function boxType(off) { return String.fromCharCode(dv.getUint8(off), dv.getUint8(off + 1), dv.getUint8(off + 2), dv.getUint8(off + 3)); }
      function boxSize(off) {
        var s = dv.getUint32(off);
        if (s === 1) return dv.getUint32(off + 8) * 4294967296 + dv.getUint32(off + 12);
        if (s === 0) return buf.byteLength - off;
        return s;
      }
      function findBox(start, end, type) {
        var off = start;
        while (off + 8 <= end) {
          var size = boxSize(off);
          if (size < 8) return null;
          if (boxType(off + 4) === type) {
            return { off: off, size: size, content: off + (dv.getUint32(off) === 1 ? 16 : 8) };
          }
          off += size;
        }
        return null;
      }
      var moov = findBox(0, buf.byteLength, 'moov');
      if (!moov) return null;
      var trak = findBox(moov.content, moov.off + moov.size, 'trak');
      while (trak) {
        var mdia = findBox(trak.content, trak.off + trak.size, 'mdia');
        var isVideo = true;
        if (mdia) {
          var hdlr = findBox(mdia.content, mdia.off + mdia.size, 'hdlr');
          if (hdlr && boxType(hdlr.content + 8) !== 'vide') isVideo = false; // 跳过音轨（44100÷1024≈43 就是抓错音轨来的）
        }
        if (mdia && isVideo) {
          var mdhd = findBox(mdia.content, mdia.off + mdia.size, 'mdhd');
          var minf = findBox(mdia.content, mdia.off + mdia.size, 'minf');
          if (mdhd && minf) {
            var stbl = findBox(minf.content, minf.off + minf.size, 'stbl');
            var stts = stbl && findBox(stbl.content, stbl.off + stbl.size, 'stts');
            if (stts) {
              var ver = dv.getUint8(mdhd.content);
              var timescale = ver === 1 ? dv.getUint32(mdhd.content + 20) : dv.getUint32(mdhd.content + 12);
              var entryCount = dv.getUint32(stts.content + 4);
              var samples = 0, units = 0, p = stts.content + 8;
              for (var i = 0; i < entryCount; i++) {
                var c = dv.getUint32(p), d = dv.getUint32(p + 4);
                samples += c; units += c * d; p += 8;
              }
              if (timescale && units && samples) {
                return { fps: samples * timescale / units, frames: samples, duration: units / timescale };
              }
            }
          }
        }
        var nextOff = trak.off + trak.size;
        trak = nextOff < moov.off + moov.size ? findBox(nextOff, moov.off + moov.size, 'trak') : null;
      }
      return null;
    } catch (e) { return null; }
  }
  try { window.__tsParseMp4Fps = parseMp4Fps; } catch (e) {}

  var lastDetect = null; // null | 'fail' | {fps}
  function renderFpsNote() {
    var note = $('ts-fpsNote');
    if (!note) return;
    if (lastDetect === null) { note.style.display = 'none'; return; }
    note.style.display = 'block';
    note.textContent = lastDetect === 'fail' ? T().fpsDetectFail : T().fpsDetected(Math.round(lastDetect.fps), lastDetect.frames, lastDetect.duration.toFixed(1));
  }
  function applyDetectedFps(d) {
    fps = d.fps;
    lastDetect = d;
    fpsBadge.textContent = Math.round(fps) + ' fps';
    panel.querySelectorAll('#ts-fpsChips .ts-chip').forEach(function (c) {
      c.classList.toggle('on', Math.abs(parseInt(c.getAttribute('data-fps'), 10) - fps) / fps < 0.02);
    });
    renderFpsNote();
    updateFrameUI();
    compute();
  }

  /* ---------- 打开 / 关闭面板 ---------- */
  fab.addEventListener('click', function () {
    panel.style.display = 'block';
    fab.style.display = 'none';
  });
  $('ts-close').addEventListener('click', function () {
    panel.style.display = 'none';
    fab.style.display = 'block';
    try { video.pause(); } catch (e) {}
  });

  /* ---------- 视频与控制 ---------- */
  importBtn.addEventListener('click', function () { fileInput.click(); });
  fileInput.addEventListener('change', function () {
    var f = fileInput.files && fileInput.files[0];
    if (!f) return;
    if (video.src) URL.revokeObjectURL(video.src);
    video.src = URL.createObjectURL(f);
    video.style.display = 'block';
    importBtn.style.display = 'none';
    frameBadge.style.display = 'block';
    fpsBadge.style.display = 'block';
    $('ts-expandBtn').style.display = 'block';
    resetZoom();
    video.load();
    if (f.arrayBuffer) {
      f.arrayBuffer().then(function (buf) {
        var d = parseMp4Fps(buf);
        if (d && d.fps > 1 && d.fps < 2000) applyDetectedFps(d);
        else { lastDetect = 'fail'; renderFpsNote(); }
      }, function () { lastDetect = 'fail'; renderFpsNote(); });
    }
  });
  video.addEventListener('loadedmetadata', function () {
    scrub.max = video.duration;
    enableControls(true);
    updateFrameUI();
  });
  video.addEventListener('seeked', updateFrameUI);
  video.addEventListener('timeupdate', updateFrameUI);
  scrub.addEventListener('input', function () {
    video.pause();
    $('ts-playBtn').textContent = T().play;
    video.currentTime = parseFloat(scrub.value);
  });
  $('ts-playBtn').addEventListener('click', function () {
    if (video.paused) { video.play(); this.textContent = T().pause; }
    else { video.pause(); this.textContent = T().play; }
  });
  video.addEventListener('ended', function () { $('ts-playBtn').textContent = T().play; });
  $('ts-back10').addEventListener('click', function () { stepFrames(-10); });
  $('ts-back1').addEventListener('click', function () { stepFrames(-1); });
  $('ts-fwd1').addEventListener('click', function () { stepFrames(1); });
  $('ts-fwd10').addEventListener('click', function () { stepFrames(10); });
  $('ts-markRelease').addEventListener('click', function () { setMark('release'); });
  $('ts-markLand').addEventListener('click', function () { setMark('land'); });
  $('ts-resetMarks').addEventListener('click', function () {
    releaseFrame = landFrame = null;
    ['ts-markRelease', 'ts-markLand'].forEach(function (id) { $(id).classList.remove('set'); });
    markSub('release');
    markSub('land');
    compute();
  });
  $('ts-shotChips').addEventListener('click', function (e) {
    var b = e.target.closest('.ts-chip'); if (!b) return;
    panel.querySelectorAll('#ts-shotChips .ts-chip').forEach(function (c) { c.classList.remove('on'); });
    b.classList.add('on');
    shot = b.getAttribute('data-shot');
    distance = parseFloat(b.getAttribute('data-dist'));
    $('ts-distVal').textContent = distance.toFixed(1) + ' m';
    compute();
  });
  $('ts-fpsChips').addEventListener('click', function (e) {
    var b = e.target.closest('.ts-chip'); if (!b) return;
    panel.querySelectorAll('#ts-fpsChips .ts-chip').forEach(function (c) { c.classList.remove('on'); });
    b.classList.add('on');
    fps = parseInt(b.getAttribute('data-fps'), 10);
    fpsBadge.textContent = fps + ' fps';
    updateFrameUI();
    compute();
  });
  $('ts-distMinus').addEventListener('click', function () { distance = Math.max(5, +(distance - 0.5).toFixed(1)); $('ts-distVal').textContent = distance.toFixed(1) + ' m'; compute(); });
  $('ts-distPlus').addEventListener('click', function () { distance = Math.min(40, +(distance + 0.5).toFixed(1)); $('ts-distVal').textContent = distance.toFixed(1) + ' m'; compute(); });
  $('ts-clearHist').addEventListener('click', function () {
    history = [];
    storeDel(HIST_KEY);
    renderHistory();
  });

  /* ---------- 沉浸模式 + 双指缩放（看球找帧） ---------- */
  var videoWrap = $('ts-videoWrap');
  var expandBtn = $('ts-expandBtn');
  expandBtn.addEventListener('click', function () {
    panel.classList.toggle('ts-immersive');
    expandBtn.textContent = panel.classList.contains('ts-immersive') ? T().exitExpand : T().expand;
  });

  var zoom = { scale: 1, tx: 0, ty: 0 };
  function applyZoom() {
    var w = videoWrap.clientWidth || 1, h = videoWrap.clientHeight || 1;
    var mx = (zoom.scale - 1) * w / 2, my = (zoom.scale - 1) * h / 2;
    zoom.tx = Math.max(-mx, Math.min(mx, zoom.tx));
    zoom.ty = Math.max(-my, Math.min(my, zoom.ty));
    video.style.transform = zoom.scale === 1 && !zoom.tx && !zoom.ty
      ? '' : 'translate(' + zoom.tx + 'px,' + zoom.ty + 'px) scale(' + zoom.scale + ')';
  }
  function resetZoom() { zoom = { scale: 1, tx: 0, ty: 0 }; applyZoom(); }

  var pinch = null;   // {dist, scale}
  var pan = null;     // {x, y, tx, ty}
  var lastTap = 0;
  function touchDist(a, b) {
    var dx = a.clientX - b.clientX, dy = a.clientY - b.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }
  videoWrap.addEventListener('touchstart', function (e) {
    if (e.target.closest('button')) return;
    if (video.style.display === 'none') return;
    if (e.touches.length === 2) {
      pinch = { dist: touchDist(e.touches[0], e.touches[1]), scale: zoom.scale };
      pan = null;
    } else if (e.touches.length === 1) {
      var now = Date.now();
      if (now - lastTap < 300) { // 双击：放大 2.5 倍 / 还原
        lastTap = 0;
        if (zoom.scale > 1.02) resetZoom();
        else { zoom.scale = 2.5; zoom.tx = 0; zoom.ty = 0; applyZoom(); }
        pan = null;
        return;
      }
      lastTap = now;
      if (zoom.scale > 1.02) pan = { x: e.touches[0].clientX, y: e.touches[0].clientY, tx: zoom.tx, ty: zoom.ty };
    }
  }, { passive: true });
  videoWrap.addEventListener('touchmove', function (e) {
    if (pinch && e.touches.length === 2) {
      var d = touchDist(e.touches[0], e.touches[1]);
      if (pinch.dist > 0) {
        zoom.scale = Math.max(1, Math.min(5, pinch.scale * d / pinch.dist));
        if (zoom.scale === 1) { zoom.tx = 0; zoom.ty = 0; }
        applyZoom();
      }
      e.preventDefault();
    } else if (pan && e.touches.length === 1) {
      zoom.tx = pan.tx + (e.touches[0].clientX - pan.x);
      zoom.ty = pan.ty + (e.touches[0].clientY - pan.y);
      applyZoom();
      e.preventDefault();
    }
  }, { passive: false });
  function endTouch(e) {
    if (e.touches.length < 2) pinch = null;
    if (e.touches.length === 0) pan = null;
  }
  videoWrap.addEventListener('touchend', endTouch);
  videoWrap.addEventListener('touchcancel', endTouch);

  applyLang();
})();
