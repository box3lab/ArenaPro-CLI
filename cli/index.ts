#!/usr/bin/env node

import cac from 'cac';
import { registerNpmCommands } from './npm.js';
import { registerArenaCommands } from './arena.js';
import { registerLogCommands } from './log.js';

// @ts-ignore
const cli = cac('apc');

registerNpmCommands(cli);
registerArenaCommands(cli);
registerLogCommands(cli);

cli.help();
cli.version('0.1.0');

// 如果没有传入任何子命令或参数，默认展示帮助信息
if (process.argv.length <= 2) {
  cli.outputHelp();
} else {
  cli.parse();
}
