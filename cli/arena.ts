import type { CAC } from 'cac';
import { registerSetCommand } from './cli-arena/cmd-set.js';
import { registerUploadCommand } from './cli-arena/cmd-upload.js';
import { registerListCommand } from './cli-arena/cmd-list.js';
import { registerPreviewCommand } from './cli-arena/cmd-preview.js';
import { registerLoginCommand } from './cli-arena/cmd-login.js';
import { registerCreateCommand } from './cli-arena/cmd-create.js';
import { registerInfoCommand } from './cli-arena/cmd-info.js';
import { registerResourceCommand } from './cli-arena/cmd-resource.js';

export function registerArenaCommands(cli: CAC) {
  // 独立命令注册
  registerSetCommand(cli);
  registerUploadCommand(cli);
  registerListCommand(cli);
  registerPreviewCommand(cli);
  registerLoginCommand(cli);
  registerCreateCommand(cli);
  registerInfoCommand(cli);
  registerResourceCommand(cli);
}
