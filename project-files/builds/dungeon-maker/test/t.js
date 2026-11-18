const D=require("./scene-maker-dungeon.js"),T=require("./scene-maker-themes.json");
const qs=JSON.parse(process.argv[2]);
for(const q of qs){const t0=Date.now();const m=D.make(T,q); if(m.error){console.log(q.place,"ERR",m.error);continue;} console.log(`[${Date.now()-t0} ms]`, D.describe(m,m.theme,q).split("\n").filter(l=>!/^Looks/.test(l)).join("\n"),"\n");}
