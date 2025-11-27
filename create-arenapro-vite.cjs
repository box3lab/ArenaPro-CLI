#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// 模板复制时需要忽略的文件/目录（包内部用，不会复制到目标项目）
const INTERNAL_IGNORE = new Set([
  'node_modules',
  '.git',
  '.turbo',
  '.idea',
  '.DS_Store',
  'dist',
  'coverage',
  'create-arenapro-vite.cjs',
  'npm-debug.log',
  // 仓库内部工具与源码
  'src',
  '.husky',
  '.vscode',
  'npx',
  'README.md',
]);

// 需要从模板中复制的根目录
const TEMPLATE_DIRS = ['client', 'server', 'shares', 'i18n'];

// 需要从模板中复制的根文件
const TEMPLATE_FILES = [
  'package.json',
  'tsconfig.base.json',
  'vite.config.ts',
  'env.d.ts',
  'dao3.config.json',
  '.env.example',
  '.gitignore',
];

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

  ensureDir(destDir);

  const entries = fs.readdirSync(srcDir, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (INTERNAL_IGNORE.has(entry.name)) {
      continue;
    }

    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function copyTemplate(templateRoot, targetDir) {
  // 复制目录
  TEMPLATE_DIRS.forEach((dirName) => {
    const srcDir = path.join(templateRoot, dirName);
    const destDir = path.join(targetDir, dirName);
    copyDirRecursive(srcDir, destDir);
  });

  // 复制根文件
  TEMPLATE_FILES.forEach((fileName) => {
    const srcFile = path.join(templateRoot, fileName);
    const destFile = path.join(targetDir, fileName);

    if (fs.existsSync(srcFile) && fs.statSync(srcFile).isFile()) {
      ensureDir(path.dirname(destFile));
      fs.copyFileSync(srcFile, destFile);
    }
  });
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

    fs.writeFileSync(
      targetPkgPath,
      `${JSON.stringify(pkg, null, 2)}\n`,
      'utf8'
    );
  } catch (err) {
    console.warn('调整目标 package.json 失败：', err);
  }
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

  console.log(`\n创建 ArenaPro Vite 项目：${projectName}`);
  console.log(`模板路径：${templateRoot}`);
  console.log(`目标路径：${targetDir}\n`);

  copyTemplate(templateRoot, targetDir);
  adjustPackageJson(targetDir, projectName);

  console.log('✅ 项目创建完成！');
  console.log(`\n接下来你可以执行：\n`);
  console.log(`  cd ${projectName}`);
  console.log('  npm install');
  console.log('  npm run dev');
  console.log();
}

main();
