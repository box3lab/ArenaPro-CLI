import axios from 'axios';
import process from 'node:process';
import { spawn } from 'node:child_process';
import chalk from 'chalk';
import type { CAC } from 'cac';
import { terminalLink } from './config.js';

interface NpmPackageInfo {
  name: string;
  version: string;
  description: string;
  publisher: string;
  date?: Date;
}

async function searchNpmPackages(name: string): Promise<NpmPackageInfo[]> {
  const url = `https://registry.npmjs.com/-/v1/search?text=${name}`;

  const response = await axios.get(url, {
    timeout: 15000,
  });

  if (!response || !Array.isArray(response.data.objects)) {
    console.error('获取 npm 包数据失败');
    process.exit(1);
  }

  const filteredObjects = response.data.objects.map(
    (item: { package: { date: string | number | Date } }) => ({
      ...item,
      timestamp: item.package.date ? new Date(item.package.date).getTime() : 0,
    })
  );

  filteredObjects.sort(
    (a: { timestamp: number }, b: { timestamp: number }) =>
      b.timestamp - a.timestamp
  );

  return filteredObjects.map(
    (item: {
      package: {
        name: string;
        version: number;
        description: string;
        publisher: { username: string };
        date: string | number | Date;
      };
    }) => ({
      name: item.package.name,
      version: String(item.package.version ?? ''),
      description: String(item.package.description ?? ''),
      publisher:
        (item.package.publisher && item.package.publisher.username) || '佚名',
      date: item.package.date ? new Date(item.package.date) : undefined,
    })
  );
}

function runCmdAsync(
  command: string,
  args: string[] = [],
  options: Record<string, unknown> = {}
): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      cwd: process.cwd(),
      shell: true,
      ...options,
    });

    child.on('exit', (code) => {
      resolve(code ?? 0);
    });
  });
}

export function registerNpmCommands(cli: CAC) {
  cli
    .command('npmlist', '查看神岛 npm 包列表')
    .alias('nl')
    .action(async () => {
      const actualOrg = '@dao3fun';

      console.log(chalk.cyan(`正在从 npm 搜索组织 ${actualOrg} 下的包...`));

      try {
        const packages = await searchNpmPackages(actualOrg);

        if (!packages.length) {
          console.log(chalk.yellow('未找到任何包。'));
          return;
        }

        console.log(chalk.green(`共找到 ${packages.length} 个包：\n`));

        packages.forEach((pkg, index) => {
          const indexLabel = chalk.magenta(`${index + 1}.`);
          const publisherLabel = chalk.gray(`[@${pkg.publisher}]`);
          const fullName = pkg.name;
          const shortNamePlain = fullName.replace(/^@dao3fun\//, '');
          const pkgUrl = `https://www.npmjs.com/package/${encodeURIComponent(
            fullName
          )}`;
          const shortName = terminalLink(
            chalk.bold.cyan(shortNamePlain),
            pkgUrl
          );
          const versionLabel = chalk.green(pkg.version); // 版本用绿色
          const dateStr = pkg.date
            ? chalk.gray(` (${pkg.date.toISOString().slice(0, 10)})`)
            : '';

          const desc =
            pkg.description && pkg.description.trim().length > 0
              ? chalk.dim(pkg.description) // 简介用浅色
              : chalk.dim('(暂无简介)');

          console.log(
            `${indexLabel} ${shortName}@${versionLabel}  ${publisherLabel}${dateStr}\n` +
              `${desc}\n`
          );
        });

        console.log('\n你可以使用如下命令在当前工程中安装某个包：');
        console.log(
          chalk.gray('  apc install <包名>            # 安装到 dependencies')
        );
        console.log(
          chalk.gray('  apc install <包名> -D        # 安装到 devDependencies')
        );
        console.log(
          chalk.gray('  apc install <包名> -p pnpm   # 使用 pnpm 安装')
        );
        console.log(chalk.gray('  apc uninstall <包名>        # 卸载包'));
      } catch (err) {
        console.error(
          chalk.red('获取 npm 包数据失败:'),
          err instanceof Error ? err.message : err
        );
        process.exit(1);
      }
    });

  cli
    .command('install [pkg]', '在当前工程中安装神岛组织下的 npm 包')
    .alias('in')
    .option('-D, --dev', '安装为 devDependencies')
    .option('-p [p]', '包管理器（npm|pnpm|yarn|bun），默认 npm')
    .action(
      async (
        pkg: string | undefined,
        options: {
          dev?: boolean;
          p?: string;
        }
      ) => {
        if (!pkg) {
          console.error(chalk.red('✖ 缺少必须参数：<pkg> (包名)'));
          console.log('用法示例：');
          console.log(
            chalk.gray('  apc install react            # 安装 @dao3fun/react')
          );
          console.log(
            chalk.gray('  apc install react -D        # 安装为 devDependencies')
          );
          console.log(
            chalk.gray('  apc install react -p pnpm   # 使用 pnpm 安装')
          );
          process.exit(1);
        }

        const p = (options.p || 'npm').toLowerCase();
        const isDev = Boolean(options.dev);

        const orgScope = '@dao3fun/';
        const fullPkg = pkg.startsWith(orgScope) ? pkg : `${orgScope}${pkg}`;

        const installCmd =
          p === 'pnpm' || p === 'yarn' || p === 'bun' ? p : 'npm';

        let installArgs: string[] = [];

        if (installCmd === 'yarn') {
          installArgs = ['add', fullPkg];
          if (isDev) {
            installArgs.push('-D');
          }
        } else if (installCmd === 'pnpm') {
          installArgs = ['add', fullPkg];
          if (isDev) {
            installArgs.push('-D');
          }
        } else if (installCmd === 'bun') {
          installArgs = ['add', fullPkg];
          if (isDev) {
            installArgs.push('-D');
          }
        } else {
          installArgs = ['install', fullPkg];
          if (isDev) {
            installArgs.push('-D');
          }
        }

        console.log(
          chalk.blue(
            `➜ 将在当前目录 (${chalk.gray(
              process.cwd()
            )}) 使用 ${chalk.cyan(installCmd)} 安装 ${chalk.bold(fullPkg)} ${
              isDev
                ? chalk.dim('(devDependencies)')
                : chalk.dim('(dependencies)')
            }...`
          )
        );

        const codeInstall = await runCmdAsync(installCmd, installArgs);
        if (codeInstall !== 0) {
          console.error(chalk.red('✖ 安装失败。'));
          process.exit(codeInstall);
        }

        console.log(chalk.green('✔ 安装完成。'));
      }
    );

  cli
    .command('uninstall [pkg]', '在当前工程中卸载神岛组织下的 npm 包')
    .alias('un')
    .option('-p [p]', '包管理器（npm|pnpm|yarn|bun），默认 npm')
    .action(
      async (
        pkg: string | undefined,
        options: {
          p?: string;
        }
      ) => {
        if (!pkg) {
          console.error(chalk.red('✖ 缺少必须参数：<pkg> (包名)'));
          console.log('用法示例：');
          console.log(
            chalk.gray('  apc uninstall react          # 卸载 @dao3fun/react')
          );
          console.log(
            chalk.gray('  apc uninstall react -p pnpm # 使用 pnpm 卸载')
          );
          process.exit(1);
        }

        const p = (options.p || 'npm').toLowerCase();

        const orgScope = '@dao3fun/';
        const fullPkg = pkg.startsWith(orgScope) ? pkg : `${orgScope}${pkg}`;

        const uninstallCmd =
          p === 'pnpm' || p === 'yarn' || p === 'bun' ? p : 'npm';

        let uninstallArgs: string[] = [];

        if (uninstallCmd === 'yarn') {
          uninstallArgs = ['remove', fullPkg];
        } else if (uninstallCmd === 'pnpm') {
          uninstallArgs = ['remove', fullPkg];
        } else if (uninstallCmd === 'bun') {
          uninstallArgs = ['remove', fullPkg];
        } else {
          uninstallArgs = ['uninstall', fullPkg];
        }

        console.log(
          chalk.blue(
            `➜ 将在当前目录 (${chalk.gray(
              process.cwd()
            )}) 使用 ${chalk.cyan(uninstallCmd)} 卸载 ${chalk.bold(fullPkg)}...`
          )
        );

        const codeUninstall = await runCmdAsync(uninstallCmd, uninstallArgs);
        if (codeUninstall !== 0) {
          console.error(chalk.red('✖ 卸载失败。'));
          process.exit(codeUninstall);
        }

        console.log(chalk.green('✔ 卸载完成。'));
      }
    );
}
