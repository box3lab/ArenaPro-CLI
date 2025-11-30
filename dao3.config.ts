import type { IDao3Config } from 'vite-plugin-arenapro-script';

export default {
  bundles: {
    bundle: {
      client: { entry: 'App.ts' },
      server: { entry: 'App.ts' },
      map: {
        id: '',
        playHash: '',
        enable: false,
      },
    },
  },
  uiIndexPrefix: '',
  map: {
    id: '',
    playHash: '',
  },
} as IDao3Config;
