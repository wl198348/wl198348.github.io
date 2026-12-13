/**
 * 视频解析站 · Cloudflare Worker 跨域代理
 * ------------------------------------------------------------
 * 作用：把资源站的搜索接口转发出去，并补上 CORS 头，
 *       让浏览器前端（GitHub Pages）能正常读取数据。
 *
 * 部署方法（网页版，约 3 分钟，免费）：
 *   1. 打开 https://dash.cloudflare.com/ 注册/登录（免费）
 *   2. 左侧菜单 Workers & Pages → Create → Create Worker
 *   3. 名字随便填（例如 vip-proxy），点 Deploy
 *   4. 点 Edit code，把本文件全部内容粘贴覆盖，点右上角 Deploy
 *   5. 复制生成的地址（形如 https://vip-proxy.你的用户名.workers.dev）
 *   6. 访问一次： https://wl198348.github.io/?setproxy=刚才的地址
 *      再刷新页面即可生效。
 *
 * 提示：Worker 只代理下面白名单里的资源站域名，其它域名一律拒绝，
 *       避免被他人拿来当免费代理滥用。
 */

const ALLOW_HOSTS = [
  'api.apibdzy.com',        // 冰豆资源
  'api.ffzyapi.com',        // 非凡资源
  'www.hongniuzy2.com',     // 红牛资源
  'api.zuidapi.com',        // 最大资源
  'collect.wolongzyw.com',  // 卧龙资源
  'api.1080zyku.com',       // 1080资源
  'cj.ffzyapi.com',
  'json.ffzyapi.com',
];

function cors() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Max-Age': '86400',
  };
}

export default {
  async fetch(request) {
    const u = new URL(request.url);

    // CORS 预检
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors() });
    }

    const target = u.searchParams.get('url');
    if (!target) {
      return new Response(JSON.stringify({ error: 'missing ?url=' }), {
        status: 400,
        headers: { ...cors(), 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    let t;
    try {
      t = new URL(target);
    } catch (e) {
      return new Response(JSON.stringify({ error: 'bad url' }), {
        status: 400,
        headers: { ...cors(), 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    // 域名白名单
    if (!ALLOW_HOSTS.includes(t.hostname)) {
      return new Response(JSON.stringify({ error: 'host not allowed: ' + t.hostname }), {
        status: 403,
        headers: { ...cors(), 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    // 转发
    let resp;
    try {
      resp = await fetch(t.toString(), {
        method: 'GET',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36',
          'Referer': 'https://' + t.hostname + '/',
          'Accept': 'application/json, text/plain, */*',
        },
        redirect: 'follow',
      });
    } catch (e) {
      return new Response(JSON.stringify({ error: 'upstream failed: ' + String(e) }), {
        status: 502,
        headers: { ...cors(), 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    const body = await resp.arrayBuffer();
    const ct = resp.headers.get('content-type') || 'application/json; charset=utf-8';

    return new Response(body, {
      status: resp.status,
      headers: {
        ...cors(),
        'Content-Type': ct,
        // 搜索缓存 5 分钟，减轻资源站压力
        'Cache-Control': 'public, max-age=300',
      },
    });
  },
};
