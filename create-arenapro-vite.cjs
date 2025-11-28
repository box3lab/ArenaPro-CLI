#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// 模板复制时需要忽略的文件/目录（包内部用，不会复制到目标项目）
// 其余的目录与文件一律按层级递归复制
const INTERNAL_IGNORE = new Set([
  'node_modules',
  '.git',
  '.turbo',
  '.idea',
  '.DS_Store',
  'dist',
  'coverage',
  'npm-debug.log',
  'create-arenapro-vite.cjs',
  'pnpm-lock.yaml',
  '.husky',
]);

// 当前一次执行时的目标目录，用于避免把历史生成结果再次当作模板复制
let CURRENT_TARGET_DIR = '';

function resolveTemplateRoot() {
  // 当前包根目录即模板根目录
  return path.resolve(__dirname);
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function copyDirRecursive(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) {
    return;
  }

  // 避免把已经生成过的目标目录当成模板再次复制，造成无限嵌套
  if (CURRENT_TARGET_DIR && srcDir.startsWith(CURRENT_TARGET_DIR)) {
    return;
  }

  ensureDir(destDir);

  const entries = fs.readdirSync(srcDir, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (INTERNAL_IGNORE.has(entry.name)) {
      continue;
    }

    // 同样避免进入目标目录下的任何内容
    if (CURRENT_TARGET_DIR && srcPath.startsWith(CURRENT_TARGET_DIR)) {
      continue;
    }

    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function adjustPackageJson(targetDir, projectName) {
  const targetPkgPath = path.join(targetDir, 'package.json');
  if (!fs.existsSync(targetPkgPath)) {
    return;
  }

  try {
    const raw = fs.readFileSync(targetPkgPath, 'utf8');
    const pkg = JSON.parse(raw);
    pkg.name = projectName;

    // 生成的项目不再作为 CLI 包发布，移除 bin 字段
    if (pkg.bin) {
      delete pkg.bin;
    }

    // 为生成的项目补充 npm 包导出配置，暴露 dist 下的 client/server bundle
    pkg.exports = {
      '.': {
        import: './dist/server/bundle.server.js',
      },
      './client': {
        import: './dist/client/bundle.client.js',
      },
      './server': {
        import: './dist/server/bundle.server.js',
      },
    };

    pkg.files = ['dist/**/*'];

    fs.writeFileSync(
      targetPkgPath,
      `${JSON.stringify(pkg, null, 2)}\n`,
      'utf8'
    );
  } catch (err) {
    console.warn('调整目标 package.json 失败：', err);
  }
}

function writeGitignore(targetDir) {
  const gitignorePath = path.join(targetDir, '.gitignore');
  const content = [
    'node_modules/',
    '**/.log/',
    '**/dist/',
    '.env',
    '.env.*',
    '!.env.example',
    '**/GameAPI.d.ts',
    '**/ClientAPI.d.ts',
    '**/GameAssets.d.ts',
    'client/UiIndex/screens',
    'client/UiIndex/*.ts',
    '.DS_Store',
    '*.tmp',
    '*.swp',
    '',
  ].join('\n');

  fs.writeFileSync(gitignorePath, content, 'utf8');
}

function main() {
  const args = process.argv.slice(2);
  const projectName = args[0] || 'arenapro-vite-app';
  const cwd = process.cwd();
  const targetDir = path.resolve(cwd, projectName);

  if (fs.existsSync(targetDir)) {
    console.error(
      `\n目录已存在：${projectName}\n请换一个名字，或先删除该目录。\n`
    );
    process.exit(1);
  }

  const templateRoot = resolveTemplateRoot();
  CURRENT_TARGET_DIR = targetDir;

  console.log(`\n创建 ArenaPro Vite 项目：${projectName}`);
  console.log(`模板路径：${templateRoot}`);
  console.log(`目标路径：${targetDir}\n`);

  copyDirRecursive(templateRoot, targetDir);
  adjustPackageJson(targetDir, projectName);
  writeGitignore(targetDir);

  console.log('✅ 项目创建完成！');
  console.log(`\n接下来你可以执行：\n`);
  console.log(`  cd ${projectName}`);
  console.log('  npm install');
  console.log('  npm run dev');
  console.log();
}

main();
