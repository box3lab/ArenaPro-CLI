import fs from 'node:fs';
import { exec } from 'node:child_process';
import chalk from 'chalk';
export const DAO3_API_BASE = 'https://code-api-pc.dao3.fun/';
export const DAO3_BASE = 'https://dao3.fun/';
export const STATIC_URL = 'https://static.dao3.fun/block/';

export interface IDao3Response<T = unknown> {
  code: number;
  msg?: string;
  data: T;
}

export interface UgcRow {
  id: number | string;
  mapId: number | string;
  contentId: number | string;
  title: string;
  name: string;
  playHash: string;
  editHash: string;
  describe: string;
  image: string;
  combType: number;
  subMaps: Array<{
    id: number | string;
    playHash: string;
    editHash: string;
    name: string;
    combType: number;
    releaseVersion: number | null;
    createdAt: string | number | Date;
    authorId: number | string;
  }>;
  authorId: number | string;
  collaborationPermissions: string[];
  appId: string;
  isGallery: boolean;
  isRoomDesign: boolean;
  auditStatus: number | null;
  reason: string | null;
  auditTime: string | number | Date | null;
  version: number | null;
  publishedVersionId: number | null;
  publishedVersion: number | null;
  shared: boolean;
  teamable: boolean;
  playCount: number;
  onlinePlayer: number;
  createTime: string | number | Date;
  createdAt: string | number | Date;
  updatedAt: string | number | Date;
}

export function terminalLink(text: string, url: string): string {
  const OSC = '\u001B]';
  const BEL = '\u0007';
  const SEP = ';';

  return `${OSC}8${SEP}${SEP}${url}${BEL}${text}${OSC}8${SEP}${SEP}${BEL}`;
}

export function upsertEnv(
  envPath: string,
  content: string,
  key: string,
  value: string
) {
  // 仅在当前内存中的 content 为空时读取磁盘，确保多次调用可以累积修改
  if (!content && fs.existsSync(envPath)) {
    content = fs.readFileSync(envPath, 'utf8');
  }
  const line = `${key}=${value}`;
  const reg = new RegExp(`^${key}=.*`, 'm');
  if (reg.test(content)) {
    content = content.replace(reg, line);
  } else {
    if (content && !content.endsWith('\n')) {
      content += '\n';
    }
    content += `${line}\n`;
  }
  return content;
}

// 跨平台打开浏览器
export function openBrowser(targetUrl: string) {
  const { platform } = process;

  let command;

  if (platform === 'darwin') {
    command = `open "${targetUrl}"`;
  } else if (platform === 'win32') {
    command = `start "" "${targetUrl}"`;
  } else {
    command = `xdg-open "${targetUrl}"`;
  }

  exec(command, (error) => {
    if (error) {
      console.error(
        `${chalk.red('✖ 自动打开浏览器失败，请手动访问该链接：')} ${chalk.cyan(
          targetUrl
        )}`
      );
      console.error(chalk.gray(String(error)));
    }
  });
}
