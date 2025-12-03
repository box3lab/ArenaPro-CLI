## 命令一览

### `apc dev [target]`

开发构建（development），以 watch 模式持续编译：

```bash
apc dev           # 同时编译 client + server（默认）
apc dev client    # 只编译 client
apc dev server    # 只编译 server
```

参数说明：

- **target**：`all | client | server`，默认 `all`

### `apc build [target]`

正式构建（production）：

```bash
apc build         # 同时构建 client + server（默认）
apc build client  # 只构建 client
apc build server  # 只构建 server
```

参数说明：

- **target**：`all | client | server`，默认 `all`

### `apc debug [target]`

调试构建（debug），通常用于带更多调试信息的构建：

```bash
apc debug         # 同时构建 client + server（默认）
apc debug client  # 只构建 client
apc debug server  # 只构建 server
```

参数说明：

- **target**：`all | client | server`，默认 `all`

### `apc resource [mode]`

从神岛地图内同步资源（共享资源）：

```bash
apc resource               # 使用 .env 同步全部资源
apc resource dev           # 使用 .env.dev 同步
apc resource prod          # 使用 .env.prod 同步
apc resource -s assets  # 仅同步静态资源
apc resource -s ui      # 仅同步 UI 资源
apc resource -s api     # 仅同步 API 定义
```

参数说明：

- **mode**：可选，用于选择 `.env` 文件前缀，例如 `dev` 对应 `.env.dev`
- **-s, --scope**：`all | api | assets | ui`，默认 `all`

在 scope 为 `assets | ui | all` 时，会检查以下环境变量是否齐全：

- `VITE_DAO3_MAP_ID`
- `VITE_DAO3_UA`
- `VITE_DAO3_AUTH`

缺少时会提示先执行 `apc login` 完成授权。

### `apc create <name>`

创建 ArenaPro Vite 基础工程：

```bash
apc create my-project
apc create my-project -p pnpm
```

参数说明：

- **name**：必填，新工程目录名
- **-p**：包管理器，`npm | pnpm | yarn | bun`，默认 `npm`

命令会串行完成：

- 初始化脚手架工程（`npx create-arena-vite-project <name>`）
- 安装依赖
- 在新工程目录中执行一次 `apc build` 以验证构建是否正常

### `apc login [mode]`

从神岛授权账户信息，写入对应 `.env` 文件：

```bash
apc login        # 写入 .env
apc login dev    # 写入 .env.dev
apc login prod   # 写入 .env.prod
```

参数说明：

- **mode**：可选，指定要写入的 env 文件后缀

### `apc info [mode]`

查看当前工程的 ArenaPro 配置与环境状态：

```bash
apc info       # 使用 .env
apc info dev   # 使用 .env.dev
apc info prod  # 使用 .env.prod
```

功能包括：

- 显示当前工作目录
- 读取对应 env 文件并列出 `VITE_DAO3_MAP_ID`、`VITE_DAO3_UA`、`VITE_DAO3_AUTH`、`VITE_UI_INDEX_PREFIX` 的当前值

### `apc tsc [target]`

编译 TypeScript 并输出：

```bash
apc tsc          # 同时编译 client + server（默认）
apc tsc client   # 只编译 client（使用 client/tsconfig.json）
apc tsc server   # 只编译 server（使用 server/tsconfig.json）
```

参数说明：

- **target**：`all | client | server`，默认 `all`

### `apc tsc-check [target]`

仅进行 TypeScript 类型检查（不输出编译结果）：

```bash
apc tsc-check          # 同时检查 client + server（默认）
apc tsc-check client   # 只检查 client
apc tsc-check server   # 只检查 server
```

参数说明：

- **target**：`all | client | server`，默认 `all`
