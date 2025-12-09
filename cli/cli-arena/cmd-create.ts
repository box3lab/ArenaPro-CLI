import process from 'node:process';
import chalk from 'chalk';
import type { CAC } from 'cac';
import { logError, logStep } from '../core.js';

export function registerCreateCommand(cli: CAC) {
  cli
    .command('create [name]', '创建 ArenaPro Vite 基础工程')
    .alias('c')
    .action(async (name: string) => {
      if (!name) {
        logError('缺少必须参数：<name> (项目名称)');
        console.log('用法示例：');
        console.log(chalk.gray('  apc create my-arena-app'));
        process.exit(1);
      }

      logStep('正在创建 ArenaPro Vite 工程，请稍候...');

      try {
        const scriptUrl = new URL(
          '../../../create-arenapro-vite.cjs',
          import.meta.url
        );

        const originalArgv = process.argv.slice();
        try {
          const [nodeExec, entryScript] = originalArgv;
          process.argv = [nodeExec, entryScript, name];
          await import(scriptUrl.href);
        } finally {
          process.argv = originalArgv;
        }
      } catch (e) {
        logError('项目创建失败，请检查上方输出信息。');
        console.error(chalk.gray(String(e)));
        process.exit(1);
      }
    });
}
