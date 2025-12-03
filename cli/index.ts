#!/usr/bin/env node

import { spawn } from 'node:child_process';
import process from 'node:process';
import path from 'node:path';
import fs from 'node:fs';
import cac from 'cac';
import { createServer } from './auth.js';
import { syncResourcesAllCli } from './getResources.js';

function runCmd(command: string, args: string[] = [], options = {}) {
  const child = spawn(command, args, {
    stdio: 'inherit',
    cwd: process.cwd(),
    ...options,
  });

  child.on('exit', (code) => {
    process.exit(code ?? 0);
  });
}

function runCmdAsync(
  command: string,
  args: string[] = [],
  options = {}
): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      cwd: process.cwd(),
      ...options,
    });

    child.on('exit', (code) => {
      resolve(code ?? 0);
    });
  });
}

function loadEnvFromFile(fileName: string) {
  const envPath = path.resolve(process.cwd(), fileName);
  if (!fs.existsSync(envPath)) {
    return {} as Record<string, string>;
  }

  const content = fs.readFileSync(envPath, 'utf8');
  const result: Record<string, string> = {};

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    const value = line.slice(eqIndex + 1).trim();
    if (!key) {
      continue;
    }
    result[key] = value;
  }

  return result;
}

function runTsc(args: string[] = []) {
  runCmd('npx', ['tsc', ...args]);
}

function runViteBuild(mode: string, extraEnv = {}) {
  runCmd('npx', ['vite', 'build', '--mode', mode], {
    env: {
      ...process.env,
      ...extraEnv,
    },
  });
}

function runViteBuildWatch(mode: string, extraEnv = {}) {
  runCmd('npx', ['vite', 'build', '--mode', mode, '--watch'], {
    env: {
      ...process.env,
      ...extraEnv,
    },
  });
}
// @ts-ignore
const cli = cac('apc');

cli
  .command('dev [target]', '开发构建（development）')
  .alias('d')
  .action((target = 'all') => {
    if (target === 'server') {
      runViteBuildWatch('development', { VITE_BUILD_TARGET: 'server' });
    } else if (target === 'client') {
      runViteBuildWatch('development', { VITE_BUILD_TARGET: 'client' });
    } else {
      runViteBuildWatch('development', { VITE_BUILD_TARGET: 'server' });
      runViteBuildWatch('development', { VITE_BUILD_TARGET: 'client' });
    }
  });

cli
  .command('build [target]', '正式构建（production）')
  .alias('b')
  .action((target = 'all') => {
    if (target === 'server') {
      runViteBuild('production', { VITE_BUILD_TARGET: 'server' });
    } else if (target === 'client') {
      runViteBuild('production', { VITE_BUILD_TARGET: 'client' });
    } else {
      runViteBuild('production', { VITE_BUILD_TARGET: 'server' });
      runViteBuild('production', { VITE_BUILD_TARGET: 'client' });
    }
  });

cli.command('debug [target]', '调试构建（debug）').action((target = 'all') => {
  if (target === 'server') {
    runViteBuild('debug', { VITE_BUILD_TARGET: 'server' });
  } else if (target === 'client') {
    runViteBuild('debug', { VITE_BUILD_TARGET: 'client' });
  } else {
    runViteBuild('debug', { VITE_BUILD_TARGET: 'server' });
    runViteBuild('debug', { VITE_BUILD_TARGET: 'client' });
  }
});

cli
  .command('resource [mode]', '从神岛地图内同步资源（共享资源）')
  .alias('r')
  .option('-s [scope]', '同步范围（all|api|assets|ui），默认 all', {
    default: 'all',
  })
  .action(async (mode: string | undefined, options: { s?: string }) => {
    let envFile = '.env';
    if (mode) {
      envFile = `.env.${mode}`;
    }

    const localEnv = loadEnvFromFile(envFile);
    const rawMapId = localEnv.VITE_DAO3_MAP_ID;
    const uiIndexPrefix = localEnv.VITE_UI_INDEX_PREFIX || '';
    const mapId = Number(rawMapId);
    const ua = localEnv.VITE_DAO3_UA;
    const auth = localEnv.VITE_DAO3_AUTH;

    const scope = (options.s || 'all') as 'all' | 'api' | 'assets' | 'ui';

    if (
      scope !== 'all' &&
      scope !== 'api' &&
      scope !== 'assets' &&
      scope !== 'ui'
    ) {
      console.error(`无效的 scope：${options.s}，请使用 all|api|assets|ui`);
      process.exit(1);
    }

    // 对仅访问地图资源的 scope 做前置校验
    if (scope === 'assets' || scope === 'ui' || scope === 'all') {
      const problems: string[] = [];
      if (!rawMapId || Number.isNaN(mapId)) {
        problems.push('VITE_DAO3_MAP_ID');
      }
      if (!ua) {
        problems.push('VITE_DAO3_UA');
      }
      if (!auth) {
        problems.push('VITE_DAO3_AUTH');
      }
      if (problems.length > 0) {
        console.error(`缺少必要环境变量：${problems.join(', ')}`);
        console.error(`当前使用的 env 文件：${envFile}`);
        console.error(`请先执行：apc login${mode ? ` ${mode}` : ''}`);
        process.exit(1);
      }
    }

    await syncResourcesAllCli({
      dir: process.cwd(),
      mapId: Number.isNaN(mapId) ? undefined : mapId,
      ua,
      auth,
      uiIndexPrefix,
      scope,
    });
  });

cli
  .command('create [name]', '创建 ArenaPro Vite 基础工程')
  .alias('c')
  .option('-p [p]', '包管理器（npm|pnpm|yarn|bun），默认 npm')
  .action(async (name: string, options: { p?: string }) => {
    if (!name) {
      console.log('缺少必须参数：<name> (项目名称)');
      console.log('用法示例：');
      console.log('  apc create my-arena-app');
      process.exit(1);
    }

    const createArgs = ['create-arena-vite-project', name];

    // 1) 创建脚手架工程
    const codeCreate = await runCmdAsync('npx', createArgs);
    if (codeCreate !== 0) {
      process.exit(codeCreate);
    }

    const projectDir = path.resolve(process.cwd(), name);

    const p = (options.p || 'npm').toLowerCase();

    // 2) 安装依赖
    console.log('正在安装依赖中，请稍后....');
    const installCmd = p === 'pnpm' || p === 'yarn' || p === 'bun' ? p : 'npm';
    const installArgs = installCmd === 'yarn' ? [] : ['install'];
    const codeInstall = await runCmdAsync(installCmd, installArgs, {
      cwd: projectDir,
    });
    if (codeInstall !== 0) {
      process.exit(codeInstall);
    }

    // 3) 构建工程：使用 apc build（通过 npx 调用）
    console.log('正在测试工程是否正常，请稍后....');
    const codeBuild = await runCmdAsync('npx', ['apc', 'build'], {
      cwd: projectDir,
    });
    if (codeBuild !== 0) {
      process.exit(codeBuild);
    }

    console.log('\n项目创建、依赖安装与构建均已完成，工程正常 ✅');
    console.log(`下一步建议：`);
    console.log(`  1. cd ${name}  # 切换终端路径到新工程`);
    console.log(`  2. apc login   # 从神岛授权账户信息`);
    console.log(`  3. apc resource     # 从神岛地图内同步资源（共享资源）`);
    console.log(`  4. apc dev     # 开启开发服务器`);
  });

cli
  .command('login [mode]', '从神岛授权账户信息')
  .alias('l')
  .action((mode?: string) => {
    let file = '.env';

    if (mode) {
      file = `.env.${mode}`;
    }

    createServer(file);
  });

cli
  .command('info [mode]', '查看当前工程的 ArenaPro 环境状态')
  .alias('i')
  .action(async (mode?: string) => {
    console.log('当前工作目录：', process.cwd());

    let envFile = '.env';
    if (mode) {
      envFile = `.env.${mode}`;
    }

    const env = loadEnvFromFile(envFile);
    console.log(`env 文件：${envFile}`);
    console.log('  VITE_DAO3_MAP_ID =', env.VITE_DAO3_MAP_ID ?? '(未设置)');
    console.log('  VITE_DAO3_UA     =', env.VITE_DAO3_UA ?? '(未设置)');
    console.log('  VITE_DAO3_AUTH   =', env.VITE_DAO3_AUTH ?? '(未设置)');
    console.log(
      '  VITE_UI_INDEX_PREFIX     =',
      env.VITE_UI_INDEX_PREFIX ?? '(未设置)'
    );
  });

cli
  .command('tsc [target]', '编译 TypeScript 并输出')
  .alias('t')
  .action((target: string | undefined = 'all') => {
    if (target === 'client') {
      runTsc(['-p', 'client/tsconfig.json']);
    } else if (target === 'server') {
      runTsc(['-p', 'server/tsconfig.json']);
    } else {
      runTsc(['-p', 'client/tsconfig.json']);
      runTsc(['-p', 'server/tsconfig.json']);
    }
  });

cli
  .command('tsc-check [target]', '仅 TypeScript 类型检查')
  .alias('tc')
  .action((target: string | undefined = 'all') => {
    if (target === 'client') {
      runTsc(['-noEmit', '-p', 'client/tsconfig.json']);
    } else if (target === 'server') {
      runTsc(['-noEmit', '-p', 'server/tsconfig.json']);
    } else {
      runTsc(['-noEmit', '-p', 'client/tsconfig.json']);
      runTsc(['-noEmit', '-p', 'server/tsconfig.json']);
    }
  });

cli.help();
cli.version('0.1.0');
cli.parse();
