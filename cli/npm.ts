import type { CAC } from 'cac';
import { registerNpmListCommand } from './cli-npm/cmd-npmlist.js';

export function registerNpmCommands(cli: CAC) {
  registerNpmListCommand(cli);
}
