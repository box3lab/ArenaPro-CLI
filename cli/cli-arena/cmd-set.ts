import path from 'node:path';
import process from 'node:process';
import fs from 'node:fs';
import chalk from 'chalk';
import type { CAC } from 'cac';
import { logError } from '../core.js';
import { loadGlobalConfig, NameConfig } from '../env.js';
import type { UgcRow } from '../config.js';
import { upsertEnv } from '../config.js';

export function registerSetCommand(cli: CAC) {
  cli
    .command('set [keyword]', '根据关键字搜索并将地图信息写入 env 文件')
    .option('-e, --env [mode]', '指定使用的 env 文件后缀')
    .action(async (keyword: string, options: { env?: boolean | string }) => {
      const rawKeyword = (keyword || '').trim();
      if (!rawKeyword) {
        logError(
          '缺少必须参数：<keyword> (可以是地图ID、hash、标题、简介、作者ID等)'
        );
        console.log('用法示例：');
        console.log(chalk.gray('  apc set 100005475'));
        console.log(chalk.gray('  apc set 超时空'));
        console.log(chalk.gray('  apc set 2181e4f1f0fe4c31f7fc'));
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

      const kw = rawKeyword.toLowerCase();
      const isNumericId = /^\d+$/.test(rawKeyword);

      let target: UgcRow | null = null;

      if (isNumericId) {
        for (const item of rows) {
          const mainId =
            item.id ??
            item.mapId ??
            item.contentId ??
            (item as never as { id?: unknown }).id;
          if (mainId !== undefined && String(mainId) === rawKeyword) {
            target = item;
            break;
          }
        }
      }

      if (!target && isNumericId) {
        for (const item of rows) {
          if (!Array.isArray(item.subMaps)) {
            continue;
          }
          const hitSub = item.subMaps.find(
            (sub) => String(sub.id) === rawKeyword
          );
          if (hitSub) {
            target = item;
            break;
          }
        }
      }

      if (!target) {
        for (const item of rows) {
          if (
            (item.playHash && item.playHash === rawKeyword) ||
            (item.editHash && item.editHash === rawKeyword)
          ) {
            target = item;
            break;
          }
        }
      }

      if (!target) {
        for (const item of rows) {
          if (!Array.isArray(item.subMaps)) {
            continue;
          }
          const hitSub = item.subMaps.find(
            (sub) => sub.playHash === rawKeyword || sub.editHash === rawKeyword
          );
          if (hitSub) {
            target = item;
            break;
          }
        }
      }

      if (!target) {
        const fuzzyMatches: UgcRow[] = [];

        for (const item of rows) {
          const texts: string[] = [];
          const mainId = item.id ?? item.mapId ?? item.contentId;
          if (mainId !== undefined && mainId !== null) {
            texts.push(String(mainId));
          }
          if (item.playHash) {
            texts.push(String(item.playHash));
          }
          if (item.editHash) {
            texts.push(String(item.editHash));
          }
          if (item.name) {
            texts.push(String(item.name));
          }
          if (item.title) {
            texts.push(String(item.title));
          }
          if (item.describe) {
            texts.push(String(item.describe));
          }
          if (item.authorId !== undefined && item.authorId !== null) {
            texts.push(String(item.authorId));
          }

          let matched = texts.some((text) => text.toLowerCase().includes(kw));

          if (!matched && Array.isArray(item.subMaps)) {
            for (const sub of item.subMaps) {
              const subTexts: string[] = [];
              if (sub.id !== undefined && sub.id !== null) {
                subTexts.push(String(sub.id));
              }
              if (sub.playHash) {
                subTexts.push(String(sub.playHash));
              }
              if (sub.editHash) {
                subTexts.push(String(sub.editHash));
              }
              if (sub.name) {
                subTexts.push(String(sub.name));
              }
              if (sub.authorId !== undefined && sub.authorId !== null) {
                subTexts.push(String(sub.authorId));
              }

              if (subTexts.some((text) => text.toLowerCase().includes(kw))) {
                matched = true;
                break;
              }
            }
          }

          if (matched) {
            fuzzyMatches.push(item);
          }
        }

        if (fuzzyMatches.length === 1) {
          target = fuzzyMatches[0] ?? null;
        } else if (fuzzyMatches.length > 1) {
          console.log(
            chalk.yellow(
              `关键字 "${rawKeyword}" 匹配到多张地图，请缩小范围后重试：`
            )
          );
          fuzzyMatches.forEach((item, index) => {
            const title = item.name || item.title || '(未命名)';
            const id = item.id ?? item.mapId ?? item.contentId;
            const { authorId } = item;
            console.log(
              `${chalk.magenta(`${String(index + 1)}.`)}` +
                ` ${chalk.bold.cyan(title)} ${
                  id !== undefined && id !== null
                    ? chalk.gray(`[ID: ${String(id)}]`)
                    : chalk.dim('[无 ID]')
                }${
                  authorId !== undefined && authorId !== null
                    ? ` ${chalk.gray(`(作者ID: ${String(authorId)})`)}`
                    : ''
                }`
            );
          });
          console.log();
          console.log(
            chalk.gray(
              '你可以使用更精确的关键字，例如完整地图ID、子图ID、hash 或更完整的标题。'
            )
          );
          process.exit(1);
        }
      }

      if (!target) {
        logError(`未在本地缓存中找到与 "${rawKeyword}" 匹配的地图`);
        console.error(
          `请确认关键字是否正确，或先执行：${chalk.cyan('apc list')} 刷新缓存`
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
}
