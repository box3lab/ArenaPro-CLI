import axios from 'axios';
import process from 'node:process';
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
          const pkgUrl = `https://www.npmjs.com/package/${encodeURIComponent(
            fullName
          )}`;
          const shortName = terminalLink(chalk.bold.cyan(fullName), pkgUrl);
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
          chalk.gray('  npm install <包名>            # 安装到 dependencies')
        );
        console.log(
          chalk.gray('  npm install <包名> -D        # 安装到 devDependencies')
        );
        console.log(chalk.gray('  npm uninstall <包名>        # 卸载包'));
      } catch (err) {
        console.error(
          chalk.red('获取 npm 包数据失败:'),
          err instanceof Error ? err.message : err
        );
        process.exit(1);
      }
    });
}
