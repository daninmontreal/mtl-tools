// ==UserScript==
// @name         QC Health Appointment Autofill
// @namespace    daninmontreal.qc-health-booking
// @version      1.8.0
// @description  魁省接诊预约自动填表（TELUS Accès Rendez-vous + Rendez-vous santé Québec 双平台）：家庭成员档案（电话/邮箱/邮编共享），点一人自动填身份页、勾同意、点 Continue 到选时间页；另含魁省急诊情况查询。数据只存本机。
// @match        *://appointmentaccess.telushealth.com/*
// @match        *://www.rvsq.gouv.qc.ca/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @connect      www.msss.gouv.qc.ca
// @connect      www.donneesquebec.ca
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  /* ---------------- storage ---------------- */
  var LS_KEY = 'qcHealthBookingV1';
  var memCache = null;
  function storageGet() {
    try { if (typeof GM_getValue === 'function') { var v = GM_getValue(LS_KEY, null); if (v) return typeof v === 'string' ? JSON.parse(v) : v; } } catch (e) {}
    try { var s = localStorage.getItem(LS_KEY); if (s) return JSON.parse(s); } catch (e) {}
    return memCache;
  }
  function storageSet(v) {
    memCache = v;
    try { if (typeof GM_setValue === 'function') GM_setValue(LS_KEY, JSON.stringify(v)); } catch (e) {}
    try { localStorage.setItem(LS_KEY, JSON.stringify(v)); } catch (e) {}
  }
  function loadData() {
    var d = storageGet();
    if (!d || typeof d !== 'object') d = {};
    if (!d.shared) d.shared = { phone: '', email: '', postal: '', lang: '' };
    if (!Array.isArray(d.members)) d.members = [];
    return d;
  }
  function saveData(d) { storageSet(d); }
  var SITE = /rvsq\.gouv\.qc\.ca/i.test(location.hostname) ? 'rvsq' : 'telus';
  function kvGet(key) {
    try { if (typeof GM_getValue === 'function') { var v = GM_getValue(key, null); if (v !== null && v !== undefined) return v; } } catch (e) {}
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function kvSet(key, val) {
    try { if (typeof GM_setValue === 'function') GM_setValue(key, val); } catch (e) {}
    try { if (val) localStorage.setItem(key, val); else localStorage.removeItem(key); } catch (e) {}
  }
  function pad2(n) { return ('0' + n).slice(-2); }
  var PLATFORM_KEY = 'qcHealthPlatformV1';
  var RVSQ_URL = 'https://www.rvsq.gouv.qc.ca/prendrerendezvous/Principale.aspx?culture=fr';
  var TELUS_URL = 'https://appointmentaccess.telushealth.com/#/';
  function getPlatform() { var p = kvGet(PLATFORM_KEY); return (p === 'rvsq' || p === 'telus') ? p : SITE; }
  function setPlatform(p) { if (p === 'rvsq' || p === 'telus') kvSet(PLATFORM_KEY, p); }
  /* Storage (GM and localStorage alike) is scoped per site in this
     userscript app: data saved on the TELUS origin is invisible on the
     RVSQ origin. So a cross-platform jump carries the dataset and the
     pending member in the URL fragment (never sent to the server) and
     the script absorbs it on arrival, then strips it from the URL. */
  function encodePayload(obj) { try { return btoa(encodeURIComponent(JSON.stringify(obj))); } catch (e) { return ''; } }
  function decodePayload(s) { try { return JSON.parse(decodeURIComponent(atob(s))); } catch (e) { return null; } }
  function jumpToPlatform(member, target) {
    var payload = { v: 1, t: Date.now(), site: target, member: member, data: loadData(), platform: target };
    var enc = encodePayload(payload);
    var url = target === 'rvsq' ? (RVSQ_URL + '#hb=' + enc) : ('https://appointmentaccess.telushealth.com/#/?hb=' + enc);
    showToast('正在打开 ' + (target === 'rvsq' ? 'RVSQ' : 'TELUS') + '，档案和预约一起带过去…');
    try { location.href = url; } catch (e) {}
    return url;
  }
  function absorbPayload() {
    var m = /[#?&]hb=([^&]+)/.exec(location.hash || '');
    if (!m) return null;
    var payload = decodePayload(m[1]);
    try { history.replaceState(null, '', location.pathname + location.search + (SITE === 'telus' ? '#/' : '')); } catch (e) {}
    if (!payload || payload.site !== SITE || Date.now() - payload.t > 5 * 60 * 1000) return null;
    if (payload.data && Array.isArray(payload.data.members)) saveData(payload.data);
    if (payload.platform) setPlatform(payload.platform);
    return payload;
  }

  /* ---------------- helpers ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function norm(s) {
    return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function deepAll(sel, root) {
    var out = [];
    function walk(node) {
      if (!node) return;
      if (node.querySelectorAll) {
        var found = node.querySelectorAll(sel);
        for (var i = 0; i < found.length; i++) if (out.indexOf(found[i]) < 0) out.push(found[i]);
      }
      var kids = node.querySelectorAll ? node.querySelectorAll('*') : [];
      for (var j = 0; j < kids.length; j++) if (kids[j].shadowRoot) walk(kids[j].shadowRoot);
    }
    walk(root || document);
    return out.filter(function (el) { return !el.closest || !el.closest('#hb-panel'); });
  }
  function visible(el) {
    if (!el || el.disabled) return false;
    var r = el.getBoundingClientRect ? el.getBoundingClientRect() : { width: 1, height: 1 };
    var st = window.getComputedStyle ? getComputedStyle(el) : {};
    return r.width > 0 && r.height > 0 && st.display !== 'none' && st.visibility !== 'hidden';
  }
  function labelText(el) {
    var parts = [];
    try {
      if (el.getAttribute && el.getAttribute('aria-label')) parts.push(el.getAttribute('aria-label'));
      if (el.getAttribute && el.getAttribute('aria-labelledby')) {
        el.getAttribute('aria-labelledby').split(/\s+/).forEach(function (id) {
          var n = document.getElementById(id); if (n) parts.push(n.textContent);
        });
      }
      if (el.id) {
        var lab = document.querySelector('label[for="' + el.id + '"]');
        if (lab) parts.push(lab.textContent);
      }
      var wrap = el.closest ? el.closest('label') : null;
      if (wrap) parts.push(wrap.textContent);
      var node = el.parentElement, hops = 0;
      while (node && hops < 5) {
        var ctrls = node.querySelectorAll ? node.querySelectorAll('input,select,textarea') : [];
        if (ctrls.length > 1) break;
        var hl2 = node.querySelector ? node.querySelector('label') : null;
        if (hl2) { parts.push(hl2.textContent); break; }
        node = node.parentElement; hops++;
      }
      if (el.getAttribute && el.getAttribute('placeholder')) parts.push(el.getAttribute('placeholder'));
      if (el.name) parts.push(el.name);
      if (el.id) parts.push(el.id);
    } catch (e) {}
    return parts.join(' ');
  }
  function setNativeValue(el, val) {
    var tag = el.tagName;
    var proto = tag === 'TEXTAREA' ? window.HTMLTextAreaElement && HTMLTextAreaElement.prototype
      : tag === 'SELECT' ? window.HTMLSelectElement && HTMLSelectElement.prototype
      : window.HTMLInputElement && HTMLInputElement.prototype;
    var setter = proto && Object.getOwnPropertyDescriptor(proto, 'value') && Object.getOwnPropertyDescriptor(proto, 'value').set;
    try { el.focus(); } catch (e) {}
    if (setter) setter.call(el, val); else el.value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    try { el.dispatchEvent(new Event('blur', { bubbles: true })); } catch (e) {}
  }
  function clickEl(el) {
    if (!el) return false;
    try { el.scrollIntoView({ block: 'center' }); } catch (e) {}
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    el.click();
    return true;
  }

  /* ---------------- Québec ER live data ----------------
     Ported from the earlier Québec ER app/mini program: MSSS hourly data,
     hospital coordinates by permit number, Québec FSA representative points,
     adult/child filtering and distance sorting. ER_HOSPITALS also carries
     Dec 2026 permit aliases: MSSS renumbered 28 installations (same names,
     new No_permis_installation), so both the old and new numbers resolve. */
  /* ER_DATA_START */
  var ER_HOSPITALS = {"51218352":[47.81851,-69.54018,0],"51218980":[48.8436,-67.52447,0],"51219418":[47.48976,-69.2813,0],"51221141":[47.37259,-70.02619,0],"51221877":[47.61231,-68.79918,0],"51226892":[48.46856,-67.41925,0],"51227882":[48.44699,-68.53033,0],"51236156":[48.1221,-69.16992,0],"51218394":[48.42678,-71.04828,0],"51219384":[48.88594,-72.23981,0],"51219400":[48.55064,-71.66483,0],"51221364":[48.3443,-70.88371,0],"51224541":[48.4167,-71.25,0],"51228203":[48.51479,-72.22481,0],"51217529":[46.79978,-71.24627,0],"51217586":[46.81483,-71.20969,0],"51217594":[46.76843,-71.28251,0],"51217602":[46.82817,-71.23689,0],"51225001":[46.845,-71.353,0],"51225357":[47.02608,-70.92534,0],"51228690":[47.65752,-70.15389,0],"51232130":[46.7785,-71.29652,2],"51233914":[46.83868,-71.22781,0],"51244804":[47.44434,-70.50545,0],"51247302":[46.88906,-71.83514,0],"51247344":[46.6827,-72.04961,0],"51219160":[46.48633,-72.03039,0],"51219731":[47.4333,-72.7833,0],"51220051":[46.52568,-72.74368,0],"51220168":[46.35493,-72.56269,0],"51228039":[46.04025,-71.91558,0],"51228781":[45.88018,-72.47738,0],"51233583":[46.2572,-72.9417,0],"51246338":[46.2167,-72.6167,0],"51216687":[45.44801,-71.86836,0],"51216695":[45.40327,-71.88904,0],"51219046":[45.2667,-72.15,0],"51223832":[45.5833,-70.8833,0],"51228120":[45.41087,-72.72312,0],"51229185":[45.20719,-72.71445,0],"51247583":[45.8833,-71.9333,0],"51247617":[45.13342,-71.80348,0],"12475976":[45.53277,-73.71419,0],"12934659":[45.57485,-73.55965,0],"51218097":[45.4637,-73.56349,0],"51222800":[45.50344,-73.62447,1],"51223279":[45.47238,-73.60203,1],"51223295":[45.47464,-73.60329,0],"51224392":[45.42072,-73.6233,0],"51228278":[45.44905,-73.83339,0],"51228310":[45.44101,-73.67696,0],"51228492":[45.57179,-73.64972,0],"51228500":[45.54594,-73.60951,0],"51235190":[45.44255,-73.58572,2],"51235307":[45.5888,-73.53063,2],"51235919":[45.58015,-73.57189,0],"51236297":[45.51135,-73.55692,0],"51236313":[45.52518,-73.56188,0],"51248201":[45.57386,-73.57812,2],"51248219":[45.49746,-73.58834,0],"51248243":[45.49502,-73.62383,0],"51248250":[45.49624,-73.62984,0],"51848752":[45.52908,-73.72826,2],"51219459":[45.6,-76.4833,0],"51219491":[45.7167,-75.0667,0],"51221703":[45.49325,-75.691,0],"51221711":[45.44452,-75.746,0],"51221893":[46.39117,-75.97972,0],"51228799":[45.64902,-75.93248,0],"51228823":[45.5833,-75.4167,0],"51245058":[45.85336,-76.73297,0],"51225589":[48.09619,-77.7977,0],"51228906":[48.57454,-78.12546,0],"51228922":[48.24391,-79.02113,0],"51247476":[46.72264,-79.09529,0],"51247542":[47.3333,-79.4333,0],"51247559":[48.8001,-79.20102,0],"51218733":[48.34621,-69.40407,0],"51218741":[48.73944,-69.08821,0],"51228765":[49.1899,-68.2523,0],"51232023":[50.21096,-66.37906,0],"51245108":[52.79842,-67.0881,0],"51245116":[50.2333,-63.6,0],"51245132":[50.01875,-66.87569,0],"51245140":[51.41171,-57.20333,0],"51218501":[49.91572,-74.34889,0],"51218519":[49.78066,-74.85437,0],"51218527":[49.0562,-76.98355,0],"51218535":[49.75677,-77.62847,0],"51218543":[53.7833,-77.6167,0],"51220903":[48.81328,-64.49627,0],"51220978":[48.02941,-65.24908,0],"51221307":[48.96028,-65.49583,0],"51227775":[48.3541,-64.67234,0],"51227783":[47.37556,-61.86875,0],"51227908":[48.17414,-65.98225,0],"51247732":[49.22588,-65.12471,0],"51247799":[49.12633,-66.48495,0],"51227569":[46.81468,-71.17718,0],"51228971":[46.1096,-70.685,0],"51245199":[46.72577,-71.25843,0],"51245223":[46.97631,-70.5966,0],"51245231":[46.10909,-71.27855,0],"51228757":[45.60287,-73.70987,0],"51228062":[45.72439,-73.51069,0],"51244945":[46.03938,-73.45533,0],"51217610":[46.54908,-75.51758,0],"51217628":[46.42082,-74.88363,0],"51228864":[45.57118,-73.91408,0],"51228880":[45.76484,-74.00121,0],"51245306":[45.65,-74.3333,0],"51246874":[46.05,-74.2833,0],"51228005":[45.12639,-73.99975,0],"51229011":[45.53773,-73.45911,0],"51229045":[45.33251,-73.27057,0],"51229102":[46.04376,-73.10582,0],"51229136":[45.25027,-74.1304,0],"51229151":[45.34517,-73.76286,0],"51229193":[45.63487,-72.95942,0],"51233799":[45.49697,-73.48658,0],"51220499":[48.1221,-69.16992,0],"51223196":[46.88906,-71.83514,0],"51223188":[46.6827,-72.04961,0],"51228716":[47.44434,-70.50545,0],"51220523":[46.2167,-72.6167,0],"51219350":[45.13342,-71.80348,0],"51219293":[45.8833,-71.9333,0],"12420774":[45.58015,-73.57189,0],"12599213":[45.49746,-73.58834,0],"12685608":[45.49624,-73.62984,0],"12745725":[45.49502,-73.62383,0],"12431656":[45.57386,-73.57812,2],"51219442":[45.85336,-76.73297,0],"51221083":[48.8001,-79.20102,0],"51218840":[47.3333,-79.4333,0],"51233609":[46.72264,-79.09529,0],"51229896":[50.01875,-66.87569,0],"14628986":[52.79842,-67.0881,0],"51219004":[50.2333,-63.6,0],"51234508":[51.41171,-57.20333,0],"51221539":[49.12633,-66.48495,0],"51221299":[49.22588,-65.12471,0],"51228963":[46.97631,-70.5966,0],"51219673":[46.72577,-71.25843,0],"51228948":[46.10909,-71.27855,0],"51228856":[46.03938,-73.45533,0],"13508718":[45.65,-74.3333,0],"51226777":[46.05,-74.2833,0]};
  var ER_FSA = {"G0A":[47.3507,-71.202],"G0B":[47.4501,-72.9913],"G0C":[48.3429,-65.5961],"G0E":[48.9182,-65.3736],"G0G":[53.0413,-68.6884],"G0H":[49.3795,-67.8948],"G0J":[48.5246,-67.0565],"G0K":[48.159,-68.1951],"G0L":[47.7136,-69.1658],"G0M":[45.9718,-70.6565],"G0N":[46.0988,-71.1248],"G0P":[46.0119,-71.7199],"G0R":[46.798,-70.3288],"G0S":[46.4526,-71.4397],"G0T":[49.0143,-69.6231],"G0V":[50.1719,-70.6283],"G0W":[49.834,-72.2623],"G0X":[47.9168,-74.6159],"G0Y":[45.6242,-71.0191],"G0Z":[46.179,-72.1569],"G1A":[46.8093,-71.213],"G1B":[46.9263,-71.2258],"G1C":[46.8801,-71.196],"G1E":[46.8588,-71.192],"G1G":[46.8765,-71.2839],"G1H":[46.8528,-71.2573],"G1J":[46.838,-71.2232],"G1K":[46.814,-71.2194],"G1L":[46.8304,-71.2455],"G1M":[46.8183,-71.2706],"G1N":[46.8035,-71.2639],"G1P":[46.8097,-71.3102],"G1R":[46.8074,-71.2181],"G1S":[46.7933,-71.2453],"G1T":[46.7741,-71.2609],"G1V":[46.7823,-71.2882],"G1W":[46.7589,-71.298],"G1X":[46.7749,-71.3344],"G1Y":[46.7507,-71.3562],"G2A":[46.8751,-71.392],"G2B":[46.8505,-71.3357],"G2C":[46.8287,-71.334],"G2E":[46.8083,-71.3605],"G2G":[46.7903,-71.4157],"G2J":[46.8399,-71.2781],"G2K":[46.8545,-71.3044],"G2L":[46.8895,-71.2545],"G2M":[46.922,-71.3056],"G2N":[46.9137,-71.3398],"G3A":[46.7406,-71.4513],"G3B":[46.9833,-71.2906],"G3C":[47.1691,-71.4332],"G3E":[46.8779,-71.3408],"G3G":[46.9242,-71.3958],"G3H":[46.7547,-71.6957],"G3J":[46.8603,-71.4752],"G3K":[46.8315,-71.4429],"G3L":[47.2374,-71.8763],"G3M":[46.6804,-71.7239],"G3N":[46.8524,-71.6206],"G3S":[46.8803,-71.5146],"G3Z":[47.4411,-70.4986],"G4A":[47.7184,-70.2276],"G4R":[50.8558,-67.0511],"G4S":[50.2713,-66.3751],"G4T":[47.3999,-61.7996],"G4V":[48.9711,-66.3082],"G4W":[48.8286,-67.522],"G4X":[48.8334,-64.4819],"G4Z":[51.0872,-68.632],"G5A":[47.6575,-70.1559],"G5B":[50.0334,-66.8655],"G5C":[50.3474,-69.0411],"G5H":[48.5839,-68.1921],"G5J":[48.4638,-67.4313],"G5L":[48.416,-68.5979],"G5M":[48.4966,-68.458],"G5N":[48.3668,-68.4659],"G5R":[47.8304,-69.5342],"G5T":[47.5473,-68.6431],"G5V":[46.9804,-70.5549],"G5X":[46.2179,-70.7787],"G5Y":[46.1326,-70.6375],"G5Z":[46.0642,-70.7118],"G6A":[46.1437,-70.6817],"G6B":[45.5834,-70.8823],"G6C":[46.7701,-71.0906],"G6E":[46.434,-71.0117],"G6G":[46.0937,-71.3054],"G6H":[46.07,-71.4393],"G6J":[46.6358,-71.3098],"G6K":[46.688,-71.3028],"G6L":[46.2186,-71.762],"G6P":[46.0529,-71.9477],"G6R":[46.016,-71.9561],"G6S":[46.0264,-71.8719],"G6T":[46.0828,-71.9728],"G6V":[46.8033,-71.1779],"G6W":[46.7546,-71.22],"G6X":[46.7151,-71.2612],"G6Y":[46.8033,-71.1779],"G6Z":[46.6901,-71.1849],"G7A":[46.6842,-71.3827],"G7B":[48.3398,-70.8893],"G7G":[48.445,-71.1025],"G7H":[48.4187,-71.0417],"G7J":[48.4175,-71.1031],"G7K":[48.3689,-71.1175],"G7N":[48.2007,-71.1426],"G7P":[48.5501,-71.3158],"G7S":[48.4294,-71.1774],"G7T":[48.3975,-71.1527],"G7X":[48.3199,-71.4149],"G7Y":[48.3701,-71.2358],"G7Z":[48.4381,-71.2642],"G8A":[48.4233,-71.3629],"G8B":[48.5548,-71.673],"G8C":[48.5278,-71.6364],"G8E":[48.6377,-71.6957],"G8G":[47.8076,-71.5907],"G8H":[48.5168,-72.2324],"G8J":[48.5834,-72.3324],"G8K":[48.6501,-72.4491],"G8L":[48.8763,-72.212],"G8M":[48.8832,-72.4487],"G8N":[48.3473,-71.6786],"G8P":[49.9168,-74.3659],"G8T":[46.3877,-72.5357],"G8V":[46.4098,-72.4908],"G8W":[46.4176,-72.6372],"G8Y":[46.3668,-72.6168],"G8Z":[46.3458,-72.5716],"G9A":[46.3695,-72.6789],"G9B":[46.316,-72.6833],"G9C":[46.3922,-72.6725],"G9H":[46.3334,-72.4324],"G9N":[46.5564,-72.7198],"G9P":[46.5068,-72.7436],"G9R":[46.6098,-72.8266],"G9T":[46.6315,-72.737],"G9X":[47.4334,-72.7824],"H0M":[45.6986,-73.5025],"H1A":[45.6753,-73.5016],"H1B":[45.632,-73.5075],"H1C":[45.6656,-73.5367],"H1E":[45.6342,-73.5842],"H1G":[45.6109,-73.6211],"H1H":[45.5899,-73.6389],"H1J":[45.6097,-73.5794],"H1K":[45.6097,-73.5472],"H1L":[45.6043,-73.5178],"H1M":[45.5883,-73.5572],"H1N":[45.5779,-73.5304],"H1P":[45.5966,-73.5928],"H1R":[45.5864,-73.6082],"H1S":[45.5808,-73.5825],"H1T":[45.573,-73.5701],"H1V":[45.5585,-73.5386],"H1W":[45.5442,-73.5468],"H1X":[45.5583,-73.5701],"H1Y":[45.5486,-73.5788],"H1Z":[45.5694,-73.6221],"H2A":[45.5618,-73.599],"H2B":[45.5741,-73.6507],"H2C":[45.5606,-73.6584],"H2E":[45.5514,-73.6116],"H2G":[45.5438,-73.5927],"H2H":[45.5374,-73.5735],"H2J":[45.5302,-73.5831],"H2K":[45.5307,-73.5547],"H2L":[45.5186,-73.5545],"H2M":[45.5528,-73.6411],"H2N":[45.5394,-73.6513],"H2P":[45.5435,-73.6339],"H2R":[45.5401,-73.6225],"H2S":[45.5354,-73.6061],"H2T":[45.5247,-73.5953],"H2V":[45.5168,-73.6072],"H2W":[45.5176,-73.5804],"H2X":[45.5115,-73.5683],"H2Y":[45.5057,-73.555],"H2Z":[45.5052,-73.5622],"H3A":[45.504,-73.5747],"H3B":[45.5005,-73.5684],"H3C":[45.498,-73.5472],"H3E":[45.4594,-73.5501],"H3G":[45.4987,-73.5793],"H3H":[45.5009,-73.5877],"H3J":[45.4861,-73.5732],"H3K":[45.4805,-73.5554],"H3L":[45.5467,-73.6718],"H3M":[45.5383,-73.6932],"H3N":[45.5302,-73.6327],"H3P":[45.5217,-73.6393],"H3R":[45.5101,-73.6478],"H3S":[45.5063,-73.6297],"H3T":[45.5018,-73.6191],"H3V":[45.499,-73.6089],"H3W":[45.4897,-73.6312],"H3X":[45.4819,-73.6421],"H3Y":[45.4876,-73.6045],"H3Z":[45.4825,-73.5933],"H4A":[45.4717,-73.6149],"H4B":[45.4604,-73.6303],"H4C":[45.4737,-73.5882],"H4E":[45.4546,-73.5985],"H4G":[45.4643,-73.5698],"H4H":[45.4459,-73.5815],"H4J":[45.5313,-73.7091],"H4K":[45.5171,-73.7363],"H4L":[45.517,-73.6831],"H4M":[45.4979,-73.6886],"H4N":[45.5263,-73.6649],"H4P":[45.4964,-73.6647],"H4R":[45.5049,-73.7142],"H4S":[45.4858,-73.7433],"H4T":[45.4752,-73.6961],"H4V":[45.4671,-73.6487],"H4W":[45.47,-73.6686],"H4X":[45.4529,-73.6492],"H4Y":[45.8654,-72.7614],"H4Z":[45.5061,-73.5573],"H5A":[45.4992,-73.5646],"H5B":[45.5066,-73.5623],"H7A":[45.6739,-73.5924],"H7B":[45.6757,-73.6388],"H7C":[45.6168,-73.6492],"H7E":[45.6225,-73.6949],"H7G":[45.5771,-73.6873],"H7H":[45.6409,-73.7542],"H7J":[45.6625,-73.7002],"H7K":[45.6213,-73.7398],"H7L":[45.6168,-73.7825],"H7M":[45.5984,-73.7159],"H7N":[45.5501,-73.6992],"H7P":[45.578,-73.8004],"H7R":[45.5526,-73.8507],"H7S":[45.5793,-73.7367],"H7T":[45.5573,-73.7725],"H7V":[45.5478,-73.7368],"H7W":[45.5338,-73.7652],"H7X":[45.5334,-73.8159],"H7Y":[45.5284,-73.8509],"H8N":[45.438,-73.6215],"H8P":[45.4011,-73.619],"H8R":[45.3994,-73.6506],"H8S":[45.4402,-73.6747],"H8T":[45.4419,-73.7057],"H8Y":[45.5084,-73.8075],"H8Z":[45.5069,-73.8407],"H9A":[45.4948,-73.8317],"H9B":[45.4897,-73.7958],"H9C":[45.5055,-73.8789],"H9E":[45.4865,-73.9092],"H9G":[45.4756,-73.8367],"H9H":[45.4683,-73.8565],"H9J":[45.4501,-73.8659],"H9K":[45.4577,-73.9162],"H9P":[45.4679,-73.7748],"H9R":[45.4487,-73.8167],"H9S":[45.4414,-73.7749],"H9W":[45.4334,-73.8659],"H9X":[45.4062,-73.9456],"J0A":[45.8382,-71.9542],"J0B":[45.1001,-72.0491],"J0C":[45.8567,-72.6966],"J0E":[45.2831,-72.5244],"J0G":[46.021,-72.8239],"J0H":[45.6609,-72.77],"J0J":[45.1529,-73.1636],"J0K":[46.7966,-73.8705],"J0L":[45.1956,-73.5695],"J0M":[58.3269,-72.1637],"J0N":[45.5135,-74.0534],"J0P":[45.3655,-74.312],"J0R":[45.866,-74.1785],"J0S":[45.1082,-74.0451],"J0T":[46.3002,-74.5855],"J0V":[45.8265,-74.9318],"J0W":[47.0921,-75.7967],"J0X":[46.307,-76.7653],"J0Y":[52.1046,-75.2807],"J0Z":[47.8626,-78.824],"J1A":[45.1334,-71.7991],"J1C":[45.4797,-71.9492],"J1E":[45.4231,-71.8723],"J1G":[45.4024,-71.8479],"J1H":[45.3891,-71.8986],"J1J":[45.4131,-71.9238],"J1K":[45.3822,-71.9327],"J1L":[45.4113,-71.9586],"J1M":[45.3656,-71.842],"J1N":[45.3395,-72.0128],"J1R":[45.3966,-72.0422],"J1S":[45.5668,-71.9991],"J1T":[45.7668,-71.9324],"J1X":[45.2668,-72.1491],"J1Z":[45.9334,-72.4324],"J2A":[45.8152,-72.4027],"J2B":[45.9061,-72.5929],"J2C":[45.8893,-72.5055],"J2E":[45.9099,-72.5289],"J2G":[45.4046,-72.7202],"J2H":[45.3938,-72.7005],"J2J":[45.4005,-72.7825],"J2K":[45.2001,-72.7491],"J2L":[45.3168,-72.6491],"J2M":[45.3501,-72.5658],"J2N":[45.2834,-72.9824],"J2R":[45.6567,-72.9237],"J2S":[45.6139,-72.9912],"J2T":[45.5971,-72.9366],"J2W":[45.3694,-73.3137],"J2X":[45.309,-73.219],"J2Y":[45.3114,-73.3556],"J3A":[45.3339,-73.2744],"J3B":[45.2832,-73.2792],"J3E":[45.5834,-73.3325],"J3G":[45.5946,-73.2283],"J3H":[45.5527,-73.1755],"J3L":[45.4501,-73.2825],"J3M":[45.4334,-73.1659],"J3N":[45.5334,-73.2825],"J3P":[46.0365,-73.0665],"J3R":[46.0206,-73.1439],"J3T":[46.2168,-72.6158],"J3V":[45.532,-73.3437],"J3X":[45.6834,-73.4325],"J3Y":[45.4906,-73.3991],"J3Z":[45.4981,-73.4012],"J4B":[45.591,-73.4361],"J4G":[45.5679,-73.4761],"J4H":[45.5372,-73.5056],"J4J":[45.5362,-73.4721],"J4K":[45.5183,-73.5023],"J4L":[45.5181,-73.4576],"J4M":[45.5418,-73.4382],"J4N":[45.5523,-73.4558],"J4P":[45.5073,-73.5082],"J4R":[45.4924,-73.5009],"J4S":[45.481,-73.497],"J4T":[45.4973,-73.4676],"J4V":[45.4865,-73.4622],"J4W":[45.4674,-73.4832],"J4X":[45.4455,-73.4841],"J4Y":[45.4414,-73.4561],"J4Z":[45.4424,-73.4231],"J5A":[45.3668,-73.5659],"J5B":[45.3668,-73.5492],"J5C":[45.4001,-73.5825],"J5J":[45.8306,-73.9191],"J5K":[45.7334,-74.1325],"J5L":[45.7987,-74.0727],"J5M":[45.8501,-73.7659],"J5R":[45.4168,-73.4992],"J5T":[45.8834,-73.2825],"J5V":[46.2559,-72.9415],"J5W":[45.8232,-73.4294],"J5X":[45.8501,-73.4825],"J5Y":[45.7774,-73.4252],"J5Z":[45.7643,-73.5036],"J6A":[45.7395,-73.4588],"J6E":[46.0168,-73.4492],"J6J":[45.3691,-73.7216],"J6K":[45.3526,-73.7305],"J6N":[45.3168,-73.8659],"J6R":[45.3168,-73.7492],"J6S":[45.2702,-74.0482],"J6T":[45.2409,-74.1098],"J6V":[45.714,-73.5357],"J6W":[45.7064,-73.6178],"J6X":[45.7275,-73.7062],"J6Y":[45.7,-73.752],"J6Z":[45.6694,-73.7752],"J7A":[45.6383,-73.7975],"J7B":[45.6602,-73.8157],"J7C":[45.689,-73.8671],"J7E":[45.6442,-73.8448],"J7G":[45.6095,-73.8378],"J7H":[45.6209,-73.8728],"J7J":[45.7045,-73.9472],"J7K":[45.77,-73.6049],"J7L":[45.7424,-73.6509],"J7M":[45.7888,-73.7442],"J7N":[45.6345,-74.1005],"J7P":[45.5779,-73.8809],"J7R":[45.574,-73.94],"J7T":[45.3702,-74.1249],"J7V":[45.4001,-74.0325],"J7W":[45.3665,-73.9736],"J7X":[45.2691,-74.2339],"J7Y":[45.8058,-74.0165],"J7Z":[45.7788,-73.9829],"J8A":[45.9334,-74.0159],"J8B":[45.9501,-74.1325],"J8C":[46.0501,-74.2825],"J8E":[46.1949,-74.6264],"J8G":[45.6834,-74.4159],"J8H":[45.6501,-74.3325],"J8L":[45.5856,-75.4208],"J8M":[45.5435,-75.4274],"J8N":[45.6501,-75.666],"J8P":[45.4869,-75.6157],"J8R":[45.5287,-75.6088],"J8T":[45.4776,-75.7059],"J8V":[45.5711,-75.7615],"J8X":[45.44,-75.7119],"J8Y":[45.448,-75.7434],"J8Z":[45.4716,-75.7616],"J9A":[45.4279,-75.7711],"J9B":[45.5001,-75.7827],"J9E":[46.3834,-75.966],"J9H":[45.3932,-75.8288],"J9J":[45.4394,-75.8465],"J9L":[46.5501,-75.4993],"J9P":[48.1002,-77.7828],"J9T":[48.5669,-78.1162],"J9V":[47.3334,-79.433],"J9X":[48.2855,-78.8234],"J9Y":[48.1607,-79.0714],"J9Z":[48.8002,-79.1996]};
  /* ER_DATA_END */
  var ER_CSV_ENHANCED = 'https://www.msss.gouv.qc.ca/professionnels/statistiques/documents/urgences/Releve_horaire_urgences_7jours_nbpers.csv';
  var ER_CSV_BASIC = 'https://www.msss.gouv.qc.ca/professionnels/statistiques/documents/urgences/Releve_horaire_urgences_7jours.csv';
  var ER_CKAN_ENHANCED = 'b256f87f-40ec-4c79-bdba-a23e9c50e741';
  var ER_CKAN_BASIC = 'a9272cc9-8234-40d1-9806-9f6b4c75c20d';
  var erCache = { rows: [], updated: '', source: '', fetchedAt: 0 };
  function erNum(v) {
    if (v === undefined || v === null) return null;
    var s = String(v).trim();
    if (!s) return null;
    var n = parseFloat(s.replace(',', '.'));
    return isNaN(n) ? null : n;
  }
  function erToRow(d) {
    var permit = String(d.No_permis_installation || '').trim();
    if (!permit) return null;
    var occ = erNum(d.Nombre_de_civieres_occupees);
    var cap = erNum(d.Nombre_de_civieres_fonctionnelles);
    return {
      permit: permit,
      name: String(d.Nom_installation || '').trim(),
      region: String(d.Region || '').trim(),
      occupancy: (occ !== null && cap) ? Math.round(occ / cap * 100) : null,
      occupied: occ,
      capacity: cap,
      waiting: erNum(d.Nombre_total_de_patients_en_attente_de_PEC),
      present: erNum(d["Nombre_total_de_patients_presents_a_lurgence"]),
      over24: erNum(d.Nombre_de_patients_sur_civiere_plus_de_24_heures),
      avg_wait_room: String(d.DMS_ambulatoire_horaire || '').trim(),
      updated: String(d.Mise_a_jour || '').trim()
    };
  }
  function parseERCSV(text) {
    var table = [], row = [], field = '', inQuotes = false;
    text = String(text || '');
    for (var i = 0; i < text.length; i++) {
      var c = text.charAt(i);
      if (inQuotes) {
        if (c === '"') {
          if (text.charAt(i + 1) === '"') { field += '"'; i++; } else inQuotes = false;
        } else field += c;
      } else if (c === '"') inQuotes = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text.charAt(i + 1) === '\n') i++;
        row.push(field); field = ''; table.push(row); row = [];
      } else field += c;
    }
    if (field !== '' || row.length) { row.push(field); table.push(row); }
    if (!table.length) return [];
    var hdr = table[0].map(function (h) { return String(h || '').replace(/^\uFEFF/, '').trim(); });
    var out = [];
    for (var r = 1; r < table.length; r++) {
      var d = {};
      hdr.forEach(function (h, j) { d[h] = table[r][j]; });
      var item = erToRow(d);
      if (item) out.push(item);
    }
    return out;
  }
  function decodeERBuffer(buf) {
    if (typeof buf === 'string') return buf;
    var bytes = new Uint8Array(buf || []);
    try {
      if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
        return new TextDecoder('utf-8').decode(bytes);
      }
      try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
      catch (e) { return new TextDecoder('windows-1252').decode(bytes); }
    } catch (e2) {
      var s = '';
      for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
      return s;
    }
  }
  function httpGet(url, responseType) {
    return new Promise(function (resolve, reject) {
      if (typeof GM_xmlhttpRequest === 'function') {
        try {
          GM_xmlhttpRequest({
            method: 'GET', url: url, responseType: responseType || 'text', timeout: 20000,
            onload: function (r) {
              if (r.status >= 200 && r.status < 300) resolve(responseType === 'text' ? (r.responseText || r.response) : r.response);
              else reject(new Error('HTTP ' + r.status));
            },
            onerror: function () { reject(new Error('网络请求失败')); },
            ontimeout: function () { reject(new Error('请求超时')); }
          });
          return;
        } catch (e) {}
      }
      if (typeof fetch !== 'function') { reject(new Error('当前浏览器没有可用的网络接口')); return; }
      fetch(url).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return responseType === 'arraybuffer' ? r.arrayBuffer() : r.text();
      }).then(resolve, reject);
    });
  }
  function erDedup(rows) {
    var byPermit = {};
    rows.forEach(function (r) {
      if (!byPermit[r.permit] || String(r.updated || '') >= String(byPermit[r.permit].updated || '')) byPermit[r.permit] = r;
    });
    return Object.keys(byPermit).map(function (k) { return byPermit[k]; });
  }
  async function erRowsFromCSV(url) {
    var buf = await httpGet(url, 'arraybuffer');
    return erDedup(parseERCSV(decodeERBuffer(buf)));
  }
  async function erRowsFromCKAN(resourceId) {
    var url = 'https://www.donneesquebec.ca/recherche/api/3/action/datastore_search?resource_id=' + encodeURIComponent(resourceId) + '&limit=1000';
    var parsed = JSON.parse(await httpGet(url, 'text'));
    var records = (parsed && parsed.result && parsed.result.records) || [];
    return erDedup(records.map(erToRow).filter(Boolean));
  }
  async function fetchERRows(force) {
    if (!force && erCache.rows.length && Date.now() - erCache.fetchedAt < 10 * 60 * 1000) return erCache;
    var sources = [
      ['MSSS 增强数据', function () { return erRowsFromCSV(ER_CSV_ENHANCED); }],
      ['MSSS 基础数据', function () { return erRowsFromCSV(ER_CSV_BASIC); }],
      ['Données Québec 增强镜像', function () { return erRowsFromCKAN(ER_CKAN_ENHANCED); }],
      ['Données Québec 基础镜像', function () { return erRowsFromCKAN(ER_CKAN_BASIC); }]
    ];
    var errors = [];
    for (var i = 0; i < sources.length; i++) {
      try {
        var rows = await sources[i][1]();
        if (rows.length >= 20) {
          erCache = { rows: rows, updated: rows.length ? rows[0].updated : '', source: sources[i][0], fetchedAt: Date.now() };
          return erCache;
        }
        errors.push(sources[i][0] + '只有 ' + rows.length + ' 家');
      } catch (e) { errors.push(sources[i][0] + '：' + (e.message || e)); }
    }
    throw new Error('官方急诊数据暂时拉不到（' + errors.join('；') + '）');
  }
  function erOriginFromPostal(code) {
    var c = String(code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (!/^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(c)) return null;
    var f = ER_FSA[c.slice(0, 3)];
    if (!f) return null;
    return { lat: f[0], lng: f[1], label: '邮编 ' + c.slice(0, 3) + ' ' + c.slice(3), postal: c };
  }
  function haversineKm(a, b) {
    var R = 6371.0, rad = function (x) { return x * Math.PI / 180; };
    var p1 = rad(a.lat), p2 = rad(b.lat);
    var dp = rad(b.lat - a.lat), dl = rad(b.lng - a.lng);
    var h = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function buildERResults(rows, origin, mode) {
    var out = [];
    (rows || []).forEach(function (row) {
      var h = ER_HOSPITALS[row.permit];
      if (!h) return;
      var kind = h[2] === 1 ? 'pediatric' : (h[2] === 2 ? 'specialized' : 'general');
      if (mode === 'adult' && kind === 'pediatric') return;
      if (mode === 'child' && kind === 'specialized') return;
      var item = {};
      Object.keys(row).forEach(function (k) { item[k] = row[k]; });
      item.kind = kind;
      item.distance_km = Math.round(haversineKm(origin, { lat: h[0], lng: h[1] }) * 10) / 10;
      out.push(item);
    });
    if (mode === 'child') {
      out.sort(function (a, b) {
        return ((a.kind === 'pediatric' ? 0 : 1) - (b.kind === 'pediatric' ? 0 : 1)) || a.distance_km - b.distance_km;
      });
    } else out.sort(function (a, b) { return a.distance_km - b.distance_km; });
    return { count: out.length, results: out.slice(0, 20) };
  }
  async function getERResults(opts) {
    opts = opts || {};
    var origin = opts.origin || erOriginFromPostal(opts.postal || '');
    if (!origin) throw new Error('邮编格式不对，或找不到这个邮编的位置');
    var packet = await fetchERRows(!!opts.force);
    var built = buildERResults(packet.rows, origin, opts.mode || 'adult');
    return { updated: packet.updated, source: packet.source, origin: origin, count: built.count, results: built.results };
  }

  /* field patterns (normalized EN + FR) */
  var PAT = {
    firstName: ['first name', 'prenom', 'given name'],
    lastName: ['last name', 'nom de famille', 'family name', 'surname', 'nom'],
    card: ['health insurance number', 'numero d assurance maladie', 'assurance maladie', 'health card number', 'numero de la carte'],
    seq: ['sequential number', 'numero sequentiel', 'numero de sequence', 'sequence number'],
    birthYear: ['year of birth', 'annee de naissance', 'birth year', 'annee', 'year'],
    birthDay: ['jour', 'day'],
    birthMonth: ['mois', 'month'],
    email: ['email', 'courriel', 'e mail'],
    phone: ['phone', 'telephone'],
    postal: ['postal code', 'code postal']
  };
  var claimed = {};
  function findField(key, kinds) {
    var pats = PAT[key];
    var els = deepAll('input,select,textarea,[role="combobox"],mat-select');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (claimed[key] === el) return el;
      if (Object.keys(claimed).some(function (k) { return claimed[k] === el; })) continue;
      if (kinds && kinds.indexOf(el.tagName) < 0 && !(kinds.indexOf('COMBO') >= 0 && (el.getAttribute && el.getAttribute('role') === 'combobox' || el.tagName === 'MAT-SELECT'))) continue;
      var t = el.type;
      if (t === 'hidden' || t === 'checkbox' || t === 'radio' || t === 'submit' || t === 'button') continue;
      var lt = norm(labelText(el));
      for (var j = 0; j < pats.length; j++) {
        if (lt.indexOf(pats[j]) >= 0) { claimed[key] = el; return el; }
      }
    }
    return null;
  }
  function peekField(key) {
    var pats = PAT[key];
    var els = deepAll('input,select,textarea,[role="combobox"],mat-select');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], t = el.type;
      if (t === 'hidden' || t === 'checkbox' || t === 'radio' || t === 'submit' || t === 'button') continue;
      var lt = norm(labelText(el));
      for (var j = 0; j < pats.length; j++) if (lt.indexOf(pats[j]) >= 0) return el;
    }
    return null;
  }
  async function ensureIdentityPage(report) {
    if (peekField('firstName')) return true;
    report.push('· 不在身份页，先定位到身份验证页…');
    try { location.hash = '#/'; } catch (e) {}
    if ((location.hash || '') !== '#/') {
      try { location.href = 'https://appointmentaccess.telushealth.com/#/'; } catch (e) {}
    }
    for (var i = 0; i < 30; i++) {
      await sleep(200);
      if (peekField('firstName')) return true;
    }
    return false;
  }
  function radioOptionText(input) {
    var lab = input.closest ? (input.closest('label') || input.closest('mat-radio-button') || input.closest('.radio') || input.parentElement) : null;
    return norm(lab ? lab.textContent : (input.value || ''));
  }
  function clickRadioWithText(wantedList) {
    var radios = deepAll('input[type="radio"]');
    for (var i = 0; i < radios.length; i++) {
      var r = radios[i];
      var t = radioOptionText(r);
      for (var j = 0; j < wantedList.length; j++) {
        if (t === wantedList[j] || t.indexOf(wantedList[j]) === 0) {
          if (r.checked) return true;
          var clickTarget = r;
          if (!visible(r)) {
            var wrap = r.closest('label') || r.closest('mat-radio-button') || r.parentElement;
            if (wrap) clickTarget = wrap;
          }
          clickEl(clickTarget);
          if (!r.checked) { try { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); r.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} }
          return true;
        }
      }
    }
    return false;
  }

  /* ---------------- fill engine ---------------- */
  function describeEl(el) {
    var s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    var cls = (el.getAttribute && el.getAttribute('class')) || '';
    if (cls) s += '.' + cls.trim().split(/\s+/).slice(0, 2).join('.');
    if (el.disabled) s += ' disabled';
    if (el.getAttribute && el.getAttribute('aria-disabled') === 'true') s += ' aria-disabled';
    return s;
  }
  function findOptionScroller() {
    var cands = deepAll('[role="listbox"],cdk-virtual-scroll-viewport,[class*="virtual"],[class*="panel"],[class*="dropdown"],[class*="menu"],ul');
    var best = null;
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i];
      if (c.scrollHeight && c.clientHeight && c.scrollHeight - c.clientHeight > 10) return c;
      if (!best && c.querySelector && c.querySelector('[role="option"],li,mat-option')) best = c;
    }
    return best;
  }
  async function typeLikeHuman(el, value) {
    if (!el || !value) return;
    try { el.focus(); } catch (e) {}
    setNativeValue(el, '');
    for (var i = 0; i < value.length; i++) {
      var ch = value.charAt(i);
      try { el.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true })); } catch (e) {}
      setNativeValue(el, value.slice(0, i + 1));
      try { el.dispatchEvent(new KeyboardEvent('keyup', { key: ch, bubbles: true })); } catch (e) {}
      await sleep(30);
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
    try { el.dispatchEvent(new Event('blur', { bubbles: true })); } catch (e) {}
  }
  async function pickElSelect(wrap, year) {
    var input = wrap.querySelector('input');
    if (input && !input.readOnly && !input.disabled) {
      setNativeValue(input, String(year));
      await sleep(500);
    } else {
      clickEl(wrap);
      await sleep(400);
    }
    for (var k = 0; k < 20; k++) {
      var items = deepAll('.el-select-dropdown__item');
      var clicked = false, anyVisible = false;
      for (var i = 0; i < items.length; i++) {
        var dd = items[i].closest ? items[i].closest('.el-select-dropdown') : null;
        if (dd && dd.style && dd.style.display === 'none') continue;
        anyVisible = true;
        if (norm(items[i].textContent) === String(year)) { clickEl(items[i]); clicked = true; break; }
      }
      if (clicked) return true;
      if (!anyVisible && input && k === 4) clickEl(input);
      var w = deepAll('.el-select-dropdown__wrap')[0];
      if (w) { try { w.scrollTop += 300; } catch (e) {} w.dispatchEvent(new Event('scroll', { bubbles: true })); }
      await sleep(200);
    }
    return false;
  }
  function readControlValue(el) {
    if (el.tagName === 'SELECT') return el.value || '';
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return (el.value || '').trim();
    var wrap = el.closest ? el.closest('.el-select') : null;
    var inp = (wrap && wrap.querySelector('input')) || (el.querySelector ? el.querySelector('input') : null);
    if (inp) return (inp.value || '').trim();
    var m = norm(el.textContent).match(/(19|20)\d{2}/);
    return m ? m[0] : '';
  }
  /* returns 'filled' | 'auto' | 'mismatch' | 'failed' */
  async function setBirthYear(year, diag, member) {
    diag = diag || {};
    var nudged = false, comboTries = 0;
    for (var attempt = 0; attempt < 75; attempt++) {
      var el = findField('birthYear');
      if (el) {
        var dis = el.disabled || (el.getAttribute && el.getAttribute('aria-disabled') === 'true');
        diag.state = describeEl(el);
        if (dis) {
          /* disabled = the site auto-selected the year from the card number; verify and skip */
          var cur = readControlValue(el);
          if (cur && cur !== String(year)) { diag.mismatch = cur; return 'mismatch'; }
          if (cur === String(year)) return 'auto';
          if (!nudged && attempt >= 8) {
            nudged = true;
            if (claimed.card && member) await typeLikeHuman(claimed.card, member.card);
          }
          if (attempt >= 24) return 'auto';
        } else if (el.closest && el.closest('.el-select')) {
          var wrap = el.closest('.el-select');
          if (comboTries < 2) {
            comboTries++;
            if (await pickElSelect(wrap, year)) return 'filled';
            diag.state += '，el-select 里没选上 ' + year;
          }
        } else if (el.tagName === 'SELECT') {
            var opts = $all('option', el);
            for (var i = 0; i < opts.length; i++) {
              if (norm(opts[i].textContent) === String(year) || opts[i].value === String(year)) {
                setNativeValue(el, opts[i].value); return 'filled';
              }
            }
            diag.state += '，选项' + opts.length + '个里没 ' + year;
          } else if (el.tagName === 'INPUT') {
            setNativeValue(el, String(year)); return 'filled';
          } else if (comboTries < 2) {
            comboTries++;
            var inner = el.querySelector ? el.querySelector('input') : null;
            if (inner && !inner.value) { setNativeValue(inner, String(year)); await sleep(400); }
            clickEl(el);
            try { el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); } catch (e) {}
            var picked = false, seen = 0, stage = 0;
            for (var k = 0; k < 30 && !picked; k++) {
              await sleep(150);
              var options = deepAll('[role="option"],mat-option,.mat-option,[role="listbox"] li,ul li');
              if (options.length) seen = options.length;
              for (var m = 0; m < options.length; m++) {
                if (norm(options[m].textContent) === String(year)) { clickEl(options[m]); picked = true; break; }
              }
              if (picked) break;
              if (k % 3 === 2) {
                var sc = findOptionScroller();
                if (sc) {
                  stage++;
                  try { sc.scrollTop = stage <= 4 ? sc.scrollTop + (sc.clientHeight || 320) : (sc.scrollHeight || 99999); } catch (e) {}
                  sc.dispatchEvent(new Event('scroll', { bubbles: true }));
                }
              }
            }
            if (picked) return 'filled';
            if (inner && inner.value === String(year) && !seen) return 'filled';
            diag.state += '，点开后没找到年份选项';
          }
      } else {
        diag.state = '没找到出生年份控件';
      }
      await sleep(200);
    }
    return 'failed';
  }
  function tickConsent() {
    var boxes = deepAll('input[type="checkbox"]');
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      var t = norm(labelText(b)) + ' ' + norm(b.closest('label,div') ? b.closest('label,div').textContent : '');
      if (t.indexOf('privacy policy') >= 0 || t.indexOf('terms of use') >= 0 || t.indexOf('i have read') >= 0 ||
          t.indexOf('politique de confidentialite') >= 0 || t.indexOf('conditions d utilisation') >= 0 || t.indexOf('consent') >= 0) {
        if (b.checked) return true;
        var target = visible(b) ? b : (b.closest('label') || b.closest('mat-checkbox') || b.parentElement || b);
        clickEl(target);
        if (!b.checked) { try { b.checked = true; b.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {} }
        return b.checked;
      }
    }
    return null; /* no consent box on this page */
  }
  async function clickContinue() {
    for (var attempt = 0; attempt < 12; attempt++) {
      var btns = deepAll('button,[role="button"],input[type="submit"]');
      for (var i = 0; i < btns.length; i++) {
        var t = norm(btns[i].textContent || btns[i].value || '');
        if (t === 'continue' || t === 'continuer' || t === 'poursuivre') {
          if (!btns[i].disabled) { clickEl(btns[i]); return true; }
        }
      }
      await sleep(250);
    }
    return false;
  }
  function findPostalInput() {
    claimed = {};
    return findField('postal', ['INPUT']);
  }

  var postalWatchUntil = 0;
  function armPostalWatch() { postalWatchUntil = Date.now() + 180000; }
  setInterval(function () {
    if (Date.now() > postalWatchUntil) return;
    var d = loadData();
    if (!d.shared.postal) { postalWatchUntil = 0; return; }
    var inp = findPostalInput();
    if (inp && !inp.value) {
      setNativeValue(inp, d.shared.postal.toUpperCase());
      postalWatchUntil = 0;
      showToast('已自动填入邮编 ' + d.shared.postal.toUpperCase());
    }
  }, 800);

  /* ---------------- paste import parser ---------------- */
  function parsePaste(text) {
    var out = {};
    var rest = ' ' + (text || '') + ' ';
    var m;
    m = rest.match(/[A-Za-z]{4}[\s-]?\d{4}[\s-]?\d{4}/);
    if (m) { out.card = m[0].replace(/[\s-]/g, '').toUpperCase(); rest = rest.replace(m[0], ' '); }
    m = rest.match(/[\w.+-]+@[\w-]+\.[\w.]+/);
    if (m) { out.email = m[0]; rest = rest.replace(m[0], ' '); }
    m = rest.match(/[A-Za-z]\d[A-Za-z][\s-]?\d[A-Za-z]\d/);
    if (m) { out.postal = m[0].toUpperCase().replace(/[\s-]/g, '').replace(/^(.{3})(.{3})$/, '$1 $2'); rest = rest.replace(m[0], ' '); }
    m = rest.match(/\d{3}[\s-]?\d{3}[\s-]?\d{4}/);
    if (m) { out.phone = m[0].replace(/[\s-]/g, ''); rest = rest.replace(m[0], ' '); }
    var lines = rest.split(/[\n,;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    lines.forEach(function (line) {
      if (/^\d{4}$/.test(line) && +line >= 1920 && +line <= 2030) { out.birthYear = line; return; }
      if (/^\d{1,2}$/.test(line)) { out.seq = ('0' + line).slice(-2); return; }
      if (/^(女|f|female)$/i.test(line)) { out.sex = 'F'; return; }
      if (/^(男|m|male)$/i.test(line)) { out.sex = 'M'; return; }
      if (/^[A-Za-zÀ-ÿ' -]+$/.test(line) && !out.firstName) {
        var toks = line.split(/\s+/);
        out.firstName = toks[0];
        if (toks.length > 1) out.lastName = toks.slice(1).join(' ');
      }
    });
    return out;
  }

  /* ---------------- import / export ---------------- */
  function importJSON(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return false; }
    if (!obj || typeof obj !== 'object') return false;
    var members = Array.isArray(obj) ? obj : obj.members;
    if (!Array.isArray(members)) return false;
    function s(v) { return v == null ? '' : String(v); }
    var clean = {
      shared: { phone: '', email: '', postal: '', lang: '' },
      members: members.map(function (mb) {
        mb = mb || {};
        var seqDigits = s(mb.seq).replace(/\D/g, '');
        var sexUp = s(mb.sex).toUpperCase();
        return {
          firstName: s(mb.firstName),
          lastName: s(mb.lastName),
          card: s(mb.card).replace(/[\s-]/g, '').toUpperCase(),
          seq: seqDigits ? ('0' + seqDigits).slice(-2) : '',
          birthYear: s(mb.birthYear).replace(/\D/g, '').slice(0, 4),
          sex: sexUp === 'M' ? 'M' : (sexUp === 'F' ? 'F' : '')
        };
      })
    };
    if (!Array.isArray(obj) && obj.shared) {
      clean.shared.phone = s(obj.shared.phone);
      clean.shared.email = s(obj.shared.email);
      clean.shared.postal = s(obj.shared.postal);
      clean.shared.lang = s(obj.shared.lang);
    }
    saveData(clean);
    return true;
  }

  /* ---------------- RVSQ (Rendez-vous santé Québec) ----------------
     Identification page (Principale.aspx, ASP.NET Web Forms): first name,
     last name, health insurance number, sequential number, FULL date of
     birth (day input / month select / year input), RAMQ consent checkbox,
     Continue (disabled until the form validates). The month/day are not in
     the member profile — they are decoded from the card number itself,
     whose 8 digits are YY MM DD + 2 (month +50 for women). */
  function dobFromCard(card, birthYear) {
    var digits = String(card || '').slice(4);
    if (!/^\d{8}$/.test(digits)) return null;
    var yy = digits.slice(0, 2);
    var mmRaw = parseInt(digits.slice(2, 4), 10);
    var month = mmRaw > 50 ? mmRaw - 50 : mmRaw;
    var day = parseInt(digits.slice(4, 6), 10);
    if (!(month >= 1 && month <= 12 && day >= 1 && day <= 31)) return null;
    if (birthYear && String(birthYear).slice(-2) !== yy) return { mismatch: yy };
    var year = birthYear ? parseInt(birthYear, 10) : (parseInt(yy, 10) >= 30 ? 1900 + parseInt(yy, 10) : 2000 + parseInt(yy, 10));
    return { year: year, month: month, day: day };
  }
  var MONTHS_FR = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  var MONTHS_EN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  function setMonthSelect(sel, month) {
    var opts = $all('option', sel);
    for (var i = 0; i < opts.length; i++) {
      var v = String(opts[i].value || '').trim();
      var t = norm(opts[i].textContent);
      if (v === String(month) || v === pad2(month) || t === MONTHS_FR[month - 1] || t === MONTHS_EN[month - 1] ||
          norm(v) === MONTHS_FR[month - 1] || norm(v) === MONTHS_EN[month - 1]) {
        setNativeValue(sel, opts[i].value);
        return true;
      }
    }
    return false;
  }
  function tickConsentRVSQ() {
    var boxes = deepAll('input[type="checkbox"]');
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      var t = norm(labelText(b)) + ' ' + norm(b.closest('label,div') ? b.closest('label,div').textContent : '');
      if (t.indexOf('accepte') >= 0 || t.indexOf('agree') >= 0 || t.indexOf('ramq') >= 0) {
        if (b.checked) return true;
        var target = visible(b) ? b : (b.closest('label') || b.parentElement || b);
        clickEl(target);
        if (!b.checked) { try { b.checked = true; b.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {} }
        return b.checked;
      }
    }
    return false;
  }
  async function clickRvsqContinue() {
    for (var attempt = 0; attempt < 40; attempt++) {
      var btns = deepAll('button,input[type="submit"],input[type="button"]');
      for (var i = 0; i < btns.length; i++) {
        var el = btns[i];
        var t = norm(el.textContent || el.value || '');
        var idn = norm((el.id || '') + ' ' + (el.name || ''));
        if (t === 'continuer' || t === 'continue' || idn.indexOf('btncontinuer') >= 0 || idn.indexOf('btncontinue') >= 0) {
          if (!el.disabled && el.getAttribute('aria-disabled') !== 'true') { clickEl(el); return true; }
        }
      }
      await sleep(250);
    }
    return false;
  }
  var PENDING_KEY = 'qcHealthPendingRunV1';
  var REPORT_KEY = 'qcHealthLastReportV1';
  function savePendingRun(member, site) { kvSet(PENDING_KEY, JSON.stringify({ t: Date.now(), member: member, site: site || SITE })); }
  function takePendingRun() {
    var raw = kvGet(PENDING_KEY);
    if (!raw) return null;
    try {
      var o = JSON.parse(raw);
      if (!o || !o.member) { kvSet(PENDING_KEY, ''); return null; }
      if (Date.now() - o.t >= 120000) { kvSet(PENDING_KEY, ''); return null; }
      if (o.site && o.site !== SITE) return null; /* meant for the other platform; leave it until it expires */
      kvSet(PENDING_KEY, '');
      return o;
    } catch (e) { kvSet(PENDING_KEY, ''); return null; }
  }
  function loadPersistedReport() {
    var raw = kvGet(REPORT_KEY);
    if (!raw) return null;
    try { var o = JSON.parse(raw); if (o && Array.isArray(o.lines) && Date.now() - o.t < 15 * 60 * 1000) return o; } catch (e) {}
    return null;
  }
  async function runAutoRVSQ(member, report) {
    function miss(what) { report.push('✗ 缺：' + what); }
    var ok = true;
    if (!member.firstName || !member.lastName) { miss('姓名'); ok = false; }
    if (!/^[A-Z]{4}\d{8}$/.test(member.card || '')) { miss('健康卡号（4字母+8数字）'); ok = false; }
    if (!/^\d{2}$/.test(member.seq || '')) { miss('序列号（2位）'); ok = false; }
    if (!member.birthYear) { miss('出生年份'); ok = false; }
    if (!ok) { report.push('⚠ 资料不全，没有提交任何东西。先补全档案。'); return false; }
    var dob = dobFromCard(member.card, member.birthYear);
    if (!dob) { report.push('✗ 没法从卡号里解出出生月/日（RVSQ 要填完整出生日期），已停下。'); return false; }
    if (dob.mismatch) { report.push('✗ 卡号里的年份尾数是 ' + dob.mismatch + '，和档案出生年份 ' + member.birthYear + ' 对不上，已停下。'); return false; }

    running = true;
    claimed = {};
    try {
      if (!peekField('firstName')) {
        for (var w = 0; w < 12; w++) { await sleep(250); if (peekField('firstName')) break; }
      }
      if (!peekField('firstName')) {
        savePendingRun(member, 'rvsq');
        report.push('· 不在 RVSQ 身份页，先打开身份页，到了自动继续…');
        setReport(report);
        try { location.href = RVSQ_URL; } catch (e) {}
        return false;
      }
      var f;
      f = findField('firstName', ['INPUT']); if (f) { setNativeValue(f, member.firstName); report.push('✓ 名'); } else report.push('✗ 没找到「名」输入框');
      f = findField('lastName', ['INPUT']); if (f) { setNativeValue(f, member.lastName); report.push('✓ 姓'); } else report.push('✗ 没找到「姓」输入框');
      f = findField('card', ['INPUT']); if (f) { setNativeValue(f, member.card); report.push('✓ 健康卡号'); } else report.push('✗ 没找到健康卡号输入框');
      f = findField('seq', ['INPUT']); if (f) { setNativeValue(f, member.seq); report.push('✓ 序列号'); } else report.push('✗ 没找到序列号输入框');
      var dEl = findField('birthDay', ['INPUT']);
      if (dEl) { setNativeValue(dEl, String(dob.day)); report.push('✓ 出生日 ' + dob.day); } else report.push('✗ 没找到出生「日」输入框');
      var mEl = findField('birthMonth', ['SELECT']);
      if (mEl && setMonthSelect(mEl, dob.month)) report.push('✓ 出生月 ' + dob.month + ' 月');
      else report.push('✗ 出生月没选上');
      var yEl = findField('birthYear', ['INPUT']);
      if (yEl) { setNativeValue(yEl, String(dob.year)); report.push('✓ 出生年 ' + dob.year); } else report.push('✗ 没找到出生「年」输入框');
      report.push('· 出生日期由健康卡号自动解出：' + dob.year + '-' + pad2(dob.month) + '-' + pad2(dob.day) + '，核对一下对不对');
      var coreOk = report.filter(function (l) { return l.indexOf('✗') === 0; }).length === 0;
      if (!coreOk) { report.push('⚠ 有字段没填上，已停下，没有点 Continue。你手动补上后自己点 Continue。'); return false; }
      if (!tickConsentRVSQ()) { report.push('⚠ 同意框没找到或没勾上，已停下，没有点 Continue。'); return false; }
      report.push('✓ 已勾同意框');
      await sleep(300);
      var went = await clickRvsqContinue();
      if (went) {
        report.push('✓ 已点 Continue，正在进入选时间页。');
        report.push('· 接下来选诊所/时间；确认页会再问联系方式，由你手动填。');
        setReport(report);
        return true;
      }
      report.push('⚠ Continue 一直没启用 — 可能有字段被网站判为无效，对照上面的报告手动检查一下。');
      return false;
    } finally {
      running = false;
    }
  }

  /* ---------------- auto run ---------------- */
  var running = false;
  async function runAuto(member, report) {
    if (SITE === 'rvsq') return runAutoRVSQ(member, report);
    return runAutoTelus(member, report);
  }
  async function runAutoTelus(member, report) {
    if (running) return;
    var d = loadData();
    var sh = d.shared;
    function miss(what) { report.push('✗ 缺：' + what); }
    var ok = true;
    if (!member.firstName || !member.lastName) { miss('姓名'); ok = false; }
    if (!/^[A-Z]{4}\d{8}$/.test(member.card || '')) { miss('健康卡号（4字母+8数字）'); ok = false; }
    if (!/^\d{2}$/.test(member.seq || '')) { miss('序列号（2位）'); ok = false; }
    if (!member.birthYear) { miss('出生年份'); ok = false; }
    if (!member.sex) { miss('性别'); ok = false; }
    if (!sh.email) { miss('共享邮箱'); ok = false; }
    if (!sh.phone) { miss('共享电话'); ok = false; }
    if (!ok) { report.push('⚠ 资料不全，没有提交任何东西。先补全档案/共享信息。'); return false; }

    running = true;
    claimed = {};
    try {
      var ready = await ensureIdentityPage(report);
      if (!ready) { report.push('⚠ 已定位到身份页，但表单没出现。刷新页面后再点一次一键预约。'); return false; }
      var f;
      f = findField('firstName', ['INPUT']); if (f) { setNativeValue(f, member.firstName); report.push('✓ 名'); } else report.push('✗ 没找到「名」输入框');
      f = findField('lastName', ['INPUT']); if (f) { setNativeValue(f, member.lastName); report.push('✓ 姓'); } else report.push('✗ 没找到「姓」输入框');
      f = findField('card', ['INPUT']); if (f) { setNativeValue(f, member.card); report.push('✓ 健康卡号'); } else report.push('✗ 没找到健康卡号输入框');
      f = findField('seq', ['INPUT']); if (f) { setNativeValue(f, member.seq); report.push('✓ 序列号'); } else report.push('✗ 没找到序列号输入框');
      var yDiag = {};
      var yRes = await setBirthYear(member.birthYear, yDiag, member);
      if (yRes === 'filled') report.push('✓ 出生年份 ' + member.birthYear);
      else if (yRes === 'auto') report.push('✓ 出生年份（系统已自动选好，跳过）');
      else if (yRes === 'mismatch') report.push('✗ 出生年份：系统自动选的是 ' + yDiag.mismatch + '，和档案里的 ' + member.birthYear + ' 对不上');
      else report.push('✗ 出生年份没填上（' + (yDiag.state || '未知状态') + '）');
      var sexOk = clickRadioWithText(member.sex === 'F' ? ['female', 'femme', 'feminin', 'f'] : ['male', 'homme', 'masculin', 'm']);
      report.push(sexOk ? '✓ 性别' : '✗ 性别没选上');
      f = findField('email', ['INPUT']); if (f) { setNativeValue(f, sh.email); report.push('✓ 邮箱'); } else report.push('✗ 没找到邮箱输入框');
      f = findField('phone', ['INPUT']); if (f) { setNativeValue(f, formatPhone(sh.phone)); report.push('✓ 电话（已排成 514 555 0123 格式）'); } else report.push('✗ 没找到电话输入框');
      if (sh.lang === 'en') clickRadioWithText(['english', 'anglais']);
      if (sh.lang === 'fr') clickRadioWithText(['francais', 'french']);

      var coreOk = report.filter(function (l) { return l.indexOf('✗') === 0; }).length === 0;
      if (!coreOk) { report.push('⚠ 有字段没填上，已停下，没有点 Continue。你手动补上后自己点 Continue。'); return false; }

      var consent = tickConsent();
      if (consent === false) { report.push('⚠ 同意框没勾上，已停下，没有点 Continue。'); return false; }
      report.push(consent === true ? '✓ 已勾同意框' : '· 本页没有同意框');
      await sleep(300);
      var went = await clickContinue();
      if (went) {
        report.push('✓ 已点 Continue，正在进入下一步。');
        if (sh.postal) { armPostalWatch(); report.push('· 邮编会在搜索页出现时自动填入（3 分钟内有效）。选时间和最后确认预约由你操作。'); }
        return true;
      } else {
        report.push('⚠ Continue 按钮没点动（可能还没启用）。你手动点一下即可。');
        return false;
      }
    } finally {
      running = false;
    }
  }

  /* ---------------- UI ---------------- */
  var CSS = [
    '#hb-fab{position:fixed;right:14px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:2147483646;background:#7b2d8b;color:#fff;border:none;border-radius:24px;padding:12px 16px;font-size:15px;box-shadow:0 4px 14px rgba(0,0,0,.35);cursor:pointer}',
    '#hb-panel{position:fixed;inset:0;z-index:2147483647;background:#f7f5fa;display:none;flex-direction:column;font-family:-apple-system,system-ui,sans-serif;color:#222}',
    '#hb-panel.open{display:flex}',
    '#hb-panel .hd{display:flex;align-items:center;justify-content:space-between;background:#7b2d8b;color:#fff;padding:calc(10px + env(safe-area-inset-top)) 14px 10px}',
    '#hb-panel .hd b{font-size:17px}',
    '#hb-panel .hd button{background:transparent;border:none;color:#fff;font-size:22px;cursor:pointer;padding:2px 8px}',
    '#hb-panel .tabs{display:flex;background:#fff;border-bottom:1px solid #ddd}',
    '#hb-panel .tabs button{flex:1;background:none;border:none;padding:11px 0;font-size:15px;color:#666;border-bottom:3px solid transparent;cursor:pointer}',
    '#hb-panel .tabs button.on{color:#7b2d8b;border-bottom-color:#7b2d8b;font-weight:600}',
    '#hb-panel .tabpage{display:none}',
    '#hb-panel .tabpage.on{display:block}',
    '#hb-panel .bd{flex:1;overflow-y:auto;padding:12px 14px calc(16px + env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}',
    '#hb-panel h3{margin:16px 0 8px;font-size:15px;color:#7b2d8b}',
    '#hb-panel .card{background:#fff;border:1px solid #ddd;border-radius:10px;padding:10px 12px;margin-bottom:8px}',
    '#hb-panel .card .nm{font-size:16px;font-weight:600}',
    '#hb-panel .card .sub{font-size:12.5px;color:#666;margin-top:2px}',
    '#hb-panel .row{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}',
    '#hb-panel button.act{background:#7b2d8b;color:#fff;border:none;border-radius:8px;padding:9px 14px;font-size:14.5px;cursor:pointer}',
    '#hb-panel button.ghost{background:#fff;color:#7b2d8b;border:1px solid #7b2d8b;border-radius:8px;padding:8px 12px;font-size:14px;cursor:pointer}',
    '#hb-panel button.danger{background:#fff;color:#b00020;border:1px solid #b00020;border-radius:8px;padding:8px 12px;font-size:14px;cursor:pointer}',
    '#hb-panel label{display:block;font-size:13px;color:#555;margin:10px 0 4px}',
    '#hb-panel input[type=text],#hb-panel input[type=number],#hb-panel input[type=email],#hb-panel input[type=tel],#hb-panel select,#hb-panel textarea{width:100%;box-sizing:border-box;border:1px solid #bbb;border-radius:8px;padding:9px 10px;font-size:15px;background:#fff}',
    '#hb-panel textarea{height:74px}',
    '#hb-panel .rep{background:#1d1025;color:#e8e2f2;border-radius:10px;padding:10px 12px;font-size:13.5px;white-space:pre-wrap;min-height:44px;margin-top:6px}',
    '#hb-panel .hint{font-size:12.5px;color:#777;line-height:1.5}',
    '#hb-panel .seg{display:flex;border:1px solid #7b2d8b;border-radius:8px;overflow:hidden;margin-top:10px}',
    '#hb-panel .seg button{flex:1;background:#fff;color:#7b2d8b;border:none;padding:9px 0;font-size:14.5px;cursor:pointer}',
    '#hb-panel .seg button.on{background:#7b2d8b;color:#fff;font-weight:600}',
    '#hb-panel .er-card{display:flex;gap:10px;align-items:flex-start}',
    '#hb-panel .er-main{flex:1;min-width:0}',
    '#hb-panel .occ{min-width:58px;box-sizing:border-box;text-align:center;font-weight:700;border-radius:8px;padding:7px 4px;background:#eee;color:#333}',
    '#hb-panel .occ.g{background:#dff3df;color:#176117}',
    '#hb-panel .occ.y{background:#fff2bf;color:#725c00}',
    '#hb-panel .occ.o{background:#ffe0bd;color:#8a4b00}',
    '#hb-panel .occ.r{background:#ffd6d6;color:#8b0000}',
    '#hb-panel .dist{margin-left:auto;font-size:13px;color:#555;white-space:nowrap;padding-top:3px}',
    '#hb-panel .tag{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:8px;background:#e8f2ff;color:#245a9c;font-size:11px;vertical-align:2px}',
    '#hb-panel .err{color:#b00020;font-size:13.5px;line-height:1.5;margin-top:8px}',
    '#hb-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(150px + env(safe-area-inset-bottom));z-index:2147483647;background:rgba(20,10,28,.92);color:#fff;padding:10px 16px;border-radius:20px;font-size:14px;display:none;max-width:88vw;text-align:center}'
  ].join('\n');
  var styleEl = null, panel = null, toastEl = null;
  function showToast(msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.id = 'hb-toast'; document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.style.display = 'block';
    setTimeout(function () { toastEl.style.display = 'none'; }, 3200);
  }
  function formatPhone(p) {
    var digits = (p || '').replace(/\D/g, '');
    if (digits.length === 11 && digits.charAt(0) === '1') digits = digits.slice(1);
    if (digits.length === 10) return digits.slice(0, 3) + ' ' + digits.slice(3, 6) + ' ' + digits.slice(6);
    return digits;
  }
  function maskCard(c) { return c ? c.slice(0, 4) + ' **** ' + c.slice(-4) : ''; }
  function esc(s) { return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }

  var editingIdx = -1;
  var ioArmedAt = 0;
  var editingIdx = -1;
  var ioArmedAt = 0;
  var currentTab = 'book';
  var erMode = 'adult';
  var erOrigin = null;
  var erPostalDraft = null;
  var erResults = [];
  var erCount = 0;
  var erMeta = '';
  var erError = '';
  var erLoading = false;
  var erLoadedOnce = false;
  var erTimer = null;
  function switchTab(name) {
    currentTab = name;
    $all('#hb-panel .tabs button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === name);
    });
    ['book', 'add', 'shared', 'er'].forEach(function (t) {
      var pg = document.getElementById('hb-page-' + t);
      if (pg) pg.classList.toggle('on', t === name);
    });
    if (name === 'er') { startERAutoRefresh(); maybeQueryER(); }
    else stopERAutoRefresh();
  }
  function erOccClass(v) {
    if (v === null || v === undefined) return '';
    return v < 75 ? 'g' : (v <= 100 ? 'y' : (v <= 150 ? 'o' : 'r'));
  }
  function erShowNum(v) { return (v === null || v === undefined) ? '—' : String(Math.round(v)); }
  function erResultsHTML() {
    if (erLoading && !erResults.length) return '<p class="hint">正在读取官方急诊数据…</p>';
    if (!erResults.length) return '<p class="hint">输入邮编或用当前位置后，这里会按距离显示最近 20 家急诊。</p>';
    return erResults.map(function (r) {
      var lines = [];
      if (r.occupancy === null || r.occupancy === undefined) {
        lines.push('数据暂缺（官方注明该区域数据不可用）');
      } else {
        if (r.waiting !== null && r.waiting !== undefined) {
          lines.push('等待接收 ' + erShowNum(r.waiting) + ' 人 · 在场 ' + erShowNum(r.present) + ' 人' + (r.avg_wait_room ? ' · 昨日平均 ' + esc(r.avg_wait_room) : ''));
        }
        lines.push('担架 ' + erShowNum(r.occupied) + ' / ' + erShowNum(r.capacity) + (r.over24 !== null && r.over24 !== undefined ? ' · 超过 24 小时 ' + erShowNum(r.over24) + ' 人' : ''));
      }
      return '<div class="card er-card"><div class="occ ' + erOccClass(r.occupancy) + '">' +
        ((r.occupancy === null || r.occupancy === undefined) ? '—' : r.occupancy + '%') + '</div>' +
        '<div class="er-main"><div class="nm">' + esc(r.name) + (r.kind === 'pediatric' ? '<span class="tag">儿童专科</span>' : '') + '</div>' +
        lines.map(function (x) { return '<div class="sub">' + esc(x) + '</div>'; }).join('') + '</div>' +
        '<div class="dist">' + r.distance_km + ' km</div></div>';
    }).join('');
  }
  function updateERDom() {
    var meta = $('#hb-er-meta');
    if (meta) meta.textContent = erMeta || '默认使用共享信息里的邮编，也可以临时输入另一个邮编查询。';
    var err = $('#hb-er-err');
    if (err) err.textContent = erError || '';
    var box = $('#hb-er-results');
    if (box) box.innerHTML = erResultsHTML();
    $all('[data-er-mode]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-er-mode') === erMode);
    });
    var search = $('#hb-er-search');
    if (search) search.textContent = erLoading ? '读取中…' : '按邮编查询';
  }
  async function queryER(force) {
    if (erLoading) return;
    if (!erOrigin) {
      var inp = $('#hb-er-postal');
      var code = inp ? inp.value : (erPostalDraft || loadData().shared.postal || '');
      erOrigin = erOriginFromPostal(code);
      if (!erOrigin) { erError = '先输入有效邮编，或点「当前位置」。'; updateERDom(); return; }
    }
    erLoading = true; erError = ''; updateERDom();
    try {
      var data = await getERResults({ origin: erOrigin, mode: erMode, force: !!force });
      erResults = data.results; erCount = data.count; erLoadedOnce = true;
      erMeta = '按「' + data.origin.label + '」的距离排序 · 数据更新于 ' + String(data.updated || '').replace('T', ' ') +
        ' · 来源：' + data.source + ' · 共 ' + data.count + ' 家，显示最近 ' + data.results.length + ' 家';
    } catch (e) {
      erError = (e && e.message) || String(e);
    } finally {
      erLoading = false; updateERDom();
    }
  }
  function maybeQueryER() {
    if (!erOrigin) {
      var postal = erPostalDraft || loadData().shared.postal || '';
      if (postal) erOrigin = erOriginFromPostal(postal);
    }
    if (erOrigin && (!erLoadedOnce || !erCache.rows.length || Date.now() - erCache.fetchedAt >= 10 * 60 * 1000)) queryER(false);
    else updateERDom();
  }
  function searchERByPostal() {
    var inp = $('#hb-er-postal');
    var code = inp ? inp.value : '';
    erPostalDraft = code;
    var origin = erOriginFromPostal(code);
    if (!origin) { erError = '邮编格式不对，或找不到这个邮编的位置。'; updateERDom(); return; }
    erOrigin = origin; erError = ''; queryER(false);
  }
  function locateER() {
    if (!navigator.geolocation) { erError = '当前浏览器不支持定位，可以输入邮编查询。'; updateERDom(); return; }
    erError = ''; erMeta = '正在获取当前位置…'; updateERDom();
    navigator.geolocation.getCurrentPosition(function (pos) {
      erOrigin = { lat: pos.coords.latitude, lng: pos.coords.longitude, label: '当前位置' };
      queryER(false);
    }, function () {
      erError = '获取当前位置失败，可以输入邮编查询。'; updateERDom();
    }, { timeout: 10000, maximumAge: 300000 });
  }
  function setERMode(mode) {
    if (erMode === mode) { updateERDom(); return; }
    erMode = mode;
    if (erOrigin) queryER(false); else updateERDom();
  }
  function startERAutoRefresh() {
    stopERAutoRefresh();
    erTimer = setInterval(function () {
      if (panel && panel.classList.contains('open') && currentTab === 'er') queryER(true);
    }, 5 * 60 * 1000);
  }
  function stopERAutoRefresh() {
    if (erTimer) { clearInterval(erTimer); erTimer = null; }
  }
  function renderPanel() {
    var d = loadData();
    var bd = $('#hb-panel .bd');
    if (!bd) return;
    var book = '', add = '', shared = '', er = '';
    var plat = getPlatform();
    book += '<h3>预约平台</h3><div class="seg"><button data-plat="telus"' + (plat === 'telus' ? ' class="on"' : '') + '>TELUS</button>' +
      '<button data-plat="rvsq"' + (plat === 'rvsq' ? ' class="on"' : '') + '>RVSQ（政府）</button></div>' +
      '<p class="hint">' + (plat === SITE
        ? '你现在就在这个平台，点成员的「一键预约」直接填表。'
        : '你现在打开的是 ' + (SITE === 'rvsq' ? 'RVSQ' : 'TELUS') + '，点「一键预约」会自动跳到 ' + (plat === 'rvsq' ? 'RVSQ' : 'TELUS') + ' 并接着填表。') + '</p>';
    book += '<h3>选择成员，点「一键预约」自动填表并继续</h3>';
    if (!d.members.length) book += '<p class="hint">还没有成员。去「添加成员」选项卡添加——可以把一段文字（姓名/卡号/序列号/电话/邮箱/邮编）粘进导入框自动拆分。</p>';
    d.members.forEach(function (mb, i) {
      book += '<div class="card"><div class="nm">' + esc(mb.firstName) + ' ' + esc(mb.lastName) + '</div>' +
        '<div class="sub">' + esc(maskCard(mb.card)) + ' · 序列 ' + esc(mb.seq) + ' · ' + esc(mb.birthYear) + ' 年 · ' + (mb.sex === 'F' ? '女' : '男') + '</div>' +
        '<div class="row"><button class="act" data-run="' + i + '">▶ 一键预约</button>' +
        '<button class="ghost" data-edit="' + i + '">编辑</button>' +
        '<button class="danger" data-del="' + i + '">删除</button></div></div>';
    });
    book += '<div class="row"><button class="ghost" id="hb-fill-postal">在当前页填邮编</button></div>';
    book += '<h3>填表报告</h3><div class="rep" id="hb-rep">' + (lastReport ? esc(lastReport.join('\n')) : '点成员的「一键预约」后，这里会逐项报告。脚本只负责身份页和邮编；选时间和最后确认预约由你操作。数据只存在这台手机上。') + '</div>';
    add += '<h3>' + (editingIdx >= 0 ? '编辑成员' : '添加成员') + '</h3>';
    add += '<label>粘贴导入（可选，粘完点解析，自动填下面的框）</label><textarea id="hb-paste" placeholder="例如：&#10;Marie Tremblay&#10;TREM 9001 0115&#10;01&#10;1990&#10;女"></textarea>' +
      '<div class="row"><button class="ghost" id="hb-parse">解析导入</button></div>';
    var cur = editingIdx >= 0 ? d.members[editingIdx] : {};
    add += '<label>名 First name</label><input type="text" id="hb-fn" value="' + esc(cur.firstName) + '">' +
      '<label>姓 Last name</label><input type="text" id="hb-ln" value="' + esc(cur.lastName) + '">' +
      '<label>健康卡号（4字母+8数字，可带空格）</label><input type="text" id="hb-card" value="' + esc(cur.card) + '">' +
      '<label>序列号（2位）</label><input type="text" id="hb-seq" value="' + esc(cur.seq) + '">' +
      '<label>出生年份</label><input type="number" id="hb-yob" value="' + esc(cur.birthYear) + '" placeholder="2012">' +
      '<label>性别</label><select id="hb-sex"><option value="">—</option><option value="F"' + (cur.sex === 'F' ? ' selected' : '') + '>女 F</option><option value="M"' + (cur.sex === 'M' ? ' selected' : '') + '>男 M</option></select>' +
      '<div class="row"><button class="act" id="hb-save-member">' + (editingIdx >= 0 ? '保存修改' : '添加这个成员') + '</button>' +
      (editingIdx >= 0 ? '<button class="ghost" id="hb-cancel-edit">取消编辑</button>' : '') + '</div>';
    add += '<h3>导入 / 导出（备份或换设备）</h3>' +
      '<p class="hint">导出内容包含健康卡号，只留给自己用，不要发给别人。</p>' +
      '<textarea id="hb-io" placeholder="点「导出」生成内容；或把之前导出的内容粘到这里，再点导入"></textarea>' +
      '<div class="row"><button class="ghost" id="hb-export">导出</button>' +
      '<button class="ghost" id="hb-copy">复制</button>' +
      '<button class="ghost" id="hb-download">下载文件</button>' +
      '<button class="danger" id="hb-import">导入（覆盖）</button></div>';
    shared += '<h3>共享信息（全家共用）</h3>' +
      '<label>电话</label><input type="tel" id="hb-phone" value="' + esc(d.shared.phone) + '">' +
      '<label>邮箱</label><input type="email" id="hb-email" value="' + esc(d.shared.email) + '">' +
      '<label>邮编（搜索预约时用）</label><input type="text" id="hb-postal" value="' + esc(d.shared.postal) + '">' +
      '<label>通知语言</label><select id="hb-lang"><option value="">不改动（网站默认）</option><option value="en"' + (d.shared.lang === 'en' ? ' selected' : '') + '>English</option><option value="fr"' + (d.shared.lang === 'fr' ? ' selected' : '') + '>Français</option></select>' +
      '<div class="row"><button class="act" id="hb-save-shared">保存共享信息</button></div>';
    var erPostalValue = erPostalDraft !== null ? erPostalDraft : (d.shared.postal || '');
    er += '<h3>魁省急诊情况</h3>' +
      '<label>邮编</label><input type="text" id="hb-er-postal" value="' + esc(erPostalValue) + '" placeholder="输入邮编">' +
      '<div class="row"><button class="act" id="hb-er-search">按邮编查询</button>' +
      '<button class="ghost" id="hb-er-locate">📍 当前位置</button>' +
      '<button class="ghost" id="hb-er-refresh">刷新</button></div>' +
      '<div class="seg"><button data-er-mode="adult"' + (erMode === 'adult' ? ' class="on"' : '') + '>成人</button>' +
      '<button data-er-mode="child"' + (erMode === 'child' ? ' class="on"' : '') + '>儿童</button></div>' +
      '<p class="hint" id="hb-er-meta">' + esc(erMeta || '默认使用共享信息里的邮编，也可以临时输入另一个邮编查询。') + '</p>' +
      '<div class="err" id="hb-er-err">' + esc(erError) + '</div><div id="hb-er-results">' + erResultsHTML() + '</div>' +
      '<p class="hint">数据来源：MSSS / Données Québec（CC-BY 4.0），官方每小时更新；占用率 = 已占用担架 ÷ 功能担架。危急情况请直接拨打 911。</p>';
    bd.innerHTML =
      '<div class="tabpage' + (currentTab === 'book' ? ' on' : '') + '" id="hb-page-book">' + book + '</div>' +
      '<div class="tabpage' + (currentTab === 'add' ? ' on' : '') + '" id="hb-page-add">' + add + '</div>' +
      '<div class="tabpage' + (currentTab === 'shared' ? ' on' : '') + '" id="hb-page-shared">' + shared + '</div>' +
      '<div class="tabpage' + (currentTab === 'er' ? ' on' : '') + '" id="hb-page-er">' + er + '</div>';
    $all('#hb-panel .tabs button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === currentTab);
    });
    bindPanel();
    bindERPanel();
    updateERDom();
  }
  var lastReport = null;
  function setReport(lines) {
    lastReport = lines.slice();
    kvSet(REPORT_KEY, JSON.stringify({ t: Date.now(), lines: lastReport }));
    var rep = $('#hb-rep');
    if (rep) rep.textContent = lines.join('\n');
  }
  function bindPanel() {
    var d = loadData();
    $all('[data-plat]').forEach(function (b) {
      b.addEventListener('click', function () { setPlatform(b.getAttribute('data-plat')); renderPanel(); });
    });
    $all('[data-run]').forEach(function (b) {
      b.addEventListener('click', async function () {
        var mb = loadData().members[+b.getAttribute('data-run')];
        if (!mb) return;
        var target = getPlatform();
        if (target !== SITE) { jumpToPlatform(mb, target); return; }
        var report = ['开始为 ' + mb.firstName + ' ' + mb.lastName + ' 填表…'];
        setReport(report);
        var went = await runAuto(mb, report);
        setReport(report);
        if (went && panel) setTimeout(function () { panel.classList.remove('open'); }, 900);
      });
    });
    $all('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () { editingIdx = +b.getAttribute('data-edit'); currentTab = 'add'; renderPanel(); });
    });
    $all('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var dd = loadData();
        dd.members.splice(+b.getAttribute('data-del'), 1);
        saveData(dd); editingIdx = -1; renderPanel();
      });
    });
    var parseBtn = $('#hb-parse');
    if (parseBtn) parseBtn.addEventListener('click', function () {
      var out = parsePaste($('#hb-paste').value);
      if (out.firstName) $('#hb-fn').value = out.firstName;
      if (out.lastName) $('#hb-ln').value = out.lastName;
      if (out.card) $('#hb-card').value = out.card;
      if (out.seq) $('#hb-seq').value = out.seq;
      if (out.birthYear) $('#hb-yob').value = out.birthYear;
      if (out.sex) $('#hb-sex').value = out.sex;
      var dd = loadData(), dirty = false;
      if (out.phone) { dd.shared.phone = out.phone; dirty = true; }
      if (out.email) { dd.shared.email = out.email; dirty = true; }
      if (out.postal) { dd.shared.postal = out.postal; dirty = true; }
      if (dirty) { saveData(dd); $('#hb-phone').value = dd.shared.phone; $('#hb-email').value = dd.shared.email; $('#hb-postal').value = dd.shared.postal; }
      showToast('已解析，检查一下下面的框对不对');
    });
    var saveMb = $('#hb-save-member');
    if (saveMb) saveMb.addEventListener('click', function () {
      var mb = {
        firstName: $('#hb-fn').value.trim(),
        lastName: $('#hb-ln').value.trim(),
        card: $('#hb-card').value.replace(/[\s-]/g, '').toUpperCase(),
        seq: ('0' + $('#hb-seq').value.replace(/\D/g, '')).slice(-2),
        birthYear: $('#hb-yob').value.replace(/\D/g, '').slice(0, 4),
        sex: $('#hb-sex').value
      };
      var dd = loadData();
      if (editingIdx >= 0) dd.members[editingIdx] = mb; else dd.members.push(mb);
      saveData(dd); editingIdx = -1; currentTab = 'book'; renderPanel();
      showToast('成员已保存');
    });
    var cancelEdit = $('#hb-cancel-edit');
    if (cancelEdit) cancelEdit.addEventListener('click', function () { editingIdx = -1; renderPanel(); });
    var saveSh = $('#hb-save-shared');
    if (saveSh) saveSh.addEventListener('click', function () {
      var dd = loadData();
      dd.shared.phone = $('#hb-phone').value.trim();
      dd.shared.email = $('#hb-email').value.trim();
      dd.shared.postal = $('#hb-postal').value.trim().toUpperCase();
      dd.shared.lang = $('#hb-lang').value;
      saveData(dd); showToast('共享信息已保存');
    });
    var fillPostal = $('#hb-fill-postal');
    if (fillPostal) fillPostal.addEventListener('click', function () {
      var dd = loadData();
      var inp = findPostalInput();
      if (inp && dd.shared.postal) { setNativeValue(inp, dd.shared.postal.toUpperCase()); showToast('邮编已填入'); }
      else showToast(inp ? '先填共享邮编' : '当前页没找到邮编框');
    });
    var expBtn = $('#hb-export');
    if (expBtn) expBtn.addEventListener('click', function () {
      $('#hb-io').value = JSON.stringify(loadData(), null, 2);
      showToast('已生成导出内容，点复制或下载文件保存');
    });
    var copyBtn = $('#hb-copy');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var ta = $('#hb-io');
      if (!ta.value) { showToast('先点导出，或先粘入内容'); return; }
      function done() { showToast('已复制'); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); try { document.execCommand('copy'); } catch (e) {} done(); });
      } else { ta.select(); try { document.execCommand('copy'); } catch (e) {} done(); }
    });
    var dlBtn = $('#hb-download');
    if (dlBtn) dlBtn.addEventListener('click', function () {
      var ta = $('#hb-io');
      if (!ta.value) ta.value = JSON.stringify(loadData(), null, 2);
      try {
        var blob = new Blob([ta.value], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = 'qc-health-booking-data.json';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      } catch (e) { showToast('下载不行，用复制吧'); }
    });
    var impBtn = $('#hb-import');
    if (impBtn) impBtn.addEventListener('click', function () {
      if (!ioArmedAt || Date.now() - ioArmedAt > 4000) {
        ioArmedAt = Date.now();
        impBtn.textContent = '再点一次确认覆盖';
        showToast('导入会覆盖现有全部档案，确认就再点一次');
        return;
      }
      ioArmedAt = 0;
      if (importJSON($('#hb-io').value)) {
        editingIdx = -1;
        currentTab = 'book';
        renderPanel();
        showToast('导入成功');
      } else {
        impBtn.textContent = '导入（覆盖）';
        showToast('导入失败：内容格式不对，原数据没动');
      }
    });
  }
  function bindERPanel() {
    var search = $('#hb-er-search');
    if (search) search.addEventListener('click', searchERByPostal);
    var locate = $('#hb-er-locate');
    if (locate) locate.addEventListener('click', locateER);
    var refresh = $('#hb-er-refresh');
    if (refresh) refresh.addEventListener('click', function () {
      if (!erOrigin) { searchERByPostal(); return; }
      queryER(true);
    });
    var postal = $('#hb-er-postal');
    if (postal) {
      postal.addEventListener('input', function () { erPostalDraft = postal.value; });
      postal.addEventListener('keydown', function (e) { if (e.key === 'Enter') searchERByPostal(); });
    }
    $all('[data-er-mode]').forEach(function (b) {
      b.addEventListener('click', function () { setERMode(b.getAttribute('data-er-mode')); });
    });
  }
  function buildUI() {
    if (!styleEl) { styleEl = document.createElement('style'); styleEl.textContent = CSS; document.head.appendChild(styleEl); }
    if (!document.getElementById('hb-fab')) {
      var fab = document.createElement('button');
      fab.id = 'hb-fab'; fab.textContent = '🏥 预约填表';
      fab.addEventListener('click', function () { panel.classList.add('open'); renderPanel(); });
      document.body.appendChild(fab);
    }
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'hb-panel';
      panel.innerHTML = '<div class="hd"><b>🏥 家庭预约填表</b><button id="hb-close" aria-label="close">✕</button></div>' +
        '<div class="tabs"><button data-tab="book" class="on">预约</button><button data-tab="add">添加成员</button><button data-tab="shared">共享信息</button><button data-tab="er">急诊</button></div>' +
        '<div class="bd"></div>';
      document.body.appendChild(panel);
      $('#hb-close').addEventListener('click', function () { stopERAutoRefresh(); panel.classList.remove('open'); });
      $all('#hb-panel .tabs button').forEach(function (b) {
        b.addEventListener('click', function () { switchTab(b.getAttribute('data-tab')); });
      });
    }
  }
  function init() {
    if (!document.body) { setTimeout(init, 300); return; }
    var payload = absorbPayload();
    buildUI();
    var savedRep = loadPersistedReport();
    if (savedRep) {
      lastReport = savedRep.lines;
      if (Date.now() - savedRep.t < 3 * 60 * 1000 && savedRep.lines.join('\n').indexOf('已点 Continue') >= 0) {
        showToast('身份信息已提交 ✓ 填表报告在面板里');
      }
    }
    var pendingObj = (payload && payload.member) ? { member: payload.member } : takePendingRun();
    if (pendingObj) {
      (async function () {
        await sleep(400);
        if (panel) panel.classList.add('open');
        renderPanel();
        var report = ['继续刚才的预约：为 ' + pendingObj.member.firstName + ' ' + pendingObj.member.lastName + ' 在 ' + (SITE === 'rvsq' ? 'RVSQ' : 'TELUS') + ' 填表…'];
        setReport(report);
        var went = await runAuto(pendingObj.member, report);
        setReport(report);
        if (went && panel) setTimeout(function () { panel.classList.remove('open'); }, 900);
      })();
    }
  }
  if (typeof GM_registerMenuCommand === 'function') {
    try { GM_registerMenuCommand('🏥 家庭预约填表', function () { buildUI(); panel.classList.add('open'); renderPanel(); }); } catch (e) {}
  }
  init();

  /* exposed for tests */
  window.__hb = { parsePaste: parsePaste, loadData: loadData, saveData: saveData, runAuto: runAuto, formatPhone: formatPhone, importJSON: importJSON, parseERCSV: parseERCSV, buildERResults: buildERResults, erOriginFromPostal: erOriginFromPostal, getERResults: getERResults, ER_HOSPITALS: ER_HOSPITALS, ER_FSA: ER_FSA, dobFromCard: dobFromCard, setMonthSelect: setMonthSelect, SITE: SITE, getPlatform: getPlatform, setPlatform: setPlatform, kvGet: kvGet, encodePayload: encodePayload, decodePayload: decodePayload, jumpToPlatform: jumpToPlatform };
})();
