import axios from 'axios';
import { DAO3_API_BASE, STATIC_URL, type IDao3Response } from './config.js';
import chalk from 'chalk';
import path from 'node:path';
import fsp from 'node:fs/promises';
import fs from 'node:fs';
import { generateUiIndex } from './generateUiIndex.js';

async function withTiming<T>(label: string, fn: () => Promise<T>): Promise<T> {
  console.time(label);
  try {
    return await fn();
  } finally {
    console.timeEnd(label);
  }
}

export async function get<T>(prop: {
  url: string;
  auth?: string;
  ua?: string;
}): Promise<IDao3Response<T> | undefined> {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: prop.auth,
    'User-Agent': prop.ua,
    'X-Dao-Ua': prop.ua,
  };
  const { data } = await axios.get<IDao3Response<T>>(prop.url, {
    headers: headers,
  });
  if (data) {
    return data;
  }
  return;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Item {
  modelName: any;
  name: string;
  size: number;
  previewImage: string;
}

export async function getModelResources(
  mapId: number,
  ua: string,
  auth: string
) {
  return withTiming(chalk.green(`同步「Model」资源耗时`), async () => {
    let offset = 0;
    let totalCount = 0;
    const modelAssets: Record<string, any> = {};

    do {
      const response = await get<{ rows: Item[]; count: number }>({
        url: `${DAO3_API_BASE}models/v2?modelType=2&creativeMode=1&mapId=${mapId.toString()}&limit=100&containerMode=edit&offset=${offset}`,
        ua,
        auth,
      });

      if (!response || response.code !== 200) {
        console.log(
          chalk.red(`同步Arena资源「Model」失败：${JSON.stringify(response)}`)
        );
        return null;
      }

      for (const value of Object.values<Item>(response.data.rows)) {
        modelAssets[`mesh/${value.modelName}.vb`] = {};
      }

      totalCount = response.data.count;
      offset += totalCount >= 100 ? 100 : totalCount;
      console.log(
        chalk.blue(
          `同步「Model」进度：${offset.toString()}/${totalCount.toString()}`
        )
      );
    } while (offset < totalCount);

    return modelAssets;
  });
}

export async function getProductResources(
  mapId: number,
  ua: string,
  auth: string
) {
  return withTiming(chalk.green(`同步「Product」资源耗时`), async () => {
    const response = await get<Record<string, any>>({
      url: `${DAO3_API_BASE}product/creator/${mapId}`,
      ua,
      auth,
    });

    if (!response || response.code !== 200) {
      console.log(
        chalk.red(`同步Arena资源「Product」失败：${JSON.stringify(response)}`)
      );
      return null;
    }

    return response.data;
  });
}

export async function getGroupProject(mapId: number, ua: string, auth: string) {
  return withTiming(chalk.green(`同步「GroupProject」资源耗时`), async () => {
    const response = await get<Record<string, any>>({
      url: `${DAO3_API_BASE}engine/map-group-project?mapId=${mapId}&mode=edit`,
      ua,
      auth,
    });

    if (!response || response.code !== 200) {
      console.log(
        chalk.red(
          `同步Arena资源「GroupProject」失败：${JSON.stringify(
            response
          )}，暂停同步图片/UI/音频资源`
        )
      );
      return;
    }

    return response;
  });
}

export async function getResourceTree(
  response: Record<string, any>,
  assetType: 'audioAssets' | 'pictureAssets' | 'uiTree'
) {
  return withTiming(chalk.green(`同步「${assetType}」资源耗时`), async () => {
    const resourceResponse = await get<Record<string, any>>({
      url: `${STATIC_URL}${response.data[assetType]}`,
    });
    if (!resourceResponse) {
      console.log(
        chalk.red(
          `同步Arena资源「${assetType}」失败：${JSON.stringify(
            resourceResponse
          )}`
        )
      );
      return null;
    }

    return resourceResponse;
  });
}

/**
 * UI 树遍历与路径收集工具
 *
 * 提供：
 * - generateUiPaths：从某个节点开始递归生成 UI 元素路径集合
 * - collectUiTraversalData：从整棵 UI 树中收集屏幕名称与元素路径
 */

export function generateUiPaths(
  uiData: Record<string, any>,
  nodeId: string,
  currentPath: string,
  paths: Set<string>
) {
  // 取当前节点
  const node = uiData[nodeId];
  if (!node) {
    return;
  }

  // 生成新的路径串（父路径/当前名称），并加入结果集合
  const newPath = currentPath ? `${currentPath}/${node.name}` : node.name;
  paths.add(newPath);

  // 递归遍历子节点
  if (node.childrenIds) {
    for (const childId of node.childrenIds) {
      generateUiPaths(uiData, childId, newPath, paths);
    }
  }
}

/**
 * 从 UI 树中收集信息：
 * - screenNames：根下一级（屏幕）节点名称列表
 * - elementPaths：所有包含“/”的元素路径（即非屏幕层级的节点路径）
 */
export function collectUiTraversalData(uiTree: Record<string, any>) {
  // 存放所有路径（含屏幕名）
  const allPaths = new Set<string>();
  const screenNames: string[] = [];

  // 找到根节点（parentId 为空字符串）
  const root = Object.values(uiTree).find((v: any) => v.parentId === '');
  if (root) {
    // 根节点的直接子节点视为“屏幕”，并从每个屏幕向下递归生成路径
    for (const childId of (root as any).childrenIds || []) {
      const screenNode = (uiTree as any)[childId];
      if (screenNode) {
        screenNames.push(screenNode.name);
      }
      generateUiPaths(uiTree, childId, '', allPaths);
    }
  }

  // 只保留包含“/”的路径，过滤掉仅有屏幕名的顶层路径
  const elementPaths = Array.from(allPaths).filter((p) => p.includes('/'));
  return { screenNames, elementPaths };
}

function processResources(
  resources: Record<string, any> | null,
  dtsString: string,
  resourceType: string,
  resourceTypeEn: string,
  mapId: number
): string {
  let result = `${dtsString}

/**
 * @description [ID:${mapId}]地图${resourceType}资源
 * 共 ${Object.keys(resources!).length} 个资源
 */
type Game${resourceTypeEn}Assets = `;

  if (resources && Object.keys(resources).length > 0) {
    for (const key of Object.keys(resources)) {
      result += `'${key.replace(/'/g, "\\'")}' | `;
    }
    result = `${result.substring(0, result.length - 2)};`;
  } else {
    result += 'never;';
  }

  return result;
}

function formatTime() {
  return new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'full',
    timeStyle: 'long',
  }).format(new Date());
}

export function buildGameAssetsDts(
  prop: {
    audioAsset: Record<string, any> | null;
    pictureAssets: Record<string, any> | null;
    modelAssets: Record<string, any> | null;
    uiTree: Record<string, any> | null;
    productMapList: Record<string, any> | null;
  },
  mapId: number
): string {
  let configDts = `// 可在命令行执行【apc resource】重新同步资源
// 生成时间: ${formatTime()}`;

  configDts = processResources(
    prop.audioAsset,
    configDts,
    '音频',
    'Audio',
    mapId
  );
  configDts = processResources(
    prop.pictureAssets,
    configDts,
    '图片',
    'Picture',
    mapId
  );
  configDts = processResources(
    prop.modelAssets,
    configDts,
    '模型',
    'Model',
    mapId
  );

  if (prop.productMapList) {
    let productDts = `

/**
 * @description [ID:${mapId}]地图商城资源
 * 共 ${Object.keys(prop.productMapList!).length} 个资源
 */
type GameProductAssets = `;
    if (prop.productMapList && Object.keys(prop.productMapList).length > 0) {
      for (const [value] of Object.entries(prop.productMapList)) {
        productDts += `${(value as any).productId} | `;
      }
      productDts = `${productDts.substring(0, productDts.length - 2)};`;
    } else {
      productDts += 'never;';
    }
    configDts += productDts;
  }

  if (prop.uiTree) {
    const { screenNames, elementPaths } = collectUiTraversalData(prop.uiTree);

    let screenDts = `

/**
 * @description [ID:${mapId}]地图UI屏幕名称
 * 共 ${screenNames.length} 个资源
 */
type UiScreenName = `;
    if (screenNames.length > 0) {
      screenDts += `${screenNames.map((s: string) => `'${s}'`).join(' | ')};`;
    } else {
      screenDts += 'never;';
    }
    configDts += screenDts;

    let uiDts = `

/**
 * @description [ID:${mapId}]地图UI元素路径
 * 共 ${elementPaths.length} 个资源
 */
type UiNodePath = `;
    if (elementPaths.length > 0) {
      const sortedPaths = elementPaths.sort();
      uiDts += `${sortedPaths.map((p: string) => `'${p}'`).join(' | ')};`;
    } else {
      uiDts += 'never;';
    }
    configDts += uiDts;
  }

  return configDts;
}

async function writeFile(filePath: string, data: string): Promise<void> {
  return await fsp.writeFile(filePath, data);
}

export async function createDirAndWriteFile(
  filePath: string,
  data: string
): Promise<void> {
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  return await writeFile(filePath, data);
}

export async function transformDao3Resources(
  prop: {
    audioAsset: Record<string, any> | null;
    pictureAssets: Record<string, any> | null;
    modelAssets: Record<string, any> | null;
    uiTree: Record<string, any> | null;
    productMapList: Record<string, any> | null;
  },
  mapId: number,
  uiIndexPrefix: string,
  dir: string
) {
  const dtsFilePath = path.join(dir, 'shares', 'types', 'GameAssets.d.ts');
  const configDts = buildGameAssetsDts(prop, mapId);

  if (prop.uiTree) {
    await generateUiIndex(prop.uiTree, mapId, uiIndexPrefix, dir);
  }

  await createDirAndWriteFile(dtsFilePath, configDts);
}

export async function getDtsResources(
  serverDir: string,
  clientDir: string,
  typesDir: string,
  dir: string
) {
  await withTiming(chalk.green(`同步「GameAPI」资源耗时`), async () => {
    const urls = ['GameAPI.d.ts', 'ClientAPI.d.ts'];

    for (const fileName of urls) {
      const root = path.resolve(
        dir,
        fileName === 'GameAPI.d.ts' ? serverDir : clientDir,
        typesDir
      );
      if (!fs.existsSync(root)) {
        fs.mkdirSync(root, { recursive: true });
      }
      const url = `https://gitee.com/box3lab/arena_dts/raw/master/${fileName}`;

      const response = await axios.get<string>(url, {
        responseType: 'text',
      });
      const content = response.data;
      if (content) {
        const outPath = path.join(root, fileName);
        fs.writeFileSync(outPath, content, 'utf8');
      } else {
        console.log(chalk.red(`同步Arena资源「${fileName}」失败`));
      }
    }
  });
}

export async function syncResourcesAllCli(options: {
  typesDir?: string;
  serverDir?: string;
  clientDir?: string;
  dir: string;
  mapId?: number;
  ua?: string;
  auth?: string;
  uiIndexPrefix?: string;
  scope?: 'all' | 'api' | 'assets' | 'ui';
}) {
  const {
    typesDir = 'types',
    serverDir = 'server',
    clientDir = 'client',
    dir,
    mapId,
    ua,
    auth,
    uiIndexPrefix = '',
    scope = 'all',
  } = options;

  const label = chalk.bgGreen(`同步神岛地图资源「${mapId ?? '-'}」资源总耗时`);
  console.time(label);

  try {
    // 仅同步 GameAPI / ClientAPI.d.ts
    if (scope === 'all' || scope === 'api') {
      await getDtsResources(serverDir, clientDir, typesDir, dir);
    }

    // 仅在需要资产/UI 时才访问地图相关资源
    if (scope === 'all' || scope === 'assets' || scope === 'ui') {
      if (mapId && ua && auth) {
        const modelAssets = await getModelResources(mapId, ua, auth);
        const productMapList = await getProductResources(mapId, ua, auth);
        const response = await getGroupProject(mapId, ua, auth);

        if (response) {
          const audioAsset = await getResourceTree(response, 'audioAssets');
          const pictureAssets = await getResourceTree(
            response,
            'pictureAssets'
          );
          const uiTree = await getResourceTree(response, 'uiTree');

          await transformDao3Resources(
            {
              audioAsset,
              pictureAssets,
              modelAssets,
              uiTree,
              productMapList,
            },
            mapId,
            uiIndexPrefix,
            dir
          );
        }
      } else {
        console.log(
          chalk.red(
            '同步地图资源前（图片/UI/模型/音频/商品），需要填写神岛Token及UA以及地图ID'
          )
        );
      }
    }
  } finally {
    console.timeEnd(label);
  }
}
