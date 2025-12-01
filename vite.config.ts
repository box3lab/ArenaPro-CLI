import type { IDao3Config } from 'vite-plugin-arenapro-script';
import type { PluginOption } from 'vite';
import { defineConfig, loadEnv } from 'vite';
import path, { dirname } from 'path';
import dao3cfg from './dao3.config';
import {
  ArenaAuth,
  ArenaSyncResourcesAll,
  ArenaUpdateScript,
} from 'vite-plugin-arenapro-script';
import checker from 'vite-plugin-checker';

const __dirname = dirname(__filename);

export default defineConfig(({ mode }) => {
  // 读取当前 mode 对应的环境变量
  const env = loadEnv(mode, process.cwd());
  const buildTarget =
    (env.VITE_BUILD_TARGET as 'client' | 'server') || 'server';
  const shouldUpload = env.VITE_UPDATE_FILE === 'true';
  const currentBundleName = env.VITE_CURRENT_FILE;

  // Arena 项目级配置（bundle 列表、地图信息等）
  const proj = dao3cfg as IDao3Config;
  const { bundles, map, uiIndexPrefix } = proj;
  const isClient = buildTarget === 'client';
  const srcRoot = isClient ? 'client' : 'server';
  const outDir = isClient ? 'dist/client' : 'dist/server';
  const mapId = Number(map.id);
  const ua = env.VITE_DAO3_UA;
  const auth = env.VITE_DAO3_AUTH;

  // 根据 mode 计算本次构建需要启用的功能
  const isAuthMode = mode === 'auth';
  const isResourcesMode = mode === 'resources';
  const isDebugMode = mode === 'debug';
  const isLintMode = mode === 'debug' || mode === 'production';
  const isUploadMode = shouldUpload && !isResourcesMode && !isDebugMode;

  // 从 bundles 生成 rollup 多入口配置
  const inputEntries: Record<string, string> = {};

  for (const [bundleName, bundle] of Object.entries(bundles)) {
    if (currentBundleName && bundleName !== currentBundleName) {
      continue;
    }
    if (bundle.enable === false) {
      continue;
    }

    const side = bundle[buildTarget];
    if (!side?.entry) {
      continue;
    }

    inputEntries[bundleName] = path.resolve(`${srcRoot}/src/`, side.entry);
  }

  // 根据当前模式动态组装 Vite 插件
  const plugins: PluginOption[] = [];

  if (isLintMode) {
    plugins.push(
      checker({
        typescript: {
          tsconfigPath: `${srcRoot}/tsconfig.json`,
        },
        eslint: {
          lintCommand: `eslint "${srcRoot}/src/**/*.{ts,tsx,js,cjs,mjs,jsx}"`,
        },
      })
    );
  }

  if (isAuthMode) {
    plugins.push(
      ArenaAuth({
        fileName: '.env',
      })
    );
  }

  if (isResourcesMode) {
    plugins.push(
      ArenaSyncResourcesAll({
        mapId,
        dir: __dirname,
        ua,
        auth,
        uiIndexPrefix,
      })
    );
  }

  if (isUploadMode) {
    plugins.push(
      ArenaUpdateScript({
        outDir,
        target: buildTarget,
        ua,
        auth,
        mapId,
        name: 'multi',
      })
    );
  }

  return {
    plugins,
    resolve: {
      // 常用路径别名，方便在 client/server 里互相复用代码
      alias: {
        '@src': path.resolve(__dirname, srcRoot, 'src'),
        '@shares': path.resolve(__dirname, 'shares'),
        '@server': path.resolve(__dirname, 'server'),
        '@client': path.resolve(__dirname, 'client'),
        '@root': path.resolve(__dirname, '.'),
      },
    },
    build: {
      // 根据当前目标（client/server）输出到不同目录
      outDir,
      emptyOutDir: true,
      minify: mode === 'debug' || mode === 'development' ? false : 'esbuild',
      sourcemap: mode === 'debug',
      target: isClient ? 'esnext' : 'node16',
      rollupOptions: {
        input: inputEntries,
        external: [],
        output: {
          entryFileNames: `[name].${buildTarget}.js`,
          chunkFileNames: `[name].${buildTarget}.chunk.js`,
        },
      },
    },
  };
});
