import process from 'node:process';
import chalk from 'chalk';
import type { CAC } from 'cac';
import { syncResourcesAllCli } from '../getResources.js';
import { logStep, logError, loadEnvFromFile } from '../core.js';
import { loadGlobalConfig, NameConfig } from '../env.js';

export function registerResourceCommand(cli: CAC) {
  cli
    .command('resource', '从神岛地图内同步资源（共享资源）')
    .alias('r')
    .option('-s [scope]', '同步范围（all|api|assets），默认 all', {
      default: 'all',
    })
    .option('-e, --env [mode]', '指定使用的 env 文件后缀')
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

      const scope = (options.s || 'all') as 'all' | 'api' | 'assets';

      if (scope !== 'all' && scope !== 'api' && scope !== 'assets') {
        logError(`无效的 scope：${options.s}，请使用 all|api|assets`);
        process.exit(1);
      }

      // 对仅访问地图资源的 scope 做前置校验
      if (scope === 'assets' || scope === 'all') {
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
}
