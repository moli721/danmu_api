// Vercel 专用入口：只放部署相关的设置，不改上游文件，避免每日同步冲突。
import worker from './worker.js';
import BaseSource from './sources/base.js';

export const config = { maxDuration: 60 };

// dan-any v3 解析近 3 万条弹幕要 8 秒以上，会超时；先用上游自带的 formatComments。
// 上游 https://github.com/huangxd-/danmu_api/pull/605 合并后删掉这一段。
BaseSource.prototype.normalizeComments = async function (raw) {
  return this.formatComments(raw);
};

export default worker;
