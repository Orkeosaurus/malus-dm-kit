const D=require("./scene-maker-dungeon.js"),T=require("./scene-maker-themes.json");
const qs = process.argv[2] ? JSON.parse(process.argv[2]) : [{place:"Karak test",kind:"dungeon",by:"dwarf",size:"large"},{place:"Karak Two",kind:"dungeon",by:"dwarf"},{place:"Burrow",kind:"tunnel",by:"skaven"},{place:"Cellar",kind:"dungeon",by:"human",rooms:["stairs","wine cellar","secret room"]},{place:"Cave",kind:"cave"},{place:"Gaol",kind:"dungeon",by:"human",purpose:"prison"},{place:"Tomb",kind:"dungeon",by:"human",purpose:"tomb"},{place:"Mine",kind:"tunnel",by:"dwarf",purpose:"mine"}];
for (const q of qs) {
 const t0=Date.now(); const m=D.make(T,q); if(m.error){console.log(q.place,"ERR",m.error);continue;}
 console.log(`\n${q.place}: ${Date.now()-t0} ms ${m.W/100}x${m.H/100} tries ${m.tries} shrunk ${m.plan.shrunk} walls ${m.walls.length} doors ${m.doors.length} links ${m.plan.links.length}`);
 console.log(" "+m.plan.rooms.map(o=>`${o.name}${o.added?"+":""}[${o.annex?"annex of "+m.plan.rooms[o.parent].name+" "+o.side:"wing of "+(m.plan.rooms[o.parent]?.name??"-")}] ${o.w}x${o.h}`).join("; "));
 console.log(" exits",m.plan.exits.map(x=>x.name+":"+(x.from>=0?m.plan.rooms[x.from].name+" "+x.side:"none")).join(", "));
}
