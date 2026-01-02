import http from 'node:http';
import url from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
//@ts-ignore
import NodeRSA from 'node-rsa';
import { DAO3_BASE, openBrowser, upsertEnv } from './config.js';
import type { ParsedUrlQuery } from 'node:querystring';
import { NameConfig, saveGlobalConfig } from './env.js';
import chalk from 'chalk';

// 本地回调端口
const PORT = 25320;

// 登录回调地址
const redirectUrl = `http://localhost:${PORT}/auth/callback`;

// RSA 私钥
const RSA_PRIVATE_KEY = `
-----BEGIN PRIVATE KEY-----
MIICdgIBADANBgkqhkiG9w0BAQEFAASCAmAwggJcAgEAAoGBAL+H9qrHvV6w1tee
vzvfqpyXI/F+9F2tX+IYKe5zNkS/H7UK50L8NocajK/rGIgXw4gFqDi9qmMmK/Dn
oRhzxHByF4cNUbMqQX79QuIrEtREMX1wO0wxsPzdCo/8wcOCuyPb61/sWlAyxfwX
VIahLo4qT5EI2q8PYXhu2wuFEoVTAgMBAAECgYAVhuyciVKpf+rF1VvdGOiOLRan
IAPLO59ZRCoCWQSyeWDQ8mbHyp0+VieV5jCdqz4Y3bnolri96B5sNzyOCQT9BKaD
BeSGoz+65BsJRsgIxsRVudIJsqEYgkkeLwcloNPfGa2OJRG31rPessW4Hd1gphr5
yFrVCP9sux0zTe9C0QJBAOW2R/W2RBtAvuQLwNnLbbVPoeZbU3iZxh1Wz/ktt+lu
HNdmtQH529bfgCs+VMK/zDf07digDYTiGUtGmI6MsMcCQQDVcx8armQnUXHoNt+j
ZHh2p5efkdxXICQSkb56zwkHJExDiio7xquIvlQ14+jCpZT+HTIfCf8JMhZqEF5H
jNMVAkALecG6irJ4UhG3PscRmlIOvr2tzl4rJjN5f77ACgKoDLIwKJdeU+chouS6
RFDjscU3/mpragOC4fC1i/9PD8Q9AkBTT/fYBjF5V0TKioCH2fNa/NclpV0HdLgf
t1tNu/meHADYa9lIM6dIXGGqFycGsnKRLPwfOVueTzqIc5MZAlJxAkEAnqyvJoAe
xwbxPk13TrRDAN8qMmlAw1n0UFGva2MF13bW893Dhm2B4jov7gSHd8W/ZnF9qSOp
OskVmbVl2Bxn6Q==
-----END PRIVATE KEY-----
`;

let loginState: string | null = null;

// 写入全局配置或本地 .env（二选一）：
// - 未指定 envFile：写入全局配置
// - 指定 envFile：仅写入当前工程的 env 文件，不改动全局配置
function saveTokenToEnv(token: string, userAgent: string, envFile?: string) {
  // 1) 如有需要，可选写入当前工程的 env 文件（例如 .env 或 .env.dev）
  if (envFile) {
    try {
      const envPath = path.resolve(process.cwd(), envFile);
      let content = '';

      content = upsertEnv(envPath, content, 'VITE_DAO3_AUTH', String(token));
      content = upsertEnv(envPath, content, 'VITE_DAO3_UA', String(userAgent));

      fs.writeFileSync(envPath, content, 'utf8');
      console.log(
        chalk.green('✔ 授权信息已写入 ') +
          chalk.cyan(envFile) +
          chalk.green(' 中的 VITE_DAO3_AUTH / VITE_DAO3_UA')
      );
    } catch (error) {
      console.error(
        `${chalk.red('✖ 写入本地 env 文件失败，请手动更新：')} ${chalk.gray(
          String(error)
        )}`
      );
    }
    return;
  }

  // 2) 未指定 envFile 时，写入全局配置，方便全局 CLI 复用登录信息
  saveGlobalConfig(NameConfig.auth, {
    authToken: token,
    userAgent,
  });
}

function validateAuthParams(params: ParsedUrlQuery) {
  if (!params.access_token || params.error) {
    const errorMessage =
      typeof params.error === 'string' ? params.error : '缺失 access_token';

    return {
      isValid: false,
      errorMessage,
    };
  }
  return { isValid: true as const };
}

type DecryptData = {
  token: string;
  userAgent: string;
  state?: string | number;
};

type DecryptResult =
  | { success: true; data: DecryptData }
  | { success: false; errorMessage: string };

function decryptAccessToken(encryptedToken: string): DecryptResult {
  try {
    const rsa = new NodeRSA(RSA_PRIVATE_KEY);
    const decryptedData = JSON.parse(
      rsa.decrypt(encryptedToken, 'utf8')
    ) as DecryptData;

    if (!decryptedData.token || !decryptedData.userAgent) {
      return {
        success: false,
        errorMessage: 'token 或 userAgent 缺失',
      };
    }

    if (loginState && String(decryptedData.state) !== String(loginState)) {
      return {
        success: false,
        errorMessage: 'state 不匹配，请重新授权',
      };
    }

    return { success: true, data: decryptedData };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, errorMessage: message };
  }
}

function createLoginUrl() {
  const state = Math.floor(Math.random() * 9000000 + 1000000);
  loginState = String(state);

  const oauthUrl = new URL(`${DAO3_BASE}/oauth2.0`);
  oauthUrl.searchParams.set('response_type', 'code');
  oauthUrl.searchParams.set('client_id', 'arenapro');
  oauthUrl.searchParams.set('scope', 'user:all');
  oauthUrl.searchParams.set('state', loginState);
  oauthUrl.searchParams.set('redirect_uri', redirectUrl);

  return oauthUrl.toString();
}

function createErrorPage(message: string) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>授权失败 - ArenaPro</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Inter', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background-color: #1E1E1E;
      min-height: 100vh;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 20px;
      color: #E0E0E0;
    }
    .error-container {
      background-color: #2D2D2D;
      border-radius: 16px;
      padding: 32px 28px;
      text-align: center;
      max-width: 480px;
      width: 100%;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
      border: 1px solid #3A3A3A;
    }
    .error-title { font-size: 24px; font-weight: 700; margin-bottom: 12px; }
    .error-subtitle { font-size: 14px; color: #AAAAAA; margin-bottom: 20px; }
    .error-message {
      background-color: #3A3A3A;
      border-radius: 12px;
      padding: 16px;
      font-size: 14px;
      text-align: left;
      word-break: break-word;
    }
  </style>
</head>
<body>
  <div class="error-container">
    <h1 class="error-title">授权失败</h1>
    <p class="error-subtitle">无法完成登录，请返回编辑器重试</p>
    <div class="error-message">${message}</div>
  </div>
</body>
</html>`;
}

function createSuccessPage() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>授权成功 - ArenaPro</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Inter', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background-color: #1E1E1E;
      min-height: 100vh;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 20px;
      color: #E0E0E0;
    }
    .success-container {
      background-color: #2D2D2D;
      border-radius: 16px;
      padding: 32px 28px;
      text-align: center;
      max-width: 480px;
      width: 100%;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
      border: 1px solid #3A3A3A;
    }
    .success-title { font-size: 24px; font-weight: 700; margin-bottom: 12px; }
    .success-subtitle { font-size: 14px; color: #AAAAAA; margin-bottom: 20px; }
    .success-message {
      background-color: #3A3A3A;
      border-radius: 12px;
      padding: 16px;
      font-size: 14px;
    }
  </style>
</head>
<body>
  <div class="success-container">
    <h1 class="success-title">授权成功！</h1>
    <p class="success-subtitle">本窗口可以关闭，请返回编辑器继续使用。</p>
    <div class="success-message">已成功完成登录授权。</div>
  </div>
</body>
</html>`;
}

export async function createServer(envFile?: string) {
  await new Promise((resolve, reject) => {
    const server = http.createServer(
      (req: http.IncomingMessage, res: http.ServerResponse) => {
        const parsedUrl = url.parse(req.url ?? '', true);
        const { pathname, query } = parsedUrl;

        if (pathname === '/auth/callback') {
          const params = query as ParsedUrlQuery;

          const validation = validateAuthParams(params);
          if (!validation.isValid) {
            res.writeHead(400, {
              'Content-Type': 'text/html; charset=utf-8',
            });
            res.end(createErrorPage(validation.errorMessage || '授权失败'));
            server.close();
            process.exit();
            return;
          }

          const accessTokenRaw = params.access_token;
          const accessToken = Array.isArray(accessTokenRaw)
            ? accessTokenRaw[0]
            : accessTokenRaw;

          if (!accessToken) {
            res.writeHead(400, {
              'Content-Type': 'text/html; charset=utf-8',
            });
            res.end(createErrorPage('缺失 access_token'));
            server.close();
            process.exit();
            return;
          }

          const decryptResult = decryptAccessToken(accessToken);
          if (!decryptResult.success) {
            res.writeHead(400, {
              'Content-Type': 'text/html; charset=utf-8',
            });
            res.end(createErrorPage(decryptResult.errorMessage));
            server.close();
            process.exit();
            return;
          }

          const { token, userAgent } = decryptResult.data;

          console.log('\n收到神岛账户授权信息：', decryptResult.data);

          saveTokenToEnv(token, userAgent, envFile);

          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(createSuccessPage());

          server.close();
          process.exit();
        }

        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('授权回调服务已启动，请通过登录页进行授权。');
      }
    );

    server.listen(PORT, () => {
      console.log(chalk.cyan('⚙ 即将打开浏览器进行登录...\n'));
      openBrowser(createLoginUrl());
    });

    server.on('error', (err) => {
      console.error(
        `${chalk.red('✖ 本地授权服务启动失败：')} ${chalk.gray(String(err))}`
      );
      server.close(() => reject(err));
    });
  });
}
