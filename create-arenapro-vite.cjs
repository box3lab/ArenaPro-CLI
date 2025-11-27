#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

function resolveTemplateRoot() {
  // 当前包根目录即模板根目录
  return path.resolve(__dirname);
}

function matchIgnore(name, fullPath, patterns) {
  return patterns.some((p) => {
    if (p === name) {
      return true;
    }
    return fullPath.includes(p);
  });
}

function copyDir(src, dest, options = {}) {
  const { ignore = [] } = options;

  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (matchIgnore(entry.name, srcPath, ignore)) {
      continue;
    }

    if (entry.isDirectory()) {
      copyDir(srcPath, destPath, options);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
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

  const ignore = [
    'node_modules',
    '.git',
    '.turbo',
    '.idea',
    '.DS_Store',
    'dist',
    'coverage',
    'create-arenapro-vite.cjs',
    'npm-debug.log',
    projectName,
  ];

  console.log(`\n创建 ArenaPro Vite 项目：${projectName}`);
  console.log(`模板路径：${templateRoot}`);
  console.log(`目标路径：${targetDir}\n`);

  copyDir(templateRoot, targetDir, { ignore });

  // 调整目标项目的 package.json：移除 bin 字段，并将 name 改为项目名
  const targetPkgPath = path.join(targetDir, 'package.json');
  if (fs.existsSync(targetPkgPath)) {
    try {
      const raw = fs.readFileSync(targetPkgPath, 'utf8');
      const pkg = JSON.parse(raw);
      pkg.name = projectName;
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

  console.log('✅ 项目创建完成！');
  console.log(`\n接下来你可以执行：\n`);
  console.log(`  cd ${projectName}`);
  console.log('  npm install');
  console.log('  npm run dev');
  console.log();
}

main();
