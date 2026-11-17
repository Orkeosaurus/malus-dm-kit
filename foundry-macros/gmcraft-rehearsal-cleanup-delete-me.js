// Foundry world macro: gmcraft rehearsal cleanup (delete me) [03bNvp1QTCfOco0F], script, by Gamemaster
// Copied from the Malus world by tools/export-macros.mjs. Edit it in Foundry; this file is a copy.
const apps = [...foundry.applications.instances.values()].filter(a => a.constructor?.name === "ValueDialog");
const titles = [];
for (const a of apps) {
  titles.push(String(a.title ?? a.options?.window?.title ?? "?"));
  if (a.options) a.options.resolve = () => {};
  await a.close();
}
return `Closed ${apps.length} value dialog(s) without applying them: ${titles.join(", ")}`;
