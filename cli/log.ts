import path from 'node:path';
import process from 'node:process';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import EnvPaths from 'env-paths';
import chalk from 'chalk';
import type { CAC } from 'cac';
import { NameConfig } from './env.js';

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

export function registerLogCommands(cli: CAC) {
  cli.command('log', '打印当前终端与 Node 环境的调试信息').action(async () => {
    // 基础信息
    console.log('当前终端目录：', chalk.gray(process.cwd()));
    console.log(
      '操作系统平台：',
      chalk.yellow(`${process.platform} (${process.arch})`)
    );
    console.log(
      'Node.js 版本：',
      chalk.green(process.version.replace(/^v/, 'v'))
    );

    // npm / npx 版本
    const [npmVersion, npxVersion] = await Promise.all([
      runCmdCapture('npm', ['-v']),
      runCmdCapture('npx', ['-v']),
    ]);

    console.log(
      'npm  版本：',
      npmVersion ? chalk.green(npmVersion) : chalk.dim('(未检测到或命令失败)')
    );
    console.log(
      'npx  版本：',
      npxVersion ? chalk.green(npxVersion) : chalk.dim('(未检测到或命令失败)')
    );

    // CLI 自身信息（版本号与 index.ts 保持一致）
    console.log(chalk.bold.cyan('\nArenaPro CLI'));
    console.log('版本：', chalk.green(cli.outputVersion()));

    // PATH 环境变量
    const rawPath =
      process.env.PATH || process.env.Path || process.env.path || '';
    const displayPath =
      rawPath.length > 400 ? `${rawPath.slice(0, 400)}...` : rawPath;
    console.log(chalk.bold.cyan('\nPATH 片段'));
    console.log(chalk.gray(displayPath || '(未检测到 PATH 环境变量)'));

    // 全局配置目录与缓存文件
    const globalPaths = EnvPaths('arenapro-cli');
    const configDir = globalPaths.config;
    console.log(chalk.bold.cyan('\n全局配置'));
    console.log('配置目录：', chalk.gray(configDir));
    const authPath = path.join(configDir, NameConfig.auth);
    const mapPath = path.join(configDir, NameConfig.map);
    console.log(
      '  auth.json    ：',
      fs.existsSync(authPath) ? chalk.green('存在') : chalk.dim('不存在')
    );
    console.log(
      '  ugc-map.json ：',
      fs.existsSync(mapPath) ? chalk.green('存在') : chalk.dim('不存在')
    );

    // 当前工程 env 文件
    console.log(chalk.bold.cyan('\n当前工程 env 文件'));
    const envPath = path.resolve(process.cwd(), '.env');
    console.log(
      '  .env         ：',
      fs.existsSync(envPath) ? chalk.green('存在') : chalk.dim('不存在')
    );

    // 终端 / shell 信息
    console.log(chalk.bold.cyan('\n终端 / Shell 信息'));
    console.log('SHELL   ：', chalk.gray(process.env.SHELL || '(未设置)'));
    console.log('COMSPEC ：', chalk.gray(process.env.COMSPEC || '(未设置)'));
    console.log('TERM    ：', chalk.gray(process.env.TERM || '(未设置)'));

    // 原始 argv
    console.log(chalk.bold.cyan('\n当前 apc 调用参数 (process.argv)：'));
    console.log(
      process.argv
        .map((arg, idx) => `${chalk.gray(String(idx))}: ${chalk.yellow(arg)}`)
        .join('\n')
    );

    console.log();
  });
}
