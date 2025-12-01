# ArenaPro Vite Toolkit

ArenaPro 的 Vite 模板与脚手架，用于快速创建 Vite 前端项目。

文档：https://docs.dao3.fun/arenapro/zh/vite/guide/

## 目录结构

- `client/`：客户端应用源码
- `server/`：服务端应用源码
- `shares/`：前后端共享代码
- `i18n/`：多语言配置与资源

## 本地使用

使用 npm/npx 创建新项目：

```bash
npx create-arena-vite-project my-app
```

```bash
cd my-app
npm install
npm run dev
```

即启动开发服务器。

## 开发说明

- TypeScript + ESLint + Prettier 作为基础规范
- ESLint 配置：`eslint.config.mjs`
- Vite 配置：`vite.config.ts`

按业务需要自由扩展。
