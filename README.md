# ArenaPro Vite Toolkit

这是 ArenaPro 使用的 Vite 工程模板与脚手架仓库，用来快速创建基于 Vite 的前端项目。

## 目录结构

- `client/`：客户端应用源码
- `server/`：服务端应用源码
- `shares/`：前后端共享代码
- `i18n/`：多语言配置与资源

## 本地使用

推荐通过 npm/npx 使用脚手架来创建新项目：

```bash
npx create-arena-vite-project my-app
```

创建完成后：

```bash
cd my-app
npm install
npm run dev
```

即可启动开发服务器。

## 开发说明

- 使用 TypeScript + ESLint + Prettier 作为基础规范
- ESLint 配置在 `eslint.config.mjs` 中
- Vite 配置在 `vite.config.ts` 中

根据你的实际业务可以在此基础上自由扩展。
