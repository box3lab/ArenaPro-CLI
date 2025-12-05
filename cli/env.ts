import EnvPaths from 'env-paths';
import fs from 'node:fs';
import path from 'node:path';
import type { UgcRow } from './config.js';

// 全局配置结构，可以按需扩展
export interface GlobalConfig {
  authToken?: string;
  userAgent?: string;
  ugcMaps?: UgcRow[];
}

export enum NameConfig {
  auth = 'auth.json',
  map = 'ugc-maps.json',
}
const paths = EnvPaths('arenapro-cli');
export const configDir = paths.config;

export function loadGlobalConfig(name: NameConfig): GlobalConfig {
  try {
    const configFile = path.join(configDir, name);
    if (!fs.existsSync(configFile)) {
      return {};
    }
    const raw = fs.readFileSync(configFile, 'utf8');
    const parsed = JSON.parse(raw) as GlobalConfig;
    return parsed ?? {};
  } catch {
    return {};
  }
}

export function saveGlobalConfig(
  name: NameConfig,
  partial: GlobalConfig
): void {
  try {
    const configFile = path.join(configDir, name);
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }

    const current = loadGlobalConfig(name);
    const next: GlobalConfig = {
      ...current,
      ...partial,
    };

    fs.writeFileSync(configFile, JSON.stringify(next, null, 2), 'utf8');
  } catch (err) {
    // 全局配置写入失败不应阻断主流程，这里静默失败或简单输出即可
    console.error('写入配置失败：', err);
  }
}
