import type { CAC } from 'cac';
import { createServer } from '../auth.js';

export function registerLoginCommand(cli: CAC) {
  cli
    .command('login', '从神岛授权账号信息')
    .alias('l')
    .option('-e, --env [mode]', '写入当前工程的 env 文件（不写入全局）。')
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
}
