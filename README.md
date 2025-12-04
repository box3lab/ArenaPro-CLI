# ArenaPro Vite Toolkit

ArenaPro 的 Vite 模板与脚手架，用于快速创建 Vite 前端项目。

文档：https://docs.dao3.fun/arenapro/zh/vite/guide/

## 目录结构

- `client/`：客户端应用源码
- `server/`：服务端应用源码
- `shares/`：前后端共享代码
- `i18n/`：多语言配置与资源

即启动开发服务器。

## 开发说明

- TypeScript + ESLint + Prettier 作为基础规范
- ESLint 配置：`eslint.config.mjs`
- Vite 配置：`vite.config.ts`

按业务需要自由扩展。

**推荐地图开发流程**：

1. `apc login` / `apc login --env`：完成神岛账户授权
2. `apc list`：查看当前账号下的扩展地图
3. `apc set <地图ID>`：将目标地图信息写入当前工程的 env
4. `apc preview` / `apc preview play`：在浏览器中打开创作页面
5. `apc resource`：从地图中同步 API / 资源 / UI 到本地
6. `apc dev`：启动开发构建并联调
