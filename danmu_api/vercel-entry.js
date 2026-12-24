// Vercel 专用入口：只放部署相关的设置，不改上游文件，避免每日同步冲突。
import worker from './worker.js';

export const config = { maxDuration: 60 };

export default worker;
