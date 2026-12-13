// sport-proxy — CMA / FQE / TQ 查询代理
// 网页版国际象棋查询（mtl-tools/chess.html）与网球选手查询（mtl-tools/tennis.html）
// 都通过这里转发请求：
//   GET/POST https://sport-proxy.daninmontreal.workers.dev/?u=<encodeURIComponent(目标URL)>
// 只允许白名单公开站点（棋/网球查询 + 袋鼠杯/AQJM/DOCM 数学 PDF + CAP 物理 PDF + Sésamath/Éduscol 教材 PDF），其余一律 403。

const ALLOWED_HOSTS = new Set(['chess-math.org', 'www.fqechecs.qc.ca', 'tq.tournamentsoftware.com',
  'api.mathkangaroo.ca', 'docs.mathkangaroo.ca', 'dashboard.lamagiedesmaths.ulaval.ca', 'cms.math.ca', 'phas-outreach.sites.olt.ubc.ca', 'manuel.sesamath.net', 'eduscol.education.gouv.fr']);
const ALLOWED_ORIGIN = 'https://daninmontreal.github.io';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function corsHeaders(req) {
  const origin = req.headers.get('Origin') || '';
  const h = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Requested-With',
    Vary: 'Origin',
  };
  if (origin === ALLOWED_ORIGIN || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    h['Access-Control-Allow-Origin'] = origin;
  }
  return h;
}

export default {
  async fetch(req) {
    const cors = corsHeaders(req);
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    if (req.method !== 'GET' && req.method !== 'POST') {
      return new Response('Method not allowed', { status: 405, headers: cors });
    }
    const target = new URL(req.url).searchParams.get('u');
    if (!target) {
      return new Response('Missing ?u= parameter', { status: 400, headers: cors });
    }
    let url;
    try {
      url = new URL(target);
    } catch (e) {
      return new Response('Bad target URL', { status: 400, headers: cors });
    }
    if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname)) {
      return new Response('Host not allowed', { status: 403, headers: cors });
    }

    const init = {
      method: req.method,
      headers: { 'User-Agent': UA, Accept: 'text/html,application/json,*/*' },
      redirect: 'follow',
    };
    // TQ 的搜索/逐年接口靠这个头返回片段而非整页，透传过去
    if (req.headers.get('X-Requested-With')) {
      init.headers['X-Requested-With'] = req.headers.get('X-Requested-With');
    }
    if (req.method === 'POST') {
      init.body = await req.text();
      init.headers['Content-Type'] =
        req.headers.get('Content-Type') || 'application/x-www-form-urlencoded';
    }

    // TQ 上游间歇性 520（同一地址重试即成功），自动重试最多 4 次
    let upstream = null, lastErr = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        upstream = await fetch(url.toString(), init);
        if (![520, 502, 503, 504].includes(upstream.status)) break;
      } catch (e) { lastErr = e; upstream = null; }
      if (attempt < 3) await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
    if (!upstream) {
      return new Response('Upstream fetch failed: ' + (lastErr && lastErr.message), { status: 502, headers: cors });
    }
    const body = await upstream.arrayBuffer(); // PDF 等二进制不能用 text()，会损坏
    const headers = {
      ...cors,
      'Content-Type': upstream.headers.get('Content-Type') || 'text/html; charset=utf-8',
    };
    if (req.method === 'GET' && upstream.ok) {
      headers['Cache-Control'] = 'public, max-age=3600';
    }
    return new Response(body, { status: upstream.status, headers });
  },
};
