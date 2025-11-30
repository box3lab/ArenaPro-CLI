import type { IDao3Config } from 'vite-plugin-arenapro-script';
import { defineConfig, loadEnv } from 'vite';
import path, { dirname } from 'path';
import dao3cfg from './dao3.config';
import {
  ArenaSyncResourcesAll,
  ArenaUpdateScript,
} from 'vite-plugin-arenapro-script';
import checker from 'vite-plugin-checker';

const __dirname = dirname(__filename);

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const buildTarget =
    (env.VITE_BUILD_TARGET as 'client' | 'server') || 'server';
  const name = env.VITE_CURRENT_FILE;
  const shouldUpload = env.VITE_UPDATE_FILE === 'true';

  const proj = dao3cfg as IDao3Config;
  const { bundles, map, uiIndexPrefix } = proj;

  const bundle = bundles[name];
  if (!bundle) {
    throw new Error(`未在 dao3.config.json 里的 bundles 中找到配置: ${name}`);
  }

  const side = bundle[buildTarget];
  const isClient = buildTarget === 'client';
  const srcRoot = isClient ? 'client' : 'server';
  const outDir = isClient ? 'dist/client' : 'dist/server';
  const isDebug = env.VITE_MODE === 'debug';
  const mapId = Number(bundle.map?.enable ? bundle.map.id : map.id);
  const ua = env.VITE_DAO3_UA;
  const auth = env.VITE_DAO3_AUTH;

  return {
    plugins: [
      mode === 'resources' &&
        ArenaSyncResourcesAll({
          mapId,
          dir: __dirname,
          ua,
          auth,
          uiIndexPrefix,
        }),
      (isDebug || mode === 'production') &&
        checker({
          typescript: {
            tsconfigPath: `${srcRoot}/tsconfig.json`,
          },
          eslint: {
            lintCommand: `eslint "${srcRoot}/src/**/*.{ts,tsx,js,cjs,mjs,jsx}"`,
          },
        }),
      mode !== 'resources' &&
        !isDebug &&
        shouldUpload &&
        ArenaUpdateScript({
          outDir,
          target: buildTarget,
          ua,
          auth,
          mapId,
          name,
        }),
    ],
    resolve: {
      alias: {
        '@src': path.resolve(__dirname, srcRoot, 'src'),
        '@shares': path.resolve(__dirname, 'shares'),
        '@server': path.resolve(__dirname, 'server'),
        '@client': path.resolve(__dirname, 'client'),
        '@root': path.resolve(__dirname, '.'),
      },
    },
    build: {
      lib: {
        entry: path.resolve(`${srcRoot}/src/`, side.entry),
        formats: [isClient ? 'es' : 'cjs'],
        fileName: () => `${name}.${buildTarget}.js`,
      },
      outDir,
      emptyOutDir: true,
      minify: mode === 'development' ? false : 'esbuild',
      sourcemap: isDebug,
      target: isClient ? 'esnext' : 'node16',
      rollupOptions: {
        external: [],
        output: {
          chunkFileNames: `[name].${buildTarget}.chunk.js`,
        },
      },
    },
  };
});
