import path from 'node:path';
import process from 'node:process';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import chalk from 'chalk';
import type { CAC } from 'cac';
import { configDir, loadGlobalConfig, NameConfig } from '../env.js';

async function runCmdCapture(
  command: string,
  args: string[] = []
): Promise<string | null> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: process.cwd(),
      shell: true,
    });

    const chunks: Buffer[] = [];

    child.stdout?.on('data', (chunk) => {
      chunks.push(chunk as Buffer);
    });

    child.on('error', () => {
      resolve(null);
    });

    child.on('exit', (code) => {
      if (code !== 0) {
        resolve(null);
        return;
      }
      const text = Buffer.concat(chunks).toString('utf8').trim();
      resolve(text || null);
    });
  });
}

export function registerInfoCommand(cli: CAC) {
  cli
    .command('info', '查看全局 ArenaPro 登录状态和运行环境')
    .alias('i')
    .action(async () => {
      console.log(chalk.bold.cyan('\n当前工程环境信息'));
      console.log('当前工作目录：', chalk.gray(process.cwd()));

      const global = loadGlobalConfig(NameConfig.auth);

      console.log(chalk.bold.cyan('\n神岛登录配置'));

      const localEnv = process.env;
      const localAuth = localEnv.VITE_DAO3_AUTH;
      const localUa = localEnv.VITE_DAO3_UA;
      const localMapId = localEnv.VITE_DAO3_MAP_ID;
      const localPlayHash = localEnv.VITE_DAO3_PLAY_HASH;
      const localEditHash = localEnv.VITE_DAO3_EDIT_HASH;
      const localMapName = localEnv.VITE_DAO3_MAP_NAME;

      console.log('  实际使用优先级：', chalk.yellow('本地 env > 全局配置'));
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

      console.log(chalk.bold.cyan('\n运行时环境'));
      const nodeVersion = process.version;
      const [npmVersion, gitVersion, gitBranch, gitRemote] = await Promise.all([
        runCmdCapture('npm', ['-v']),
        runCmdCapture('git', ['--version']),
        runCmdCapture('git', ['rev-parse', '--abbrev-ref', 'HEAD']),
        runCmdCapture('git', ['remote', '-v']),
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
        gitRemote ? `\n${chalk.gray(gitRemote)}` : chalk.dim('(未配置远程仓库)')
      );

      console.log(chalk.bold.cyan('\n全局配置'));
      console.log('配置目录：', chalk.gray(configDir));
      const authPath = path.join(configDir, NameConfig.auth);
      const mapPath = path.join(configDir, NameConfig.map);
      console.log(
        '  auth.json    ：',
        fs.existsSync(authPath) ? chalk.green('存在') : chalk.dim('不存在')
      );
      console.log(
        '  ugc-maps.json ：',
        fs.existsSync(mapPath) ? chalk.green('存在') : chalk.dim('不存在')
      );

      console.log(chalk.bold.cyan('\n终端 / Shell 信息'));
      console.log('SHELL   ：', chalk.gray(process.env.SHELL || '(未设置)'));
      console.log('COMSPEC ：', chalk.gray(process.env.COMSPEC || '(未设置)'));
      console.log('TERM    ：', chalk.gray(process.env.TERM || '(未设置)'));

      console.log(chalk.bold.cyan('\n当前 apc 调用参数 (process.argv)：'));
      console.log(
        process.argv
          .map((arg, idx) => `${chalk.gray(String(idx))}: ${chalk.yellow(arg)}`)
          .join('\n')
      );
    });
}
