import path from 'node:path';
import process from 'node:process';
import fs from 'node:fs';
import chalk from 'chalk';
import type { CAC } from 'cac';
import FormData from 'form-data';
import axios from 'axios';
import { logStep, logError, loadEnvFromFile } from '../core.js';
import { loadGlobalConfig, NameConfig } from '../env.js';
import { DAO3_API_BASE } from '../config.js';

export function registerUploadCommand(cli: CAC) {
  cli
    .command('upload [target]', '上传JS脚本到神岛 Arena 编辑器')
    .alias('u')
    .option('-e, --env [mode]', '指定使用的 env 文件后缀')
    .option('-d, --dir [dir]', '自定义要上传脚本所在的目录')
    .action(
      async (
        target: string | undefined,
        options: { env?: boolean | string; dir?: string }
      ) => {
        let targets: ('server' | 'client')[];
        if (target === 'server') {
          targets = ['server'];
        } else if (target === 'client') {
          targets = ['client'];
        } else {
          targets = ['server', 'client'];
        }

        let envFile = '.env';
        const mode = options.env;
        if (mode === true) {
          envFile = '.env';
        } else if (typeof mode === 'string' && mode.trim()) {
          envFile = `.env.${mode.trim()}`;
        }

        const localEnv = loadEnvFromFile(envFile);
        const mapId = Number(localEnv.VITE_DAO3_MAP_ID);
        const global = loadGlobalConfig(NameConfig.auth);
        const ua = localEnv.VITE_DAO3_UA || global.userAgent;
        const auth = localEnv.VITE_DAO3_AUTH || global.authToken;

        if (!ua || !auth) {
          logError('缺少登录信息（Token / User-Agent）。');
          console.error(
            `请先执行：${chalk.cyan('apc login')} 或在本地 .env 中配置 VITE_DAO3_AUTH / VITE_DAO3_UA`
          );
          process.exit(1);
        }

        for (const actualTarget of targets) {
          const outDir = options.dir
            ? path.resolve(process.cwd(), options.dir)
            : path.resolve(
                process.cwd(),
                actualTarget === 'server' ? 'dist/server' : 'dist/client'
              );

          if (!fs.existsSync(outDir)) {
            logError(`构建输出目录不存在：${outDir}`);
            console.error(chalk.gray('请先运行构建命令（如 npm run build）'));
            process.exit(1);
          }

          const files = fs
            .readdirSync(outDir)
            // 只允许 .js / .cjs / .mjs，其它类型直接忽略
            .filter((f) => /\.(?:js|cjs|mjs)$/.test(f));

          if (!files.length) {
            logError(`目录中未找到可上传的脚本文件：${outDir}`);
            process.exit(1);
          }

          logStep(
            `准备上传 ${chalk.yellow(
              String(files.length)
            )} 个脚本到 Arena（target=${actualTarget}）`
          );

          for (const file of files) {
            const filePath = path.join(outDir, file);
            const content = fs.readFileSync(filePath);
            const uploadFileName = file.replace(/\.(?:js|cjs|mjs)$/, '.js');

            const scriptType = actualTarget === 'server' ? '0' : '1';
            const formData = new FormData();
            if (mapId) {
              formData.append('mapId', mapId.toString());
            }
            formData.append('name', uploadFileName);
            formData.append('type', scriptType);
            formData.append('file', content, {
              filename: uploadFileName,
              contentType: 'application/javascript',
            });

            try {
              const res = await axios.post(
                `${DAO3_API_BASE}open/script/save-or-update`,
                formData,
                {
                  headers: {
                    ...formData.getHeaders(),
                    Authorization: auth,
                    'X-Dao-Ua': ua,
                    'user-agent': ua,
                  },
                  params: {
                    file: uploadFileName,
                    target: actualTarget,
                  },
                }
              );

              const data = res.data ?? {};
              if (!res || res.status !== 200 || data.code !== 200) {
                console.log(
                  chalk.red(
                    `[${actualTarget}] 同步Arena脚本「${file}」错误：${data.code}，原因：${data.msg}`
                  )
                );
                process.exit(1);
              } else {
                console.log(
                  chalk.green(
                    `[${actualTarget}] 同步Arena脚本「${file}」成功：${data.code}，信息：${data.msg}`
                  )
                );
              }
            } catch (e) {
              console.log(
                chalk.red(
                  `[${actualTarget}] 同步Arena脚本「${file}」时发生异常：$${
                    e instanceof Error ? e.message : String(e)
                  }`
                )
              );
              process.exit(1);
            }
          }

          console.log(
            chalk.green(`✔ 已完成 ${actualTarget} 目标下所有脚本的上传`)
          );
        }
      }
    );
}
