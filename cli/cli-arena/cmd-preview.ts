import chalk from 'chalk';
import type { CAC } from 'cac';
import { DAO3_BASE, openBrowser } from '../config.js';
import { logError, loadEnvFromFile } from '../core.js';

export function registerPreviewCommand(cli: CAC) {
  cli
    .command('preview [mode]', '在浏览器中预览当前工程绑定的地图')
    .alias('p')
    .option('-e, --env [mode]', '指定使用的 env 文件后缀')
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
}
