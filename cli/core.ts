import { spawn } from 'node:child_process';
import process from 'node:process';
import path from 'node:path';
import fs from 'node:fs';
import chalk from 'chalk';

export const logStep = (text: string) => {
  console.log(chalk.blue('➜ ') + text);
};

export const logSuccess = (text: string) => {
  console.log(chalk.green('✔ ') + text);
};

export const logError = (text: string) => {
  console.error(chalk.red(`✖ ${text}`));
};

export function runCmd(
  command: string,
  args: string[] = [],
  options: Record<string, unknown> = {}
) {
  const child = spawn(command, args, {
    stdio: 'inherit',
    cwd: process.cwd(),
    shell: true,
    ...options,
  });

  child.on('exit', (code) => {
    process.exit(code ?? 0);
  });
}

export function runCmdAsync(
  command: string,
  args: string[] = [],
  options: Record<string, unknown> = {}
): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      cwd: process.cwd(),
      shell: true,
      ...options,
    });

    child.on('exit', (code) => {
      resolve(code ?? 0);
    });
  });
}

export function loadEnvFromFile(fileName: string) {
  const envPath = path.resolve(process.cwd(), fileName);
  if (!fs.existsSync(envPath)) {
    return {} as Record<string, string>;
  }

  const content = fs.readFileSync(envPath, 'utf8');
  const result: Record<string, string> = {};

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    const value = line.slice(eqIndex + 1).trim();
    if (!key) {
      continue;
    }
    result[key] = value;
  }

  return result;
}

export function runTsc(args: string[] = []) {
  runCmd('npx', ['tsc', ...args]);
}

export function runViteBuild(
  mode: string,
  extraEnv: Record<string, string> = {}
) {
  runCmd('npx', ['vite', 'build', '--mode', mode], {
    env: {
      ...process.env,
      ...extraEnv,
    },
  });
}

export function runViteBuildWatch(
  mode: string,
  extraEnv: Record<string, string> = {}
) {
  runCmd('npx', ['vite', 'build', '--mode', mode, '--watch'], {
    env: {
      ...process.env,
      ...extraEnv,
    },
  });
}
