import path from 'node:path';
import process from 'node:process';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import chalk from 'chalk';
import type cac from 'cac';
import { createServer } from './auth.js';
import { syncResourcesAllCli } from './getResources.js';
import {
  logStep,
  logSuccess,
  logError,
  runCmdAsync,
  loadEnvFromFile,
  runTsc,
  runViteBuild,
  runViteBuildWatch,
} from './core.js';
import { loadGlobalConfig, NameConfig, saveGlobalConfig } from './env.js';
import type { UgcRow } from './config.js';
import {
  DAO3_API_BASE,
  DAO3_BASE,
  openBrowser,
  terminalLink,
  upsertEnv,
} from './config.js';
import axios from 'axios';

async function runCmdCapture(
  command: string,
  args: string[] = []
): Promise<string | null> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: process.cwd(),
      shell: process.platform === 'win32',
    });

    const chunks: Buffer[] = [];

    child.stdout?.on('data', (chunk) => {
      chunks.push(chunk as Buffer);
    });

    child.on('error', (err: NodeJS.ErrnoException) => {
      if (err && err.code === 'ENOENT') {
        logError(`命令不存在：${command}，请确认是否已安装并在 PATH 中`);
      } else {
        logError(`执行命令失败：${command} ${args.join(' ')} (${err.message})`);
      }
      resolve(null);
    });

    child.on('exit', (code) => {
      if (code !== 0) {
        logError(
          `命令退出失败：${command} ${args.join(' ')} (exit code ${code})`
        );
        resolve(null);
        return;
      }
      const text = Buffer.concat(chunks).toString('utf8').trim();
      resolve(text || null);
    });
  });
}

export function registerArenaCommands(cli: cac.CAC) {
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
    .command('set [mapid]', '将指定地图信息写入 env 文件')
    .option('--env [mode]', '指定使用的 env 文件后缀')
    .action(async (mapid: string, options: { env?: boolean | string }) => {
      if (!mapid) {
        logError('缺少必须参数：<mapid> (地图ID)');
        console.log('用法示例：');
        console.log(chalk.gray('  apc set 100005475'));
        process.exit(1);
      }

      const mapConfig = loadGlobalConfig(NameConfig.map);
      const rows = Array.isArray(mapConfig.ugcMaps) ? mapConfig.ugcMaps : [];

      if (!rows.length) {
        logError('本地地图缓存为空');
        console.error(
          `请先执行：${chalk.cyan('apc list')} 拉取最新地图列表后再重试`
        );
        process.exit(1);
      }

      const target = rows.find((item) => String(item.id) === String(mapid));
      if (!target) {
        logError(`未在本地缓存中找到 ID 为 ${mapid} 的地图`);
        console.error(
          `请确认 ID 是否正确，或先执行：${chalk.cyan('apc list')} 刷新缓存`
        );
        process.exit(1);
      }

      let envFile = '.env';
      const mode = options.env;
      if (mode === true) {
        envFile = '.env';
      } else if (typeof mode === 'string' && mode.trim()) {
        envFile = `.env.${mode.trim()}`;
      }
      const envPath = path.resolve(process.cwd(), envFile);
      let content = '';
      content = upsertEnv(
        envPath,
        content,
        'VITE_DAO3_MAP_ID',
        String(target.id)
      );
      content = upsertEnv(
        envPath,
        content,
        'VITE_DAO3_PLAY_HASH',
        String(target.playHash)
      );
      content = upsertEnv(
        envPath,
        content,
        'VITE_DAO3_EDIT_HASH',
        String(target.editHash)
      );

      content = upsertEnv(
        envPath,
        content,
        'VITE_DAO3_MAP_NAME',
        String(target.name)
      );
      try {
        fs.writeFileSync(envPath, content, 'utf8');
        console.log(
          chalk.green('✔ 已更新 env 文件：') +
            chalk.cyan(envFile) +
            chalk.green(' 中的地图相关配置')
        );
        console.log(
          `  VITE_DAO3_MAP_ID   = ${chalk.yellow(String(target.id))}`
        );
        if (target.playHash) {
          console.log(
            `  VITE_DAO3_PLAY_HASH = ${chalk.yellow(String(target.playHash))}`
          );
        }
        if (target.editHash) {
          console.log(
            `  VITE_DAO3_EDIT_HASH = ${chalk.yellow(String(target.editHash))}`
          );
        }
        if (target.name || target.title) {
          console.log(
            `  VITE_DAO3_MAP_NAME  = ${chalk.yellow(
              String(target.name || target.title)
            )}`
          );
        }
      } catch (e) {
        logError('写入 env 文件失败');
        console.error(chalk.gray(String(e)));
        process.exit(1);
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

  cli
    .command('debug [target]', '调试构建（debug）')
    .action((target = 'all') => {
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
    .command('resource', '从神岛地图内同步资源（共享资源）')
    .alias('r')
    .option('-s [scope]', '同步范围（all|api|assets|ui），默认 all', {
      default: 'all',
    })
    .option('--env [mode]', '指定使用的 env 文件后缀')
    .action(async (options: { s?: string; env?: boolean | string }) => {
      let envFile = '.env';
      const mode = options.env;
      if (mode === true) {
        envFile = '.env';
      } else if (typeof mode === 'string' && mode.trim()) {
        envFile = `.env.${mode.trim()}`;
      }

      const localEnv = loadEnvFromFile(envFile);
      const rawMapId = localEnv.VITE_DAO3_MAP_ID;
      const uiIndexPrefix = localEnv.VITE_UI_INDEX_PREFIX || '';
      const mapId = Number(rawMapId);
      const global = loadGlobalConfig(NameConfig.auth);
      // 优先使用当前工程 env 中的 UA / Token，其次使用全局配置
      const ua = localEnv.VITE_DAO3_UA || global.userAgent;
      const auth = localEnv.VITE_DAO3_AUTH || global.authToken;

      const scope = (options.s || 'all') as 'all' | 'api' | 'assets' | 'ui';

      if (
        scope !== 'all' &&
        scope !== 'api' &&
        scope !== 'assets' &&
        scope !== 'ui'
      ) {
        logError(`无效的 scope：${options.s}，请使用 all|api|assets|ui`);
        process.exit(1);
      }

      // 对仅访问地图资源的 scope 做前置校验
      if (scope === 'assets' || scope === 'ui' || scope === 'all') {
        const problems: string[] = [];
        if (!rawMapId || Number.isNaN(mapId)) {
          problems.push('VITE_DAO3_MAP_ID');
        }
        if (!ua || !auth) {
          problems.push('登录信息（请先执行 apc login）');
        }
        if (problems.length > 0) {
          logError(`缺少必要环境变量：${problems.join(', ')}`);
          console.error(`当前使用的 env 文件：${chalk.gray(envFile)}`);
          console.error(
            `请先执行：${chalk.cyan('apc login')} 或在本地 env 中补齐配置`
          );
          process.exit(1);
        }
      }

      logStep(`当前工作目录：${chalk.gray(process.cwd())}`);
      logStep(`env 文件：${chalk.gray(envFile)}`);
      logStep(`scope：${chalk.magenta(scope)}`);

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
    .command('list', '查看账号下的扩展地图列表（最近100张）')
    .option('--env [mode]', '指定使用的 env 文件后缀')
    .action(async (options: { env?: boolean | string }) => {
      let envFile = '.env';
      const mode = options.env;
      if (mode === true) {
        envFile = '.env';
      } else if (typeof mode === 'string' && mode.trim()) {
        envFile = `.env.${mode.trim()}`;
      }

      const env = loadEnvFromFile(envFile);
      const global = loadGlobalConfig(NameConfig.auth);

      const ua = env.VITE_DAO3_UA || global.userAgent;
      const auth = env.VITE_DAO3_AUTH || global.authToken;

      if (!ua || !auth) {
        logError('缺少登录信息（Token / User-Agent）。');
        console.error(
          `请先执行：${chalk.cyan('apc login')} 或在本地 .env 中配置 VITE_DAO3_AUTH / VITE_DAO3_UA`
        );
        process.exit(1);
      }

      try {
        const url = `${DAO3_API_BASE}ugc/creator/content/page`;
        const body = {
          title: '',
          type: 1,
          limit: 30,
          offset: 0,
          orderBy: 1,
          orderDesc: true,
        };
        console.log(chalk.cyan('正在从神岛拉取扩展地图列表，请稍候...'));
        const { data } = await axios.post(url, body, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: auth,
            'User-Agent': ua,
            'X-Dao-Ua': ua,
          },
        });

        const rows: UgcRow[] | null = Array.isArray(data?.data?.rows)
          ? (data.data.rows as UgcRow[])
          : null;

        if (!rows) {
          console.log(
            chalk.yellow('接口返回数据格式不符合预期，原始数据如下：')
          );
          console.log(chalk.gray(JSON.stringify(data, null, 2)));
          return;
        }

        if (!rows.length) {
          console.log(chalk.yellow('当前账号下没有扩展地图。'));
          return;
        }

        saveGlobalConfig(NameConfig.map, { ugcMaps: rows });
        console.log(chalk.gray('已缓存到本地配置'));

        console.log(chalk.green(`共找到 ${rows.length} 条扩展地图：\n`));

        rows.forEach((item, index) => {
          const idx = chalk.magenta(`${index + 1}.`);
          const title = item.name || item.title || '(未命名)';
          const id = item.id ?? item.mapId ?? item.contentId;
          const { shared } = item;
          const { teamable } = item;
          const createdAt = item.createTime ?? item.createdAt;
          const { updatedAt } = item;

          const clickableTitle = item.playHash
            ? terminalLink(
                chalk.bold.cyan(title),
                `${DAO3_BASE}edit/${item.editHash}`
              )
            : chalk.bold.cyan(title);

          const titleLine = `${idx} ${clickableTitle} ${
            id !== undefined && id !== null
              ? chalk.gray(`[ID: ${String(id)}]`)
              : chalk.dim('[无 ID]')
          }`;

          const tags: string[] = [];
          if (shared) {
            tags.push(chalk.green('已发布'));
          }
          if (teamable) {
            tags.push(chalk.blue('协作者'));
          }

          const timeParts: string[] = [];
          if (createdAt) {
            timeParts.push(`创建: ${String(createdAt)}`);
          }
          if (updatedAt) {
            timeParts.push(`更新: ${String(updatedAt)}`);
          }

          console.log(titleLine);
          if (tags.length) {
            console.log(`    ${tags.join(chalk.gray(' · '))}`);
          }
          if (timeParts.length) {
            console.log(`    ${chalk.gray(timeParts.join(' | '))}`);
          }
          console.log();
        });
        console.log('\n你可以使用如下命令在当前工程中设置某个地图：');
        console.log(
          chalk.gray('  apc set <地图ID>            # 地图信息写入.env')
        );
        console.log(
          chalk.gray('  apc set <地图ID> -env dev   # 地图信息写入.env.dev')
        );
      } catch (error) {
        logError('获取扩展地图列表失败。');
        console.error(chalk.gray(String(error)));
        process.exit(1);
      }
    });

  cli
    .command('preview [mode]', '在浏览器中预览当前工程绑定的地图')
    .alias('p')
    .option('--env [mode]', '指定使用的 env 文件后缀')
    .action(
      async (mode: string | undefined, options: { env?: boolean | string }) => {
        let envFile = '.env';
        const envMode = options.env;
        if (envMode === true) {
          envFile = '.env';
        } else if (typeof envMode === 'string' && envMode.trim()) {
          envFile = `.env.${envMode.trim()}`;
        }

        const localEnv = loadEnvFromFile(envFile);
        const mapId = localEnv.VITE_DAO3_MAP_ID;
        const playHash = localEnv.VITE_DAO3_PLAY_HASH;
        const editHash = localEnv.VITE_DAO3_EDIT_HASH;
        const mapName = localEnv.VITE_DAO3_MAP_NAME;

        if (!mapId) {
          logError('当前 env 中未配置 VITE_DAO3_MAP_ID。');
          console.error(
            `请先通过 ${chalk.cyan('apc set <地图ID>')} 绑定一张地图。`
          );
          console.error(`当前使用的 env 文件：${chalk.gray(envFile)}`);
          process.exit(1);
        }

        const usePlay = Boolean(mode);
        const hash = usePlay ? playHash : editHash;

        if (!hash) {
          if (usePlay) {
            logError('当前 env 中未配置游玩 Hash（VITE_DAO3_PLAY_HASH）。');
          } else {
            logError('当前 env 中未配置创作 Hash（VITE_DAO3_EDIT_HASH）。');
          }
          console.error(
            `请确认是否已通过 ${chalk.cyan('apc set <地图ID>')} 正确写入 env。`
          );
          console.error(`当前使用的 env 文件：${chalk.gray(envFile)}`);
          process.exit(1);
        }

        const kindText = usePlay ? '游玩' : '创作';
        const pathSegment = usePlay ? 'play' : 'edit';
        const url = `${DAO3_BASE}${pathSegment}/${hash}`;

        if (mapName) {
          console.log(
            `当前地图：${chalk.yellow(mapName)} ${chalk.gray(
              `(ID: ${String(mapId)})`
            )}`
          );
        }

        console.log(
          chalk.green(`正在打开 ${kindText}链接：`) + chalk.cyan(url)
        );
        openBrowser(url);
      }
    );

  cli
    .command('create [name]', '创建 ArenaPro Vite 基础工程')
    .alias('c')
    .option('-p [p]', '包管理器（npm|pnpm|yarn|bun），默认 npm')
    .action(async (name: string, options: { p?: string }) => {
      if (!name) {
        logError('缺少必须参数：<name> (项目名称)');
        console.log('用法示例：');
        console.log(chalk.gray('  apc create my-arena-app'));
        process.exit(1);
      }

      const createArgs = ['create-arena-vite-project', name];

      // 1) 创建脚手架工程
      logStep('1) 创建脚手架工程...');
      const codeCreate = await runCmdAsync('npx', createArgs);
      if (codeCreate !== 0) {
        process.exit(codeCreate);
      }

      const projectDir = path.resolve(process.cwd(), name);

      const p = (options.p || 'npm').toLowerCase();

      // 2) 安装依赖
      logStep('2) 正在安装依赖中，请稍后....');
      const installCmd =
        p === 'pnpm' || p === 'yarn' || p === 'bun' ? p : 'npm';
      const installArgs = installCmd === 'yarn' ? [] : ['install'];
      const codeInstall = await runCmdAsync(installCmd, installArgs, {
        cwd: projectDir,
      });
      if (codeInstall !== 0) {
        process.exit(codeInstall);
      }

      // 3) 构建工程：使用 apc build（通过 npx 调用）
      logStep('3) 正在测试工程是否正常，请稍后....');
      const codeBuild = await runCmdAsync('npx', ['apc', 'build'], {
        cwd: projectDir,
      });
      if (codeBuild !== 0) {
        process.exit(codeBuild);
      }

      logSuccess('项目创建、依赖安装与构建均已完成，工程正常 ✅');
      console.log('下一步建议：');
      console.log(
        `  1. ${chalk.cyan(`cd ${name}`)}  ${chalk.gray(
          '# 切换终端路径到新工程'
        )}`
      );
      console.log(
        `  2. ${chalk.cyan('apc login')}   ${chalk.gray('# 从神岛授权账号信息')}`
      );
      console.log(
        `  3. ${chalk.cyan('apc resource')} ${chalk.gray(
          '# 从神岛地图内同步资源（共享资源）'
        )}`
      );
      console.log(
        `  4. ${chalk.cyan('apc dev')}     ${chalk.gray('# 开启开发服务器')}`
      );
    });

  cli
    .command('login', '从神岛授权账号信息')
    .alias('l')
    .option('--env [mode]', '写入当前工程的 env 文件（不写入全局）。')
    .action((options: { env?: boolean | string }) => {
      let envFile: string | undefined;
      const mode = options.env;
      if (mode === true) {
        envFile = '.env';
      } else if (typeof mode === 'string' && mode.trim()) {
        envFile = `.env.${mode}`;
      } else {
        envFile = undefined;
      }

      createServer(envFile);
    });

  cli
    .command('info', '查看全局 ArenaPro 登录状态和运行环境')
    .alias('i')
    .option('-env [mode]', '指定使用的 env 文件后缀')
    .action(async (options: { env?: boolean | string }) => {
      console.log(chalk.bold.cyan('\n当前工程环境信息'));
      console.log('当前工作目录：', chalk.gray(process.cwd()));

      const global = loadGlobalConfig(NameConfig.auth);

      console.log(chalk.bold.cyan('\n神岛登录配置'));
      let envFile = '.env';
      const mode = options.env;
      if (mode === true) {
        envFile = '.env';
      } else if (typeof mode === 'string' && mode.trim()) {
        envFile = `.env.${mode.trim()}`;
      }

      const localEnv = loadEnvFromFile(envFile);
      const localAuth = localEnv.VITE_DAO3_AUTH;
      const localUa = localEnv.VITE_DAO3_UA;
      const localMapId = localEnv.VITE_DAO3_MAP_ID;
      const localPlayHash = localEnv.VITE_DAO3_PLAY_HASH;
      const localEditHash = localEnv.VITE_DAO3_EDIT_HASH;
      const localMapName = localEnv.VITE_DAO3_MAP_NAME;

      console.log('  实际使用优先级：', chalk.yellow('本地 env > 全局配置'));
      console.log('  本地 env 文件 =', chalk.gray(envFile));

      console.log(
        '  全局 Token    =',
        global.authToken ? chalk.green('(已配置)') : chalk.dim('(未配置)')
      );
      console.log(
        '  全局 UA       =',
        global.userAgent ? chalk.green(global.userAgent) : chalk.dim('(未配置)')
      );
      console.log(
        '  本地 Token    =',
        localAuth ? chalk.green('(已配置)') : chalk.dim('(未配置)')
      );
      console.log(
        '  本地 UA       =',
        localUa ? chalk.green(localUa) : chalk.dim('(未配置)')
      );

      console.log(chalk.bold.cyan('\n当前地图配置'));
      console.log(
        '  地图 ID       =',
        localMapId ? chalk.yellow(localMapId) : chalk.dim('(未配置)')
      );
      console.log(
        '  地图名称     =',
        localMapName ? chalk.yellow(localMapName) : chalk.dim('(未配置)')
      );
      console.log(
        '  游玩Hash     =',
        localPlayHash ? chalk.yellow(localPlayHash) : chalk.dim('(未配置)')
      );
      console.log(
        '  创作Hash     =',
        localEditHash ? chalk.yellow(localEditHash) : chalk.dim('(未配置)')
      );

      console.log(chalk.bold.cyan('\n运行时环境')); // runtime section
      const nodeVersion = process.version;
      const [npmVersion, gitVersion, gitBranch, gitRemote] = await Promise.all([
        runCmdCapture('npm', ['-v']),
        runCmdCapture('git', ['--version']),
        runCmdCapture('git', ['rev-parse', '--abbrev-ref', 'HEAD']),
        runCmdCapture('git', ['config', '--get', 'remote.origin.url']),
      ]);

      console.log('  Node.js =', chalk.green(nodeVersion.replace(/^v/, 'v')));
      console.log(
        '  npm     =',
        npmVersion ? chalk.green(npmVersion) : chalk.dim('(未检测到或命令失败)')
      );
      console.log(
        '  git     =',
        gitVersion ? chalk.green(gitVersion) : chalk.dim('(未检测到或命令失败)')
      );

      console.log(chalk.bold.cyan('\nGit 仓库'));
      console.log(
        '  当前分支   =',
        gitBranch
          ? chalk.yellow(gitBranch)
          : chalk.dim('(未知分支或非 git 仓库)')
      );
      console.log(
        '  远程仓库   =',
        gitRemote ? chalk.gray(gitRemote) : chalk.dim('(未配置远程仓库)')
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
}
