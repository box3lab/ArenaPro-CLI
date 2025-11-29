import type { LibraryFormats } from 'vite';
import { defineConfig, loadEnv } from 'vite';
import path, { dirname } from 'path';
import dao3cfg from './dao3.config.json';
import { arenaProScript, getBundleConfig } from 'vite-plugin-arenapro-script';
import checker from 'vite-plugin-checker';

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
      (env.VITE_MODE === 'debug' || mode === 'production') &&
        checker({
          typescript: {
            tsconfigPath:
              buildTarget === 'client'
                ? 'client/tsconfig.json'
                : 'server/tsconfig.json',
          },
          eslint: {
            lintCommand:
              buildTarget === 'client'
                ? 'eslint "client/src/**/*.{ts,tsx,js,cjs,mjs,jsx}"'
                : 'eslint "server/src/**/*.{ts,tsx,js,cjs,mjs,jsx}"',
          },
        }),
      env.VITE_MODE !== 'debug' &&
        shouldUpload &&
        arenaProScript({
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
      emptyOutDir: true,
      minify: mode === 'development' ? false : 'esbuild',
      sourcemap: env.VITE_MODE === 'debug',
      target: jsTarget,
      rollupOptions: {
        external: [],
        output: {
          chunkFileNames: `[name].${buildTarget}.chunk.js`,
        },
      },
    },
  };
});
