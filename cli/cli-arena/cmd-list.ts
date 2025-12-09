import chalk from 'chalk';
import type { CAC } from 'cac';
import axios from 'axios';
import { logError, loadEnvFromFile } from '../core.js';
import { loadGlobalConfig, NameConfig, saveGlobalConfig } from '../env.js';
import type { UgcRow } from '../config.js';
import { DAO3_API_BASE, DAO3_BASE, terminalLink } from '../config.js';

export function registerListCommand(cli: CAC) {
  cli
    .command('list', '查看账号下的扩展地图列表（最近100张）')
    .option('-e, --env [mode]', '指定使用的 env 文件后缀')
    .option('-k, --keyword [keyword]', '按地图名称关键字过滤列表')
    .option(
      '--audit-status [status]',
      '审核状态：0 pending、1 approved、2 denied'
    )
    .option('--content-status [status]', '作品状态：0 notPublish、1 published')
    .option(
      '--order-by [field]',
      '排序字段：1 updatedAt、2 publishedAt、3 createdAt'
    )
    .option('--order-desc [flag]', '是否倒序排序（true|false），默认 true')
    .option('--ownership [owner]', '创作者身份：0 owner、1 collaborator')
    .action(
      async (options: {
        env?: boolean | string;
        keyword?: string;
        auditStatus?: string;
        contentStatus?: string;
        orderBy?: string;
        orderDesc?: string;
        ownership?: string;
      }) => {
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

          const hasKeyword = Boolean(options.keyword && options.keyword.trim());
          const orderBy = options.orderBy ? Number(options.orderBy) : 1;
          const orderDesc =
            options.orderDesc && options.orderDesc.trim().length > 0
              ? options.orderDesc.trim().toLowerCase() === 'true'
              : true;

          const body: Record<string, unknown> = {
            title: hasKeyword ? options.keyword!.trim() : '',
            type: 1,
            limit: 30,
            offset: 0,
            orderBy,
            orderDesc,
          };

          if (options.auditStatus !== undefined) {
            const v = Number(options.auditStatus);
            if (!Number.isNaN(v)) {
              body.auditStatus = v;
            }
          }
          if (options.contentStatus !== undefined) {
            const v = Number(options.contentStatus);
            if (!Number.isNaN(v)) {
              body.contentStatus = v;
            }
          }
          if (options.ownership !== undefined) {
            const v = Number(options.ownership);
            if (!Number.isNaN(v)) {
              body.ownership = v;
            }
          }
          console.log(chalk.cyan('正在从神岛拉取扩展地图列表，请稍候...'));
          const { data } = await axios.post(url, body, {
            headers: {
              'Content-Type': 'application/json',
              Authorization: auth,
              'User-Agent': ua,
              'X-Dao-Ua': ua,
            },
          });

          let rows: UgcRow[] | null = Array.isArray(data?.data?.rows)
            ? (data.data.rows as UgcRow[])
            : null;

          if (!rows) {
            console.log(
              chalk.yellow('接口返回数据格式不符合预期，原始数据如下：')
            );
            console.log(chalk.gray(JSON.stringify(data, null, 2)));
            return;
          }
          if (options.keyword && options.keyword.trim()) {
            const kw = options.keyword.trim().toLowerCase();
            rows = rows.filter((item) => {
              const title = (item.name || item.title || '').toLowerCase();
              return title.includes(kw);
            });
          }

          if (!rows.length) {
            console.log(chalk.yellow('未找到符合条件的扩展地图。'));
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
            chalk.gray(
              '  apc set <地图信息关键字>            # 地图信息写入.env'
            )
          );
          console.log(
            chalk.gray(
              '  apc set <地图信息关键字> -env dev   # 地图信息写入.env.dev'
            )
          );
        } catch (error) {
          logError('获取扩展地图列表失败。');
          console.error(chalk.gray(String(error)));
          process.exit(1);
        }
      }
    );
}
