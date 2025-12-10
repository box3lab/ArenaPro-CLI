#!/usr/bin/env node

import process from 'node:process';
import { createRequire } from 'node:module';
import chalk from 'chalk';
import axios from 'axios';
import cac from 'cac';
import { registerNpmCommands } from './npm.js';
import { registerArenaCommands } from './arena.js';

const require = createRequire(import.meta.url);

const pkg = require('../../package.json') as {
  name?: string;
  version?: string;
};
const CURRENT_VERSION = pkg.version ?? '';
const PKG_NAME = pkg.name ?? '@box3lab/arenapro-cli';

function isNewerVersion(latest: string, current: string): boolean {
  const latestParts = latest.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const currentParts = current
    .split('.')
    .map((n) => Number.parseInt(n, 10) || 0);

  const len = Math.max(latestParts.length, currentParts.length);
  for (let i = 0; i < len; i++) {
    const l = latestParts[i] ?? 0;
    const c = currentParts[i] ?? 0;
    if (l > c) {
      return true;
    }
    if (l < c) {
      return false;
    }
  }
  return false;
}

async function checkCliUpdateIfNeeded() {
  if (!CURRENT_VERSION) {
    return;
  }

  try {
    const res = await axios.get(
      `https://registry.npmjs.org/${encodeURIComponent(PKG_NAME)}/latest`,
      {
        timeout: 5000,
      }
    );
    const latest: string | undefined = res.data?.version;
    if (!latest) {
      return;
    }

    if (isNewerVersion(latest, CURRENT_VERSION)) {
      const oldV = chalk.red(CURRENT_VERSION);
      const newV = chalk.green(latest);
      const borderColor = chalk.yellow;

      console.log();
      console.log(borderColor(`┌${'─'.repeat(58)}┐`));
      console.log(
        borderColor('│ ') + chalk.bold('发现 ArenaPro CLI 有可用更新！')
      );
      console.log(
        `${borderColor('│ ')}当前版本：${oldV}  →  最新版本：${newV}`
      );
      console.log(
        `${borderColor('│ ')}更新命令：${chalk.cyan(`npm i -g ${PKG_NAME}`)}`
      );
      console.log(borderColor(`└${'─'.repeat(58)}┘`));
      console.log();
    }
  } catch {
    // 静默忽略更新检查失败，避免影响主流程
  }
}

async function main() {
  // @ts-ignore
  const cli = cac('apc');

  registerNpmCommands(cli);
  registerArenaCommands(cli);

  cli.help();
  cli.version(CURRENT_VERSION);

  // 如果没有传入任何子命令或参数，默认展示帮助信息
  if (process.argv.length <= 2) {
    cli.outputHelp();
  } else {
    cli.parse();
  }
  const argv = process.argv.slice(2);

  const shouldCheckUpdate = (() => {
    if (argv.length === 0) {
      // 直接输入 apc
      return true;
    }

    const hasHelpFlag = argv.includes('-h') || argv.includes('--help');
    const hasVersionFlag = argv.includes('-v') || argv.includes('--version');
    if (hasHelpFlag || hasVersionFlag) {
      return true;
    }

    const cmd = argv[0];
    if (cmd === 'info' || cmd === 'i' || cmd === 'create' || cmd === 'c') {
      return true;
    }

    return false;
  })();

  if (shouldCheckUpdate) {
    await checkCliUpdateIfNeeded();
  }
}

void main();
