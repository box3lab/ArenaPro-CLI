import type { LibraryFormats } from 'vite';
import { defineConfig, loadEnv } from 'vite';
import path, { dirname } from 'path';
import dao3cfg from './dao3.config.json';
import {
  ArenaProScriptPlugin,
  getBundleConfig,
} from '@box3lab/arenapro-script-vite';

const __dirname = dirname(__filename);

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const {
    buildTarget,
    name,
    shouldUpload,
    mapId,
    ua,
    auth,
    entry,
    outDir,
    format,
    jsTarget,
  } = getBundleConfig(dao3cfg, env);

  return {
    plugins: [
      shouldUpload
        ? ArenaProScriptPlugin({
            outDir: path.resolve(__dirname, outDir),
            target: buildTarget,
            ua,
            auth,
            mapId,
            name,
          })
        : undefined,
    ],
    resolve: {
      alias: {
        '@src': path.resolve(
          __dirname,
          buildTarget === 'client' ? 'client' : 'server',
          'src'
        ),
        '@shares': path.resolve(__dirname, 'shares'),
        '@server': path.resolve(__dirname, 'server'),
        '@client': path.resolve(__dirname, 'client'),
        '@root': path.resolve(__dirname, '.'),
      },
    },
    build: {
      lib: {
        entry: path.resolve(__dirname, entry),
        formats: [format as LibraryFormats],
        fileName: () => `${name}.${buildTarget}.js`,
      },
      outDir,
      emptyOutDir: false,
      minify: mode === 'development' ? false : 'esbuild',
      target: jsTarget,
      rollupOptions: { external: [] },
    },
  };
});
