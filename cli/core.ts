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
