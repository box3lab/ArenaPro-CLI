interface ProcessEnv {
  /**
   * 神岛账户 Token（Authorization 头）
   */
  readonly VITE_DAO3_AUTH: string;

  /**
   * 客户端 UA 标识，用于请求头 X-Dao-Ua / user-agent
   */
  readonly VITE_DAO3_UA: string;

  /**
   * 当前要构建 / 上传的 bundle 名，对应 dao3.config.json -> bundles 的 key
   */
  readonly VITE_CURRENT_FILE: string;

  /**
   * 是否在构建后自动上传脚本，字符串形式的布尔值："true" | "false"
   */
  readonly VITE_UPDATE_FILE: string;
}

interface ImportMeta {
  /**
   * 环境变量类型定义。
   * 注意：环境变量读取始终是字符串类型，如果需要其他类型，需要在代码中进行转换。
   */
  readonly env: ProcessEnv;
}
