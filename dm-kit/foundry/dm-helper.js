// DM Helper (2026-11-17). Rules-and-dice chores for the AI DM, so it doesn't spend thinking on them.
//
// CAMPAIGN-NEUTRAL (Dustin's rule): this file knows only the rules and tables of the books
// (WFRP4e Core, Up in Arms). Nothing about any one campaign belongs in here. What differs per
// campaign (regions, how hunted the party is, who is for hire where) is stored in Foundry by
// the "config" action and can be wiped with one call when a new campaign starts.
//
// Run through foundry-mcp:  execute-macro {macroId: "DM Helper", args: {action: ..., ...}}
// The "DM Helper" macro is only a loader: it runs the copy of this file at
//   Data/worlds/<world>/dm-helper/dm-helper.js
// Edit THIS file (Malus DM\foundry\dm-helper.js), then copy it there. No Foundry reload needed.
//
// actions
//   place   {name, size, extra?, more?, reroll?, kind?}   who is for hire there (rolled once, then remembered)
//   hire    {place, who}                                  build that hireling's actor (Actors > Hirelings)
//   places  {}                                            everything rolled so far
//   forget  {name} | {all: true}                          drop a place (or all) from memory; actors stay
//   travel  {region?, days?, hours?, pressure?}           Core travel check per day (p.262-263)
//   spark   {kind: tavern | job | npc | contract}         an idea from the books' own GM tables
//   config  {} | {set: {...}} | {reset: true}             per-campaign settings
//   status  {scene?}                                      the whole table in ~20 lines (eyes, 2026-11-17)
//   watch   {op: add | list | remove | clear, ...}        the DM's own tripwires (see "watch" below)
//   name-door {door: <wall id or label>, name, scene?}   give a door a label for digests, status and watches
// Watches live on the "DM Helper" journal (flag world.dmHelperWatches) and are evaluated by
// watch.js in the malus-narrator module on the table GM's client; the bridge turns a trip into
// an alert turn for the DM. Players never see anything of them.
const a = (typeof args === "object" && args) ? args : (scope ?? {});
const act = String(a.action ?? "").toLowerCase();
if (!game.user.isGM) return "GM only";

const rnd = n => Math.floor(Math.random() * n) + 1;          // 1..n
const pick = list => {                                        // weighted [[item, weight], ...]
  const total = list.reduce((s, [, w]) => s + Number(w), 0);
  let r = Math.random() * total;
  for (const [item, w] of list) { if ((r -= Number(w)) < 0) return item; }
  return list.at(-1)[0];
};
const strip = s => String(s ?? "")
  .replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/@\w+\[([^\]]*)\]/g, "$1")
  .replace(/<\/?(b|i|strong|em)>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

// ---------- book tables, straight from the compendia ----------
const TABLE_CACHE = {};
async function bookTable(packId, name) {
  const k = `${packId}|${name}`;
  if (TABLE_CACHE[k]) return TABLE_CACHE[k];
  const world = game.tables.getName(name);                    // a world copy wins, so Dustin can house-rule a table
  if (world) return (TABLE_CACHE[k] = world);
  const pack = game.packs.get(packId);
  if (!pack) return null;
  const entry = (await pack.getIndex()).find(e => e.name === name);
  return (TABLE_CACHE[k] = entry ? await pack.getDocument(entry._id) : null);
}
async function draw(packId, name) {
  const t = await bookTable(packId, name);
  if (!t) return { text: `(table "${name}" not found)`, id: null, roll: null };
  const d = await t.roll();
  const r = d.results[0];
  return { text: strip(r?.description || r?.text || r?.name), id: r?.id ?? r?._id, roll: d.roll?.total };
}
const CORE = "wfrp4e-core.tables", UIA = "wfrp4e-up-in-arms.tables";

// ---------- memory: one GM-only journal; its flag holds the campaign settings, its pages the places ----------
const JOURNAL = "DM Helper";
async function journal() {
  return game.journal.getName(JOURNAL)
    ?? await JournalEntry.create({ name: JOURNAL, ownership: { default: 0 }, flags: { world: { dmHelperConfig: {} } } });
}
const pageFor = (j, name) => j.pages.find(p => p.name.toLowerCase() === String(name).toLowerCase());
const cfgOf = j => j?.getFlag("world", "dmHelperConfig") ?? {};

// ---------- Up in Arms hirelings ----------
// Profiles = the Up in Arms "Hireling Profiles" actors (book p.113). Their Status is their pay grade.
const PROFILE_PACK = "wfrp4e-up-in-arms.actors";
const PROFILES = {
  "Porter": "Silver 1", "Local Scout": "Silver 1", "Scribe": "Silver 2",
  "Seasoned Mercenary": "Silver 3", "Lawyer": "Silver 3", "Doktor": "Silver 5",
};
// Hireling Templates result -> template trait to add (same map as the Up in Arms "Hireling" item).
const TEMPLATE_ITEMS = {
  "iuMp3KLaMT2WCmie": "4s01nHFKVKTEZd3B", "RBuYcT5tppwcmnC5": "h3yuJDWnixliXeBG",
  "vcGpNwNbhvfzVveQ": "7QrsbofccMOE1YsF", "jmhKZy0w9TzkEK9c": "scVTPVyDDbli4WZL",
  "9Byj6k7SmdTYis2V": "4Cd7Dknee2WjReOo", "laJwc2l9tzJPgaaJ": "2hJ2a5YjbwZWWYrd",
};
// How many are for hire, by size of place (table rule, Dustin 2026-11-17; not from a book).
const SIZES = {
  farm:    () => (rnd(4) === 4 ? 1 : 0),   // lonely farm, camp, waystation: usually nobody
  hamlet:  () => rnd(2) - 1,               // hamlet, roadside inn: 0-1
  village: () => rnd(3),                   // 1-3
  town:    () => 2 + rnd(3),               // market town: 3-5
  city:    () => 3 + rnd(3),               // city: 4-6 to start; {more: true} when they ask around
};
const SIZE_ALIAS = { camp: "farm", waystation: "farm", inn: "hamlet", "roadside inn": "hamlet", "market town": "town" };
// Who turns up, by size: no lawyers in a hamlet.
const WEIGHTS = {
  farm:    [["Porter", 3], ["Local Scout", 3], ["Seasoned Mercenary", 1]],
  hamlet:  [["Porter", 3], ["Local Scout", 3], ["Seasoned Mercenary", 2]],
  village: [["Porter", 4], ["Local Scout", 3], ["Seasoned Mercenary", 2], ["Scribe", 1]],
  town:    [["Porter", 3], ["Local Scout", 2], ["Seasoned Mercenary", 3], ["Scribe", 2], ["Lawyer", 1], ["Doktor", 1]],
  city:    [["Porter", 3], ["Local Scout", 1], ["Seasoned Mercenary", 3], ["Scribe", 2], ["Lawyer", 2], ["Doktor", 2]],
};
// Asking wage per week = one week's Earning at their Status (Core p.51, per Standing:
// Brass 2d10 pennies, Silver 1d10 shillings, Gold 1 crown). Rolled once per hireling.
function wage(status) {
  const [tier, lvl] = String(status).split(" ");
  const n = Number(lvl) || 1;
  if (/gold/i.test(tier)) return `${n} GC`;
  let sum = 0;
  if (/brass/i.test(tier)) { for (let i = 0; i < 2 * n; i++) sum += rnd(10); return `${sum} BP`; }
  for (let i = 0; i < n; i++) sum += rnd(10);
  return `${sum} SS`;
}
function npcName(gender) {
  try { return String(game.wfrp4e.names.generateName({ species: "human", gender })).trim() || null; } catch (e) { return null; }
}
async function rollHireling(kind) {
  const profile = PROFILES[kind] ? kind : "Porter";
  const gender = rnd(2) === 1 ? "male" : "female";
  const tpl = await draw(UIA, "Hireling Templates");
  return {
    name: npcName(gender) || `${profile} #${rnd(99)}`, gender, profile,
    status: PROFILES[profile], wage: wage(PROFILES[profile]),
    template: tpl.text, templateId: tpl.id,
    physical: (await draw(UIA, "Physical Quirks")).text,
    work: (await draw(UIA, "Work Ethic")).text,
    personality: (await draw(UIA, "Personality Quirks")).text,
    actorId: null,
  };
}
// ---------- eyes on the table: places, doors, the players' scene (shared with watch.js when it's loaded) ----------
const YD = 2 / 100;                                           // gridless maps, 2 yards per 100 px
const lc = s => String(s ?? "").trim().toLowerCase();
const yds = px => Math.round(px * YD * 10) / 10;
const EYES = globalThis.DMHelperWatch;
const centreOf = td => { const g = td.parent?.grid?.size ?? 100, s = td._source ?? td; return { x: s.x + (td.width ?? 1) * g / 2, y: s.y + (td.height ?? 1) * g / 2 }; };
const whereIs = td => EYES?.where ? EYES.where(td) : `at (${yds(centreOf(td).x)}, ${yds(centreOf(td).y)}) yd`;
const doorName = w => EYES?.doorLabel ? EYES.doorLabel(w)
  : (w.getFlag("world", "dmHelperName") || `door at (${yds((w.c[0] + w.c[2]) / 2)}, ${yds((w.c[1] + w.c[3]) / 2)})`);
const isPC = actor => actor?.type === "character" && game.users.some(u => !u.isGM && actor.testUserPermission(u, "OWNER"));
function playersScene() {
  const n = {};
  for (const u of game.users) if (u.active && !u.isGM && u.viewedScene) n[u.viewedScene] = (n[u.viewedScene] ?? 0) + 1;
  const best = Object.entries(n).sort((x, y) => y[1] - x[1])[0]?.[0];
  return game.scenes.get(best) ?? game.scenes.active ?? canvas?.scene ?? null;
}
function findScene(s) {
  if (!s) return playersScene();
  return game.scenes.get(s) ?? game.scenes.find(x => lc(x.name) === lc(s)) ?? game.scenes.find(x => lc(x.name).includes(lc(s))) ?? null;
}
function findDoor(scene, d) {
  const doors = scene.walls.filter(w => w.door);
  return doors.find(w => w.id === d) ?? doors.find(w => lc(w.getFlag("world", "dmHelperName")) === lc(d))
    ?? doors.find(w => lc(doorName(w)) === lc(d)) ?? null;
}
const doorList = scene => scene.walls.filter(w => w.door).slice(0, 15).map(w => `${w.id} "${doorName(w)}"`).join("; ") || "none";
const WATCH_KINDS = ["area", "door", "near", "vital", "condition", "item"];
const VITAL_FIELDS = ["wounds", "fortune", "fate", "resolve", "resilience", "corruption"];
function watchText(w) {
  const sc = w.sceneName ? ` on "${w.sceneName}"` : "";
  const what = {
    area: () => `a token enters region "${w.regionName}"${sc}`,
    door: () => `door "${w.doorLabel}" ${w.on === "any" ? "changes" : "opens"}${sc}`,
    near: () => `within ${w.within} yd of ${w.token}${w.los ? " with line of sight" : ""}${sc}`,
    vital: () => `${w.actor}'s ${w.field} ${w.atOrBelow !== undefined ? `at or below ${w.atOrBelow}` : `at or above ${w.atOrAbove}`}`,
    condition: () => `${w.actor} gains ${w.match}`,
    item: () => `${w.actor} ${w.lost ? "loses" : "gains"} ${w.match}`,
  }[w.kind]?.() ?? w.kind;
  const state = w.once !== false ? (w.spent ? `spent ${new Date(w.spentAt ?? 0).toLocaleTimeString()}` : "armed, once")
    : `armed, repeats (cooldown ${w.cooldown ?? 5} min${w.fired ? `, fired ${w.fired}x` : ""})`;
  const who = ["area", "near"].includes(w.kind) ? `, who: ${w.who ?? "pcs"}` : "";
  return `${w.id} "${w.label}" [${state}]: ${what}${who}. Note: ${w.note || "(none)"}`;
}

const brief = (h, i) => `${i + 1}. ${h.name} (${h.gender === "male" ? "m" : "f"}), ${h.profile}, asks about ${h.wage} a week` +
  `${h.actorId ? " [actor built]" : ""}\n   Template: ${h.template}\n   Looks: ${h.physical}\n   Work ethic: ${h.work}\n   Manner: ${h.personality}`;
const pageHtml = rec => `<p><em>${rec.size}</em>. Rolled by DM Helper with the Up in Arms hireling tables. GM only.</p>` +
  (rec.hirelings.map((h, i) => `<h3>${i + 1}. ${h.name}, ${h.profile}</h3><p>Asks about ${h.wage} a week (${h.status}).</p>` +
    `<ul><li>Template: ${h.template}</li><li>Physical quirk: ${h.physical}</li><li>Work ethic: ${h.work}</li><li>Personality: ${h.personality}</li></ul>`).join("")
    || "<p>Nobody for hire.</p>");

switch (act) {
  case "place": {
    if (!a.name) return "place needs a name and a size (farm, hamlet, village, town, city)";
    const j = await journal();
    const page = pageFor(j, a.name);
    let rec = page?.getFlag("world", "dmHelper");
    if (rec && !a.reroll && !a.more) {
      return `${rec.name} (${rec.size}), as rolled before:\n` + (rec.hirelings.map(brief).join("\n") || "nobody for hire");
    }
    const raw = String(a.size ?? rec?.size ?? "village").toLowerCase();
    const size = SIZE_ALIAS[raw] ?? raw;
    if (!SIZES[size]) return "size must be farm, hamlet, village, town or city";
    const weights = cfgOf(j).hirelingWeights?.[size] ?? WEIGHTS[size];
    const list = a.more && rec ? rec.hirelings : [];
    // extra: the DM's call for the place (+2 a border town full of sellswords, -1 a plague village)
    const n = a.more && rec ? rnd(3) : Math.max(0, SIZES[size]() + Number(a.extra ?? 0));
    for (let i = 0; i < n; i++) list.push(await rollHireling(a.kind ?? pick(weights)));
    rec = { name: a.name, size, hirelings: list, t: Date.now() };
    if (page) await page.update({ "text.content": pageHtml(rec), "flags.world.dmHelper": rec });
    else await j.createEmbeddedDocuments("JournalEntryPage", [{ name: a.name, type: "text", text: { content: pageHtml(rec) }, flags: { world: { dmHelper: rec } } }]);
    return `${a.name} (${size}): ${list.length} for hire\n` + (list.map(brief).join("\n") || "nobody for hire");
  }

  case "hire": {
    const j = await journal();
    const page = pageFor(j, a.place);
    const rec = page?.getFlag("world", "dmHelper");
    if (!rec) return `no place named ${a.place}; run place first`;
    const h = rec.hirelings.find((x, i) => String(i + 1) === String(a.who) || x.name.toLowerCase().includes(String(a.who).toLowerCase()));
    if (!h) return `no hireling "${a.who}" in ${rec.name}`;
    if (h.actorId && game.actors.get(h.actorId)) return `${h.name} is already built: Actor.${h.actorId}`;
    const pack = game.packs.get(PROFILE_PACK);
    const entry = (await pack.getIndex()).find(e => e.name === h.profile);
    if (!entry) return `Up in Arms profile "${h.profile}" not found`;
    const obj = (await pack.getDocument(entry._id)).toObject();
    const folder = game.folders.find(f => f.type === "Actor" && f.name === "Hirelings") ?? await Folder.create({ name: "Hirelings", type: "Actor" });
    delete obj._id;
    obj.name = h.name;
    obj.folder = folder.id;
    obj.prototypeToken = { ...(obj.prototypeToken ?? {}), name: h.name, actorLink: true };
    foundry.utils.setProperty(obj, "system.details.gmnotes.value",
      `<p><strong>${h.profile}</strong>, met in ${rec.name}. Asks about ${h.wage} a week (${h.status}).</p>` +
      `<p><strong>Template</strong>: ${h.template}</p><p><strong>Physical Quirk</strong>: ${h.physical}</p>` +
      `<p><strong>Work Ethic</strong>: ${h.work}</p><p><strong>Personality Quirk</strong>: ${h.personality}</p>`);
    if (foundry.utils.hasProperty(obj, "system.details.gender.value")) obj.system.details.gender.value = h.gender === "male" ? "Male" : "Female";
    const actor = await Actor.create(obj);
    let tplNote = "";
    const tplItemId = TEMPLATE_ITEMS[h.templateId];
    if (tplItemId) {
      const item = await warhammer.utility.findItemId(tplItemId);
      if (item) { await actor.createEmbeddedDocuments("Item", [item.toObject()]); tplNote = `, template "${item.name}" applied`; }
    }
    h.actorId = actor.id;
    await page.update({ "text.content": pageHtml(rec), "flags.world.dmHelper": rec });
    return `built ${h.name} (${h.profile}) as Actor.${actor.id} in Actors > Hirelings${tplNote}. Quirks are in the GM notes. Place the token with manage-actors.`;
  }

  case "places": {
    const j = game.journal.getName(JOURNAL);
    if (!j?.pages.size) return "no places rolled yet";
    return j.pages.map(p => { const r = p.getFlag("world", "dmHelper"); return `${p.name} (${r?.size}): ${r?.hirelings?.map(h => `${h.name}, ${h.profile}`).join("; ") || "nobody"}`; }).join("\n");
  }

  case "forget": {
    const j = game.journal.getName(JOURNAL);
    if (!j) return "nothing to forget";
    const ids = a.all ? j.pages.map(p => p.id) : [pageFor(j, a.name)?.id].filter(Boolean);
    if (!ids.length) return `no place named ${a.name}`;
    await j.deleteEmbeddedDocuments("JournalEntryPage", ids);
    return `forgot ${ids.length} place(s); any hireling actors already built were left alone`;
  }

  case "travel": {
    // Core p.262-263: "roll 1d10 per day of travel and have an event occur on the roll of an 8",
    // then the Travel Events table. Settings may tune it per region:
    //   config set {regions: {"<name>": {eventOn: [8, 9], table: "<world roll table name>"}}, pressure: 1}
    // pressure: each point makes one more face an event (9, 10, 7, ...): the party is hunted, the land is at war.
    const j = game.journal.getName(JOURNAL);
    const cfg = cfgOf(j);
    const days = Math.min(30, Math.max(1, Number(a.days ?? 1)));
    const regs = cfg.regions ?? {};
    const reg = regs[a.region] ?? Object.entries(regs).find(([k]) => k.toLowerCase() === String(a.region ?? "").toLowerCase())?.[1] ?? {};
    const faces = new Set(reg.eventOn ?? [8]);
    const extra = Number(cfg.pressure ?? 0) + Number(a.pressure ?? 0);
    for (const f of [9, 10, 7, 6, 5, 4].slice(0, Math.max(0, extra))) faces.add(f);
    const out = [];
    for (let d = 1; d <= days; d++) {
      const roll = rnd(10);
      if (!faces.has(roll)) { out.push(`day ${d}: d10=${roll}, nothing of note`); continue; }
      const own = reg.table ? game.tables.getName(reg.table) : null;
      let ev;
      if (own) { const dr = await own.roll(); ev = `[${reg.table}] ` + dr.results.map(r => strip(r.description || r.text || r.name)).join("; "); }
      else { const t = await draw(CORE, "Travel Table"); ev = `[Core Travel Events] ${t.text}`; }
      out.push(`day ${d}: d10=${roll}, EVENT: ${ev}`);
    }
    const hrs = Number(a.hours ?? 6);
    const tired = hrs > 6 ? `\nOver 6 hours' travel a day: each traveller takes an Endurance Test each day or gains a Fatigued Condition (Core).` : "";
    return `${a.region ?? "Travel"}, ${days} day(s), event on a roll of ${[...faces].sort((x, y) => x - y).join(" or ")}:\n${out.join("\n")}${tired}` +
      `\nFit each event to where the party is and to the campaign's open threads; a successful Perception or Outdoor Survival Test may let them avoid a nasty one (Core p.264).`;
  }

  case "spark": {
    // Ideas from the books' own GM tables, for when a scene needs a push.
    const kind = String(a.kind ?? "tavern").toLowerCase();
    if (kind === "tavern") return "In a tavern (GM booklet): " + (await draw(CORE, "You Find Yourself In A Tavern - What Happens Next?")).text;
    if (kind === "job") return `A job (GM booklet). Who: ${(await draw(CORE, "I Need A Job! - Who")).text} What: ${(await draw(CORE, "I Need A Job! - What")).text} Why: ${(await draw(CORE, "I Need A Job! - Why")).text}`;
    if (kind === "contract") return `A contract (Up in Arms). Where: ${(await draw(UIA, "Job Generator - Location")).text}; Objective: ${(await draw(UIA, "Job Generator - Objective")).text}; Employer: ${(await draw(UIA, "Job Generator - Personality")).text}`;
    if (kind === "npc") return `An NPC (GM booklet). Trait: ${(await draw(CORE, "Character Trait")).text}; Motivation: ${(await draw(CORE, "Character Motivation")).text}; Quirk: ${(await draw(CORE, "Character Quirk")).text}; Ambition: ${(await draw(CORE, "Character Ambition")).text}`;
    return "spark kinds: tavern, job, contract, npc";
  }

  case "config": {
    const j = await journal();
    if (a.reset) { await j.unsetFlag("world", "dmHelperConfig"); await j.setFlag("world", "dmHelperConfig", {}); return "campaign settings cleared (places kept; use forget {all: true} for those)"; }
    if (a.set && typeof a.set === "object") {
      const next = foundry.utils.mergeObject(foundry.utils.deepClone(cfgOf(j)), a.set, { inplace: false });
      await j.unsetFlag("world", "dmHelperConfig");
      await j.setFlag("world", "dmHelperConfig", next);
    }
    return "campaign settings: " + JSON.stringify(cfgOf(game.journal.getName(JOURNAL)));
  }

  case "status": {
    // The whole table in about 20 lines, instead of several foundry-mcp reads.
    const scene = findScene(a.scene);
    if (!scene) return `no scene "${a.scene}"`;
    const out = [];
    let when = "";
    try { const c = globalThis.CALENDARIA?.api, n = c.getCurrentDateTime(); when = `${c.formatDate(n)} IC, ${String(n.hour).padStart(2, "0")}:${String(n.minute).padStart(2, "0")}`; }
    catch (e) { when = `world time ${game.time.worldTime}`; }
    out.push(`Scene "${scene.name}"${scene.active ? " (active)" : ""}. ${when}. Game ${game.paused ? "PAUSED" : "running"}.`);
    // who plays whom comes from Foundry (assigned character, else the characters a player owns), never from code
    const playsOf = u => {
      if (u.character) return [u.character.name];
      return u.isGM ? [] : game.actors.filter(x => x.type === "character" && x.testUserPermission(u, "OWNER")).map(x => x.name);
    };
    out.push("Logged in: " + game.users.filter(u => u.active && u.name !== "Claude")
      .map(u => { const p = playsOf(u); return `${u.name}${u.isGM ? " (GM)" : ""}${p.length ? ` plays ${p.join(" / ")}` : ""} on "${game.scenes.get(u.viewedScene)?.name ?? "?"}"`; })
      .join("; ") + ".");
    const playerOf = actor => game.users.filter(u => !u.isGM && actor.testUserPermission(u, "OWNER")).map(u => u.name).join(", ");
    const fx = actor => {
      const names = (actor?.effects ?? []).filter(e => !e.disabled).map(e => {
        const v = Number(e.conditionValue ?? e.system?.condition?.value ?? 0);
        return v > 1 ? `${e.name} ${v}` : e.name;
      });
      return names.length ? names.join(", ") : "no conditions";
    };
    const wounds = actor => { const w = actor?.system?.status?.wounds; return w ? `Wounds ${w.value}/${w.max}` : ""; };
    const pcs = scene.tokens.filter(t => isPC(t.actor));
    out.push(pcs.length ? "PCs:" : "PCs: none on this scene.");
    for (const t of pcs) {
      const st = t.actor.system?.status ?? {};
      out.push(`- ${t.name} (${playerOf(t.actor) || "no player"}): ${whereIs(t)}, ${wounds(t.actor)}, Fortune ${st.fortune?.value ?? "?"}, Fate ${st.fate?.value ?? "?"}, ` +
        `Corruption ${st.corruption?.value ?? "?"}; ${fx(t.actor)}${t.hidden ? "; token hidden" : ""}.`);
    }
    const elsewhere = game.actors.filter(x => isPC(x) && !pcs.some(t => t.actor?.id === x.id)
      && game.users.some(u => u.active && u.character?.id === x.id));
    if (elsewhere.length) out.push("PCs of logged-in players not on this scene: " + elsewhere.map(x => x.name).join(", ") + ".");
    const pcPts = pcs.map(t => ({ t, p: centreOf(t) }));
    const others = scene.tokens.filter(t => !isPC(t.actor)).map(t => {
      const p = centreOf(t);
      const near = pcPts.map(x => ({ n: x.t.name, d: Math.hypot(x.p.x - p.x, x.p.y - p.y) * YD })).sort((x, y) => x.d - y.d)[0];
      return { t, near };
    }).sort((x, y) => (x.near?.d ?? 1e9) - (y.near?.d ?? 1e9));
    if (others.length) out.push(`Others (${others.length}${others.length > 15 ? ", nearest 15" : ""}):`);
    for (const { t, near } of others.slice(0, 15)) {
      out.push(`- ${t.name}${t.hidden ? " [hidden]" : ""}: ${whereIs(t)}${near ? `, ${Math.round(near.d)} yd from ${near.n}` : ""}` +
        `${wounds(t.actor) ? `, ${wounds(t.actor)}` : ""}${t.actor?.effects?.size ? `; ${fx(t.actor)}` : ""}.`);
    }
    const doors = scene.walls.filter(w => w.door && w.ds !== 0);
    out.push("Doors open or locked: " + (doors.map(w => `"${doorName(w)}" ${w.ds === 1 ? "open" : "locked"}`).join("; ") || "none (all closed)") + ".");
    const combat = game.combats.find(c => c.started && c.scene?.id === scene.id);
    if (combat) out.push(`Combat: round ${combat.round}, turn: ${combat.combatant?.name ?? "?"}. Order: ` +
      combat.turns.map(c => `${c.name} ${c.initiative ?? "-"}${c.defeated ? " (defeated)" : ""}`).join(", ") + ".");
    else out.push("Combat: none.");
    const ws = (game.journal.getName(JOURNAL)?.getFlag("world", "dmHelperWatches") ?? []).filter(w => !w.spent && (!w.scene || w.scene === scene.id));
    out.push("Armed watches here: " + (ws.map(w => `${w.id} "${w.label}"`).join(", ") || "none") + ".");
    return out.join("\n");
  }

  case "watch": {
    // The DM's tripwires. Invisible to every player; watch.js on the table GM's client trips them.
    const op = lc(a.op ?? "list");
    const j = await journal();
    const list = foundry.utils.deepClone(j.getFlag("world", "dmHelperWatches") ?? []);
    const save = l => j.update({ "flags.world.dmHelperWatches": l });
    const dropRegions = async gone => {
      for (const w of gone) {
        if (!w.createdRegion || list.some(x => x.createdRegion && x.region === w.region && !gone.includes(x))) continue;
        const s = game.scenes.get(w.scene);
        if (s?.regions.get(w.region)) await s.deleteEmbeddedDocuments("Region", [w.region]);
      }
    };
    if (op === "list") {
      const sc = a.scene ? findScene(a.scene) : null;
      const shown = list.filter(w => !sc || w.scene === sc.id);
      return shown.length ? shown.map(watchText).join("\n") : "no watches";
    }
    if (op === "remove") {
      const gone = list.filter(w => w.id === a.id || lc(w.label) === lc(a.id));
      if (!gone.length) return `no watch "${a.id}"; ids: ${list.map(w => w.id).join(", ") || "none"}`;
      await dropRegions(gone);
      await save(list.filter(w => !gone.includes(w)));
      return `removed ${gone.map(w => w.id).join(", ")}`;
    }
    if (op === "clear") {
      const sc = a.scene ? findScene(a.scene) : null;
      if (a.scene && !sc) return `no scene "${a.scene}"`;
      const gone = list.filter(w => !sc || w.scene === sc.id);
      await dropRegions(gone);
      await save(list.filter(w => !gone.includes(w)));
      return `cleared ${gone.length} watch(es)${sc ? ` on "${sc.name}"` : ""}, with any regions the helper made for them`;
    }
    if (op !== "add") return "watch ops: add | list | remove {id} | clear {scene?}";
    const kind = lc(a.kind);
    if (!WATCH_KINDS.includes(kind)) return `watch kind must be one of ${WATCH_KINDS.join(", ")}`;
    const scene = findScene(a.scene);
    if (!scene && ["area", "door", "near"].includes(kind)) return `no scene "${a.scene ?? ""}" (and no players' scene to default to)`;
    const n = Math.max(0, ...list.map(w => Number(String(w.id).replace(/^w/, "")) || 0)) + 1;
    const w = { id: `w${n}`, kind, note: String(a.note ?? ""), scene: scene?.id ?? null, sceneName: scene?.name ?? null,
      once: a.once !== false, cooldown: Number(a.cooldown ?? 5), spent: false, created: Date.now() };
    if (["area", "near"].includes(kind)) w.who = a.who ?? "pcs";
    const whose = a.who ?? a.actor ?? "pcs";                   // vital/condition/item: whose ("actor" can't pass through foundry-mcp)
    if (kind === "area") {
      let r = null;
      if (a.region) {
        r = scene.regions.find(x => lc(x.name) === lc(a.region)) ?? scene.regions.find(x => lc(x.name).includes(lc(a.region)));
        if (!r) return `no region "${a.region}" on "${scene.name}"; regions: ${scene.regions.map(x => `"${x.name}"`).join(", ") || "none"}. Or give rect {x, y, w, h} in yards and a name.`;
      } else if (a.rect) {
        const px = v => Number(v) / YD;
        const R = a.rect;
        if (![R.x, R.y, R.w, R.h].every(v => Number.isFinite(Number(v))) || !(R.w > 0 && R.h > 0)) return "rect needs x, y, w, h in yards (w and h above 0)";
        [r] = await scene.createEmbeddedDocuments("Region", [{
          name: a.name ?? a.label ?? `Watch area ${n}`, color: "#8a2b2b", visibility: CONST.REGION_VISIBILITY.LAYER,
          shapes: [{ type: "rectangle", x: px(R.x), y: px(R.y), width: px(R.w), height: px(R.h), rotation: 0 }],
          flags: { world: { dmHelperWatchRegion: true } },
        }]);
        w.createdRegion = true;
      } else return "area needs region: \"<name of a Region on the scene>\", or rect: {x, y, w, h} in yards plus a name";
      Object.assign(w, { region: r.id, regionName: r.name, label: a.label ?? r.name });
    } else if (kind === "door") {
      const d = findDoor(scene, String(a.door ?? ""));
      if (!d) return `no door "${a.door}" on "${scene.name}"; doors: ${doorList(scene)}`;
      Object.assign(w, { wallId: d.id, doorLabel: doorName(d), on: lc(a.on) === "any" ? "any" : "open", label: a.label ?? `door ${doorName(d)}` });
    } else if (kind === "near") {
      const tn = a.target ?? a.token;                         // "token" can't be passed through foundry-mcp
      if (!tn) return "near needs target: \"<token name>\" (the token to watch) and within: <yards>";
      const t = scene.tokens.find(x => lc(x.name) === lc(tn)) ?? scene.tokens.find(x => lc(x.name).startsWith(lc(tn)));
      if (!t) return `no token "${tn}" on "${scene.name}"`;
      Object.assign(w, { token: t.name, within: Number(a.within ?? 5), los: !!a.los, label: a.label ?? `near ${t.name}` });
    } else if (kind === "vital") {
      const field = lc(a.field ?? "wounds");
      if (!VITAL_FIELDS.includes(field)) return `field must be one of ${VITAL_FIELDS.join(", ")}`;
      if (a.atOrBelow === undefined && a.atOrAbove === undefined) return "vital needs atOrBelow or atOrAbove";
      Object.assign(w, { actor: whose, field, label: a.label ?? `${whose} ${field}` });
      if (a.atOrBelow !== undefined) w.atOrBelow = Number(a.atOrBelow);
      if (a.atOrAbove !== undefined) w.atOrAbove = Number(a.atOrAbove);
    } else {
      if (!a.name) return `${kind} needs name (the ${kind} to look for) and who (a character's name, or "pcs")`;
      Object.assign(w, { actor: whose, match: String(a.name), label: a.label ?? `${whose} ${a.name}` });
      if (kind === "item") w.lost = !!a.lost;
    }
    list.push(w);
    await save(list);
    return `added ${watchText(w)}\nPlayers can't see it. When it trips you get a DM Helper alert.`;
  }

  case "name-door": {
    const scene = findScene(a.scene);
    if (!scene) return `no scene "${a.scene ?? ""}"`;
    const d = findDoor(scene, String(a.door ?? ""));
    if (!d) return `no door "${a.door}" on "${scene.name}"; doors: ${doorList(scene)}`;
    if (!a.name) return "name-door needs name";
    await d.setFlag("world", "dmHelperName", String(a.name));
    return `door ${d.id} on "${scene.name}" is now "${a.name}"`;
  }

  default:
    return "actions: place {name, size, extra?, more?, reroll?, kind?} | hire {place, who} | places | forget {name | all} | " +
      "travel {region?, days?, hours?, pressure?} | spark {kind: tavern|job|contract|npc} | config {set? | reset?} | " +
      "status {scene?} | watch {op: add|list|remove|clear, ...} | name-door {door, name, scene?}";
}
