// Point the "foundry-mcp" entry in Claude Desktop and Claude Code at one bridge.
// Usage: node switch-foundry-mcp.mjs ninjo | old
// Both Foundry-side modules use port 31415, so in the Malus world enable
// ninjos-foundry-mcp OR foundry-mcp-bridge, never both.
// Backups of the original configs: C:\Users\daldr\FoundryMCP\backups\2026-11-15-pre-ninjo
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const which = process.argv[2];
const targets = {
  ninjo: 'C:\\Users\\daldr\\FoundryMCP\\ninjos-foundry-mcp\\build\\server\\wrapper.js',
  old: 'C:\\Users\\daldr\\FoundryMCP\\foundry-vtt-mcp\\packages\\mcp-server\\dist\\index.js',
};
if (!targets[which]) {
  console.error('usage: node switch-foundry-mcp.mjs ninjo|old');
  process.exit(1);
}
const files = [
  process.env.APPDATA + '\\Claude\\claude_desktop_config.json',
  process.env.LOCALAPPDATA +
    '\\Packages\\Claude_pzs8sxrjxfjjc\\LocalCache\\Roaming\\Claude\\claude_desktop_config.json',
  process.env.USERPROFILE + '\\.claude.json',
];
for (const f of files) {
  if (!existsSync(f)) continue;
  const j = JSON.parse(readFileSync(f, 'utf8').replace(/^﻿/, ''));
  const e = j.mcpServers?.['foundry-mcp'];
  if (!e) {
    console.log('no foundry-mcp entry in', f);
    continue;
  }
  e.command = 'node';
  e.args = [targets[which]];
  writeFileSync(f, JSON.stringify(j, null, 2));
  console.log('foundry-mcp ->', which, 'in', f);
}
console.log('Restart Claude Desktop / Claude Code (and the Malus panel) to pick it up.');
