// Vercel 专用入口：只放部署相关的设置，不改上游文件，避免每日同步冲突。
import net from 'node:net';
import worker from './worker.js';

export const config = { maxDuration: 60 };

// 2026-12-24 实测：各机房都有约两到五成的函数实例完全连不上国内平台，搜索会超时约 20 秒后返回空。
// 连不上的实例把请求转给另一个实例处理（本实例正忙，平台会分到别的实例）。
const PROBE_HOSTS = ['api.so.360kan.com', 'm.douban.com'];
const PROBE_TIMEOUT_MS = 1000;
const HOP_HEADER = 'x-danmu-hop';
const MAX_HOPS = 5;

function canConnect(host) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host, port: 443 });
    const fail = () => { socket.destroy(); reject(new Error(host)); };
    socket.setTimeout(PROBE_TIMEOUT_MS, fail);
    socket.once('error', fail);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
  });
}

async function forward(request, hop) {
  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('content-length');
  headers.set(HOP_HEADER, String(hop));
  const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer();
  const response = await fetch(request.url, { method: request.method, headers, body });
  const responseHeaders = new Headers(response.headers);
  // fetch 已解压响应体，原来的编码和长度不再适用
  responseHeaders.delete('content-encoding');
  responseHeaders.delete('content-length');
  responseHeaders.delete('transfer-encoding');
  return new Response(response.body, { status: response.status, headers: responseHeaders });
}

export default {
  async fetch(request, env, ctx) {
    const hop = Number(request.headers.get(HOP_HEADER)) || 0;
    if (hop < MAX_HOPS && new URL(request.url).pathname.includes('/api/v2/')) {
      const reachable = await Promise.any(PROBE_HOSTS.map(canConnect)).catch(() => false);
      if (!reachable) {
        console.log(`[vercel-entry] 本实例连不上国内平台，转给其他实例（第 ${hop + 1} 次）`);
        return forward(request, hop + 1);
      }
    }
    return worker.fetch(request, env, ctx);
  },
};
