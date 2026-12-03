/**
 * cloud/admin-token.mjs —— 测试脚本取管理令牌（与后端同一套规则）
 *
 * 优先 process.env.ADMIN_TOKEN；否则读 DATA_DIR/admin.token（后端首次启动自动生成）。
 * 用途：selftest / audit / e2e-mock 在本机直接跑，不必手动 export。
 */
import fs from 'node:fs';
import path from 'node:path';

export function adminToken() {
  const env = String(process.env.ADMIN_TOKEN || '').trim();
  if (env) return env;
  const dir = process.env.DATA_DIR || path.join(process.cwd(), 'data');
  try {
    const s = fs.readFileSync(path.join(dir, 'admin.token'), 'utf8').trim();
    if (s) return s;
  } catch { /* 后端还没启动过 */ }
  return '';
}
