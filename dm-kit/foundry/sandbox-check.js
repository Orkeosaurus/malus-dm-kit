// Sandbox check (test sandbox Build 2, issue #36; brief project-files/briefs/test-sandbox.md, "What to build (build 2)").
// The automatic run-through. With nobody playing it resets the sandbox, fires each tool once on it and checks what came
// back (not only that no error came), proves the date switch both ways, resets again, proves the campaign was not
// touched, and leaves a green and red page (the bridge's /sandbox-check-page; panel\logs\sandbox-check-last.json; each
// red line is also a finding in sandbox\findings).
//
// GENERIC (Dustin's rule): no campaign, PC or player name in this file. What it fires is data, dm-kit/sandbox/check.json
// (a later build that adds a tool adds its line there); the sandbox's places and people come from start.json. Both are
// deployed beside sandbox.js (Data/worlds/<world>/dm-helper/sandbox/).
//
// Run: the "Sandbox check" macro (Macros > Sandbox), or execute-macro {macroId: "Sandbox check", args: {...}}. The macro
// is only a loader for Data/worlds/<world>/dm-helper/sandbox-check.js: edit THIS file (the repo's
// dm-kit/foundry/sandbox-check.js), then run tools\deploy.ps1. Never edit the copy.
//
// actions
//   run  {dm?, force?, only?}   dm: true also sends the sandbox DM one line and waits for its reply (it spends a DM turn,
//                               so it is off by default). force: true runs while the campaign was played lately from the
//                               Gamemaster window (never while a player is logged in). only: ["<line id or group>"] fires
//                               just those (for a fix's quick look); the resets, the date switch and the campaign
//                               comparison always run.
//   list {}                     the lines it fires, in order
// Refused while any player who is not a GM is logged in, or while the active scene is a campaign scene that is being
// played (a fight on it, or a player's line reached the campaign DM in the last half hour).
// What it changes and puts back: the sandbox (reset at the start and at the end), the active scene (the hub while it
// runs, then the scene that was active), and the check's own things, removed at the end: the scenes it made (flag
// world.sandboxCheck, sandbox scenes only), the actors it hired (sandbox-flagged), the chat lines this login posted
// during the run, its card, paper and recap (the reset), its whisper and its bug report. Nothing of the campaign.
const a = (typeof args === "object" && args) ? args : (scope ?? {});
const act = String(a.action ?? "run").trim().toLowerCase();
if (!game.user.isGM) return "GM only";

const lc = s => String(s ?? "").trim().toLowerCase();
const DATA = `worlds/${game.world.id}/dm-helper/sandbox`;
const BRIDGE = "http://127.0.0.1:30777";
const HELPER = "DM Helper (Sandbox)", CAMP_HELPER = "DM Helper";
const TAG = "zz Sandbox check";
const BUG_MARK = "zz Sandbox check: a test of the bug command, taken out again at once";   // the same words as sandbox_check.py
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function json(name) {
  const r = await fetch(`${DATA}/${name}?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`${DATA}/${name} not found: run tools\\deploy.ps1`);
  return r.json();
}

// ---------- pure helpers (tested by tools/test/sandbox-check.test.mjs) ----------
const PLACEHOLDER = /\{([A-Za-z][A-Za-z0-9]*)\}/g;
const escRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// {name} in a line's text becomes its value; in a regular expression (re) the value is escaped. A name with no value
// is left as it is and kept in missing, so the line goes red saying what it needed.
function fillText(s, vals, missing, re = false) {
  return String(s).replace(PLACEHOLDER, (m, k) => {
    const v = vals[k];
    if (v === undefined || v === null || v === "") { missing.add(k); return m; }
    return re ? escRe(v) : String(v);
  });
}
function fill(v, vals, missing = new Set()) {
  if (typeof v === "string") return fillText(v, vals, missing);
  if (Array.isArray(v)) return v.map(x => fill(x, vals, missing));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x, vals, missing)]));
  return v;
}
const short = (s, n = 300) => { const t = String(s ?? "").replace(/\s*\n\s*/g, " / ").trim(); return t.length > n ? t.slice(0, n - 3) + "..." : t; };
// a tool's answer that says it did not work, whatever the line looks for: a WARNING line, a refusal, a stop, GM only
const DEFAULT_BAD = /^(WARNING\b|Refused\b|STOPPED\b|GM only$)/m;
// a Do line's results are a fault when none came back, or one says failed or refused and the line does not mean to be
// refused here (refusal: true in check.json: Advantage with no fight on, #86; a spend note with nobody playing the copy, #99)
const doFault = (res, line) => !res?.length || (!line?.refusal && res.some(x => /^(failed|refused)\b/i.test(String(x.result ?? ""))));
// {state: "ok" | "fail", detail}: green when the answer is not bad and matches the line's expect
function judge(answer, line, vals = {}, macroName = line?.macro) {
  const text = String(answer ?? "");
  const first = text.split("\n")[0];
  const missing = new Set();
  if (!text.trim()) return line.empty ? { state: "ok", detail: "no answer, as it should be" } : { state: "fail", detail: "the answer was empty" };
  if (macroName && (first.startsWith(`${macroName} error:`) || first.startsWith(`${macroName} file missing`) || first.startsWith(`${macroName} threw:`)))
    return { state: "fail", detail: short(text) };
  const badRe = line.bad ? new RegExp(fillText(line.bad, vals, missing, true), "im") : DEFAULT_BAD;
  if (missing.size) return { state: "fail", detail: `needs ${[...missing].map(k => `{${k}}`).join(", ")}` };
  const hit = badRe.exec(text);
  if (hit) return { state: "fail", detail: `the answer says "${short(hit[0], 60)}": ${short(text)}` };
  if (line.expect) {
    const re = new RegExp(fillText(line.expect, vals, missing, true), "m");
    if (missing.size) return { state: "fail", detail: `needs ${[...missing].map(k => `{${k}}`).join(", ")}` };
    if (!re.test(text)) return { state: "fail", detail: `not the answer it should give (it should match ${line.expect}): ${short(text)}` };
  }
  return { state: "ok", detail: short(text) };
}
// the values a line's save keeps: {name: first group}, and the names it could not read
function saves(text, save = {}) {
  const got = {}, lost = [];
  for (const [k, re] of Object.entries(save ?? {})) {
    const m = new RegExp(re, "m").exec(String(text ?? ""));
    if (m && m[1]) got[k] = m[1]; else lost.push(k);
  }
  return { got, lost };
}
// only: line ids or group names, any case; none: every line
const picked = (line, only) => !only?.length || only.some(o => lc(o) === lc(line.id) || lc(o) === lc(line.group));
// why the check may not run now, or null
function refusal({ players = [], campaignActive = false, combat = false, playerSeconds = null, window = 1800, force = false, unknown = null } = {}) {
  if (players.length) return `Refused: ${players.join(", ")} ${players.length > 1 ? "are" : "is"} logged in. The Sandbox check runs only with nobody playing: it resets the sandbox and moves the active scene.`;
  if (!campaignActive || force) return null;
  if (combat) return "Refused: a fight is running on the active campaign scene. Run the Sandbox check when the game is over (force: true runs it anyway).";
  if (unknown) return `Refused: the active scene is a campaign scene, and the DM bridge did not say whether the campaign is being played (${unknown}). Start Malus starts the bridge; force: true runs the check anyway.`;
  if (playerSeconds !== null && playerSeconds !== undefined && Number(playerSeconds) < window)
    return `Refused: the campaign is being played (a player's line reached the campaign DM ${Math.max(1, Math.round(Number(playerSeconds) / 60))} min ago, and the active scene is a campaign scene). Run the Sandbox check when the game is over (force: true runs it anyway).`;
  return null;
}
// what differs between two records of the campaign: ["path: before -> after"]
function diff(x, y, where = "") {
  if (JSON.stringify(x) === JSON.stringify(y)) return [];
  if (x && y && typeof x === "object" && typeof y === "object" && !Array.isArray(x) && !Array.isArray(y)) {
    const out = [];
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) out.push(...diff(x[k], y[k], where ? `${where}.${k}` : k));
    return out;
  }
  return [`${where || "(all)"}: ${short(JSON.stringify(x), 120)} -> ${short(JSON.stringify(y), 120)}`];
}
const DOOR_STATES = { 0: "closed", 1: "open", 2: "locked" };
// ---------- end of pure helpers ----------

const isSandboxScene = s => !!s?.getFlag?.("world", "tutorial");
const isCopy = x => { const of = x?.getFlag?.("world", "tutorialOf"); return !!x?.getFlag?.("world", "tutorialCopy") && !!of && of !== x.id; };
const firstWord = s => String(s ?? "").trim().split(/\s+/)[0];
const camp = () => game.journal.getName(CAMP_HELPER);
const sand = () => game.journal.getName(HELPER);
const parked = () => camp()?.getFlag("world", "dmHelperParked") ?? null;
async function waitFor(fn, ms, step = 300) {
  const end = Date.now() + ms;
  for (;;) {
    try { const v = await fn(); if (v) return v; } catch (e) { /* not yet */ }
    if (Date.now() >= end) return null;
    await sleep(step);
  }
}
async function macro(name, args, seconds = 60) {
  const m = game.macros.getName(name);
  if (!m) return { missing: true, text: `there is no macro called "${name}"` };
  try {
    const late = Symbol("late");
    const r = await Promise.race([Promise.resolve(m.execute({ args })), sleep(seconds * 1000).then(() => late)]);
    if (r === late) return { late: true, text: `${name} threw: no answer in ${seconds} s (it may still be running)` };
    return { text: String(r ?? "") };
  } catch (e) { return { text: `${name} threw: ${e.message}` }; }
}
async function bridgeCall(path, body, ms = 20000) {
  try {
    const r = await fetch(BRIDGE + path, body === undefined ? { cache: "no-store", signal: AbortSignal.timeout(ms) }
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
    let data = null;
    try { data = await r.json(); } catch (e) { data = null; }
    return { ok: r.ok && data !== null, status: r.status, data, error: r.ok ? (data === null ? "the answer was not JSON" : null) : `HTTP ${r.status}` };
  } catch (e) { return { ok: false, status: 0, data: null, error: e?.name === "TimeoutError" ? `no answer in ${Math.round(ms / 1000)} s` : "the DM bridge is not running (Start Malus starts it)" }; }
}

// the campaign as it stands: what nothing in the sandbox may change (as the build 1 test records it)
function snapCampaign() {
  const h = s => { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x; };
  const J = o => JSON.stringify(o ?? null);
  const c = camp(), p = parked();
  const cf = foundry.utils.deepClone(c?.flags?.world ?? {}); delete cf.dmHelperParked;
  const flags = Object.fromEntries(Object.entries(cf).map(([k, v]) => [k, h(J(v))]));
  const sb = x => ["sandbox", "tutorialNPC", "tutorialCopy"].some(k => x.getFlag?.("world", k));
  const pcs = Object.fromEntries(game.actors.filter(x => x.type === "character" && !sb(x)).map(x => [x.id, {
    name: x.name, system: h(J(x.toObject().system)), items: h(J(x.items.map(i => i.toObject()))), effects: x.effects.size }]));
  const journals = Object.fromEntries(["Party ledger", "Places you know", "Party notes", "Places you've been", "People you've met"].map(n => {
    const j = game.journal.getName(n); return [n, j ? h(J(j.pages.map(pg => [pg.name, pg.text?.content ?? ""]))) : null]; }));
  const scenes = Object.fromEntries(game.scenes.filter(s => !isSandboxScene(s)).map(s => [s.id, `${s.name}: ${s.tokens.size} tokens, ${s.walls.size} walls, ${s.lights.size} lights, ${s.notes.size} pins`]));
  const actors = game.actors.filter(x => !sb(x)).map(x => x.id).sort().join(",");
  const clocks = globalThis.clockDatabase ? [...globalThis.clockDatabase.values()].filter(k => !/^sandbox:/i.test(k.name ?? ""))
    .map(k => `${k.name} ${k.value}/${k.max}${k.private ? " private" : ""}`).sort() : null;
  return { campaignTime: p ? Number(p.t) : game.time.worldTime, helperFlags: flags, helperPages: h(J(c?.pages.map(pg => pg.toObject()) ?? [])),
    pcs, journals, scenes, actors: h(actors), clocks };
}

const results = [];
const add = (id, group, name, state, detail, fix = "") => { results.push({ id, group, name, state, detail: String(detail ?? ""), fix }); return state === "ok"; };

switch (act) {

case "list": {
  const C = await json("check.json");
  return [`Sandbox check: ${C.lines.length} tool lines and ${C.bridge.length} bridge endpoints, in this order:`,
    ...C.lines.map(l => `${l.id} (${l.group}): ${l.name}`), `bridge: ${C.bridge.map(b => b.path).join(", ")}`].join("\n");
}

case "run": {
  const t0 = Date.now();
  const players = game.users.filter(u => u.active && !u.isGM).map(u => u.name);
  if (players.length) return refusal({ players });
  const C = await json("check.json"), S = await json("start.json");
  const hub0 = game.scenes.find(s => isSandboxScene(s) && s.getFlag("world", "sandboxFixed") === "hub");
  if (!sand() || !hub0) return "There is no sandbox yet: the Sandbox setup macro (build) makes it, with nobody playing.";
  const wasActive = game.scenes.active ?? null;
  const st = await bridgeCall("/sandbox-check");
  const why = refusal({ campaignActive: !!wasActive && !isSandboxScene(wasActive),
    combat: game.combats.some(c => c.started && c.scene?.id === wasActive?.id), playerSeconds: st.data?.campaign_player_seconds,
    window: st.data?.player_window ?? 1800, force: !!a.force, unknown: st.ok && st.data?.ok ? null : (st.error ?? st.data?.error ?? "no answer") });
  if (why) return why;
  const only = [].concat(a.only ?? []).map(String).filter(Boolean);

  const before = snapCampaign();
  const chatBefore = new Set(game.messages.map(m => m.id));
  const madeIds = new Set(), tempActors = new Set();
  let whisperId = null;
  const vals = { tag: TAG, ready: `${TAG}: inn` };

  try {
    // ---------- 1. a clean start ----------
    const left = game.scenes.filter(s => isSandboxScene(s) && s.getFlag("world", "sandboxCheck"));
    if (left.length) await Scene.deleteDocuments(left.map(s => s.id));
    const r0 = await macro("Sandbox setup", { action: "reset" }, 300);
    if (r0.late) throw new Error("the reset before the check took more than 300 s and may still be running, so no tool was fired");
    add("reset-start", "Sandbox", "reset to the stocked start (before)", /^Sandbox reset to the stocked start:/.test(r0.text) && !/^WARNING/m.test(r0.text) ? "ok" : "fail",
      `${left.length ? `${left.length} scene(s) left by an earlier check removed. ` : ""}${short(r0.text, 600)}`,
      r0.missing ? "The Sandbox setup macro is missing: tools\\deploy.ps1 puts it back." : "");

    // ---------- 2. the date switch, into the sandbox ----------
    const hub = game.scenes.get(hub0.id);
    const sbTime = sand()?.getFlag("world", "sandboxTime")?.t;
    if (!isSandboxScene(wasActive)) {
      await hub.activate();
      const done = await waitFor(() => parked() && game.time.worldTime === Number(sbTime), 30000);
      const p = parked();
      add("date-in", "Date", "the date switch into the sandbox", done && Number(p?.t) === before.campaignTime ? "ok" : "fail",
        done ? `the campaign's date (${before.campaignTime}) is parked and the calendar shows the sandbox's (${game.time.worldTime})`
          : `30 s after the hub became active: parked ${p ? Number(p.t) : "nothing"}, the calendar at ${game.time.worldTime}, the sandbox's date ${sbTime}`,
        "The table's Gamemaster window does the switch (space.js): reload it (F5) and run the check again.");
    } else {
      if (wasActive.id !== hub.id) await hub.activate();
      add("date-in", "Date", "the date switch into the sandbox", Number(parked()?.t) === before.campaignTime ? "ok" : "fail",
        `a sandbox scene was already active: the campaign's date is parked at ${parked() ? Number(parked().t) : "nothing"}; the way out and back is checked at the end`);
    }
    await waitFor(async () => { const r = await bridgeCall("/hand"); const t = r.data?.table?.tutorial; return t && t.scene === hub.name && t.seen_ago < 15; }, 20000, 1000);

    // ---------- 3. what the lines need ----------
    const copies = game.actors.filter(isCopy);
    const H = S.hub ?? {};
    const lockedName = H.lockedDoor?.name;
    const hiddenName = (H.hidden ?? [])[0]?.name;
    const light = hub.lights.find(l => !l.getFlag("world", "sandboxDark") && !l.config?.negative && !l.hidden);
    Object.assign(vals, { hub: hub.name, hubId: hub.id, copy: copies[0]?.name, copyFirst: firstWord(copies[0]?.name),
      door: hub.walls.some(w => w.door && w.getFlag("world", "dmHelperName") === lockedName) ? lockedName : null,
      hidden: hiddenName && hub.tokens.some(t => t.name === hiddenName) ? hiddenName : null, light: light?.id ?? null });
    const files = await bridgeCall("/sandbox-check", { op: "files", hub: hub.name, at: [4, 4] });
    if (files.ok && files.data?.ok) Object.assign(vals, { card: files.data.card.slug, person: files.data.card.name, paper: files.data.paper, recap: files.data.recap });
    add("files", "Sandbox", "the check's own card, paper and recap", files.ok && files.data?.ok ? "ok" : "fail",
      files.ok ? (files.data?.ok ? `card "${vals.person}", a paper pinned on "${hub.name}", a recap` : files.data?.error) : files.error,
      "The bridge writes them (POST /sandbox-check): is it running, and is it the deployed one?");
    const lacking = ["copy", "door", "hidden", "light"].filter(k => !vals[k]);
    if (lacking.length) add("values", "Sandbox", "what the stocked start should hold", "fail", `not found on the sandbox: ${lacking.join(", ")} (a copy, the locked door, the hidden creature, a light on the hub)`,
      "A fresh build makes them: Sandbox setup build, with nobody playing.");

    // ---------- 4. every tool once ----------
    for (const line of C.lines) {
      if (!picked(line, only)) continue;
      const fail = (detail, fix = "") => add(line.id, line.group, line.name, "fail", detail, fix);
      const missing = new Set();
      const largs = fill(line.args ?? {}, vals, missing), ldo = line.do ? fill(line.do, vals, missing) : null;
      const lstate = line.state ? fill(line.state, vals, missing) : null, lmade = line.made ? fill(line.made, vals, missing) : null;
      if (missing.size) { fail(`needs ${[...missing].map(k => `{${k}}`).join(", ")}, which an earlier line or the sandbox did not give`); continue; }
      let text = "";
      if (line.macro) {
        const r = await macro(line.macro, ["DM Helper", "Scene Maker"].includes(line.macro) ? { space: "sandbox", ...largs } : largs, line.seconds ?? 60);
        if (r.missing) { fail(r.text, `The "${line.macro}" macro is missing or renamed. tools\\deploy.ps1 makes a managed macro again under its own name.`); continue; }
        text = r.text;
      } else if (ldo) {
        const r = await bridgeCall("/do", { mode: "tutorial", lines: ldo }, 90000);
        if (!r.ok) { fail(`the bridge did not run the line: ${r.error}${r.data?.why ? ` (${r.data.why})` : ""}`); continue; }
        const res = r.data?.results ?? [];
        text = res.map(x => `${x.text}: ${x.result}`).join("\n");
        // refusal: true (check.json): the line is meant to be refused here; expect says how
        if (doFault(res, line)) { fail(short(text || "no result came back"), "Do lines run in the table's Gamemaster window (do.js): is it open on the hub?"); continue; }
      }
      // what the call made is the check's to take out at the end, whatever its answer said
      const sv = saves(text, line.save);
      if (line.temp?.actor) { const miss = new Set(), id = fill(line.temp.actor, { ...vals, ...sv.got }, miss); if (!miss.size) tempActors.add(id); }
      const made = lmade ? game.scenes.find(x => x.name === lmade) : null;
      if (made && isSandboxScene(made)) { madeIds.add(made.id); await made.setFlag("world", "sandboxCheck", true); }
      const j = judge(text, line, vals);
      if (j.state !== "ok") { fail(j.detail); continue; }
      Object.assign(vals, sv.got);
      if (sv.lost.length) { fail(`${j.detail} (but its ${sv.lost.join(", ")} could not be read from it)`); continue; }
      if (lmade) {
        if (!made) { fail(`no scene "${lmade}" was made: ${j.detail}`); continue; }
        if (!isSandboxScene(made)) { fail(`"${lmade}" was made as a CAMPAIGN scene, not a sandbox one (it was left as it is): ${j.detail}`, "The space reached the tool but not its scene flags: tell Claude."); continue; }
      }
      if (lstate) {
        const sc = () => game.scenes.get(hub.id);
        let ok = true, what = "";
        if (lstate.door) {
          const [label, want] = lstate.door;
          const w = () => sc().walls.find(x => x.door && (x.getFlag("world", "dmHelperName") === label || x.id === label));
          ok = !!(await waitFor(() => DOOR_STATES[w()?.ds] === want, 6000));
          what = `the door "${label}" is ${DOOR_STATES[w()?.ds] ?? "not there"} (should be ${want})`;
        } else if (lstate.light) {
          const [id, hidden] = lstate.light;
          ok = !!(await waitFor(() => sc().lights.get(id)?.hidden === hidden, 6000));
          what = `light ${id} is ${sc().lights.get(id) ? (sc().lights.get(id).hidden ? "off" : "on") : "not there"} (should be ${hidden ? "off" : "on"})`;
        } else if (lstate.token) {
          const [name, hidden] = lstate.token;
          const t = () => sc().tokens.find(x => x.name === name);
          ok = !!(await waitFor(() => t()?.hidden === hidden, 6000));
          what = `"${name}" is ${t() ? (t().hidden ? "hidden" : "shown") : "not on the hub"} (should be ${hidden ? "hidden" : "shown"})`;
        }
        if (!ok) { fail(`${short(text)}; but on the hub ${what}`); continue; }
        j.detail = `${short(text)}; on the hub ${what}`;
      }
      add(line.id, line.group, line.name, "ok", j.detail);
    }

    // ---------- 5. the bridge's own endpoints ----------
    for (const b of C.bridge ?? []) {
      if (!picked({ id: b.id, group: "Bridge" }, only)) continue;
      const r = b.post ? await bridgeCall(b.path, b.post) : await bridgeCall(b.path);
      const lacks = (b.keys ?? []).filter(k => !(r.data && k in r.data));
      add(b.id, "Bridge", `${b.post ? "POST" : "GET"} ${b.path}`, r.ok && !lacks.length ? "ok" : "fail",
        r.ok ? (lacks.length ? `the answer lacks ${lacks.join(", ")}: ${short(JSON.stringify(r.data))}` : short(JSON.stringify(r.data), 160)) : r.error);
    }

    // ---------- 6. the round trips ----------
    if (picked({ id: "trips", group: "Round trips" }, only)) {
      const G = "Round trips";
      // a paper on the hub's wall: the bridge serves it, handouts.js makes its journal and its pin
      if (vals.paper) {
        const j = await waitFor(() => game.journal.find(x => x.getFlag("world", "handout")?.id === vals.paper), 45000, 1000);
        const pin = j && await waitFor(() => game.scenes.get(hub.id).notes.find(n => n.entryId === j.id), 15000, 1000);
        add("trip-handout", G, "a paper pinned on the hub becomes a journal and a pin", j && pin ? "ok" : "fail",
          j ? (pin ? `journal "${j.name}" and its pin on "${hub.name}"` : `journal "${j.name}", but no pin on "${hub.name}"`) : "no journal for the check's paper after 45 s",
          "handouts.js in the table's Gamemaster window makes it: is that window open, and the bridge running?");
      } else add("trip-handout", G, "a paper pinned on the hub becomes a journal and a pin", "fail", "the check's paper was not written (see its line above)");
      // a recap: its journal in Sandbox recaps
      if (vals.recap) {
        const j = await waitFor(() => game.journal.find(x => x.getFlag("world", "handout")?.id === vals.recap), 45000, 1000);
        add("trip-recap", G, "a recap file becomes a journal in Sandbox recaps", j && j.folder?.name === "Sandbox recaps" ? "ok" : "fail",
          j ? `journal "${j.name}" in "${j.folder?.name ?? "no folder"}"` : "no journal for the check's recap after 45 s");
      } else add("trip-recap", G, "a recap file becomes a journal in Sandbox recaps", "fail", "the check's recap was not written (see its line above)");
      // the people journal: the check's card is met, so it has a page
      if (vals.person) {
        const page = await waitFor(() => game.journal.find(x => x.getFlag("world", "malusPeopleSandbox"))?.pages.find(p => p.name === vals.person), 45000, 1000);
        add("trip-people", G, "a met card shows in People you've met (Sandbox)", page ? "ok" : "fail",
          page ? `a page for ${vals.person}` : `no page for ${vals.person} after 45 s`, "people.js in the table's Gamemaster window keeps it, from the bridge's /people?mode=tutorial.");
      } else add("trip-people", G, "a met card shows in People you've met (Sandbox)", "fail", "the check's card was not written (see its line above)");
      // a whisper: queued, delivered to the player's chat (they are not logged in, so it waits there), then cleared
      if (vals.copyFirst) {
        const w = await bridgeCall("/sandbox-check", { op: "whisper", to: [vals.copyFirst] });
        whisperId = w.data?.id ?? null;
        let state = null, msg = null;
        if (whisperId) {
          state = await waitFor(async () => { const r = await bridgeCall("/sandbox-check", { op: "whisper-state", id: whisperId }); return /\b(shown to|chat as a whisper)\b/.test(r.data?.status ?? "") ? r.data.status : null; }, 45000, 1500);
          msg = game.messages.find(m => m.getFlag("world", "malusWhisper")?.id === whisperId);
        }
        add("trip-whisper", G, "a whisper reaches its player's chat", state && msg ? "ok" : "fail",
          !whisperId ? `not queued: ${w.error ?? w.data?.error}` : state ? `${state}${msg ? "" : " (but no chat whisper was found)"}` : "not delivered after 45 s",
          "whispers.js in the table's Gamemaster window delivers it.");
      } else add("trip-whisper", G, "a whisper reaches its player's chat", "fail", "no sandbox copy of a PC to whisper to (see the values line above)");
      // the bug command: the real /bug, then the check's own report taken out again
      const bug = await bridgeCall("/bug", { text: BUG_MARK, mode: "tutorial", user: "the Sandbox check", scene: hub.name });
      const cl = bug.data?.n ? await bridgeCall("/sandbox-check", { op: "finding-clear", n: bug.data.n }) : null;
      add("trip-bug", G, "the bug command saves a finding", bug.data?.ok && cl?.data?.removed ? "ok" : "fail",
        bug.data?.ok ? `finding #${bug.data.n} saved${cl?.data?.removed ? " and taken out again" : `, NOT taken out (${cl?.data?.error ?? cl?.error ?? "?"})`}` : `not saved: ${bug.error ?? bug.data?.error}`);
      // one line to the sandbox DM, only when asked (it spends a turn)
      if (a.dm) {
        const s0 = await bridgeCall("/state?mode=tutorial&since=999999");
        const n0 = s0.data?.count ?? 0;
        const said = await bridgeCall("/say", { mode: "tutorial", kind: "player",
          text: "[Out of character, from the automatic Sandbox check, not a player] DM, this is a test of your replies: answer with one line only, > (OOC) Sandbox check heard." });
        const reply = said.ok && await waitFor(async () => { const r = await bridgeCall(`/state?mode=tutorial&since=${n0}`); return (r.data?.history ?? []).find(e => ["dm", "error"].includes(e.role)); }, 240000, 3000);
        add("trip-dm", G, "a line to the sandbox DM gets a reply", reply?.role === "dm" ? "ok" : "fail",
          !said.ok ? `not sent: ${said.error}` : reply ? `${reply.role === "dm" ? "the DM answered" : "an error came back"}: ${short(reply.text, 200)}` : "no reply in 4 min");
      } else add("trip-dm", G, "a line to the sandbox DM gets a reply", "info", "skipped: it spends a DM turn. Run with dm: true to include it.");
    }
  } catch (e) {
    add("crashed", "Sandbox", "the check itself", "fail", `stopped part-way: ${e.message}`, "Tell Claude, with the console's error.");
  } finally {
    // each step on its own: one that throws is a red line, and the steps after it still run (the date back above all)
    const guard = async (id, what, fn) => { try { return await fn(); } catch (e) { add(id, "Sandbox", what, "fail", `it threw: ${e.message}`, "Tell Claude, with the console's error."); return null; } };
    // ---------- 7. the check's own things out, the sandbox back to its start ----------
    if (whisperId) await guard("clean-whisper", "the check's whisper taken out", async () => {
      await bridgeCall("/sandbox-check", { op: "whisper-clear", id: whisperId });
      await sleep(4000);                                 // a delivery already under way lands first
      const ws = game.messages.filter(m => m.getFlag("world", "malusWhisper")?.id === whisperId).map(m => m.id);
      if (ws.length) await ChatMessage.deleteDocuments(ws);
    });
    const mine = await guard("clean-scenes", "the check's scenes taken out", async () => {
      const ids = game.scenes.filter(s => isSandboxScene(s) && (madeIds.has(s.id) || s.getFlag("world", "sandboxCheck"))).map(s => s.id);
      if (ids.length) await Scene.deleteDocuments(ids);
      return ids;
    }) ?? [];
    const actors = await guard("clean-actors", "the check's hireling taken out", async () => {
      const party = new Set(game.users.map(u => u.character?.id).filter(Boolean));
      const ids = [...tempActors].map(id => game.actors.get(id)).filter(x => x && x.getFlag("world", "sandbox") && !isCopy(x) && !party.has(x.id)
        && !game.users.some(u => !u.isGM && x.testUserPermission?.(u, "OWNER"))).map(x => x.id);
      if (ids.length) await Actor.deleteDocuments(ids);
      return ids;
    }) ?? [];
    await bridgeCall("/sandbox-check", { op: "files-clear" });   // the reset takes them out too; this holds if it cannot run
    const r1 = await macro("Sandbox setup", { action: "reset" }, 300);
    const chat = await guard("clean-chat", "the chat lines of the run taken out", async () => {
      const ids = game.messages.filter(m => !chatBefore.has(m.id) && m.author?.id === game.user.id).map(m => m.id);
      if (ids.length) await ChatMessage.deleteDocuments(ids);
      return ids;
    }) ?? [];
    add("reset-end", "Sandbox", "reset to the stocked start (after)", /^Sandbox reset to the stocked start:/.test(r1.text) && !/^WARNING/m.test(r1.text) ? "ok" : "fail",
      `the check's own things removed: ${mine.length} scene(s), ${actors.length} actor(s), ${chat.length} chat line(s) this login posted. ${short(r1.text, 500)}`,
      r1.late ? "The reset was still running when the check went on: the campaign comparison below may have raced it. Run the check again." : "");

    // ---------- 8. the date switch, back to the campaign ----------
    await guard("date-out", "the date switch back to the campaign", async () => {
      const out = wasActive && !isSandboxScene(wasActive) ? game.scenes.get(wasActive.id)
        : game.scenes.find(s => !isSandboxScene(s) && s.navigation) ?? game.scenes.find(s => !isSandboxScene(s));
      if (!out) return add("date-out", "Date", "the date switch back to the campaign", "fail", "there is no campaign scene to switch back to");
      await out.activate();
      const back = await waitFor(() => !parked() && game.time.worldTime === before.campaignTime, 30000);
      add("date-out", "Date", "the date switch back to the campaign", back ? "ok" : "fail",
        back ? `the campaign's date is back (${game.time.worldTime}) on "${out.name}"`
          : `30 s after "${out.name}" became active: parked ${parked() ? Number(parked().t) : "nothing"}, the calendar at ${game.time.worldTime}, the campaign's date was ${before.campaignTime}`,
        "Reload the table's Gamemaster window (F5): it puts the campaign's date back. Check Malus shows it.");
      if (isSandboxScene(wasActive) && game.scenes.get(wasActive.id)) {
        await game.scenes.get(wasActive.id).activate();
        await waitFor(() => parked(), 30000);
      } else if (!wasActive) await out.update({ active: false });   // no scene was active: none is again (the date stays the campaign's)
    });

    // ---------- 9. the campaign was not touched ----------
    await guard("campaign", "the campaign was not touched", async () => {
      const changed = diff(before, snapCampaign());
      add("campaign", "Campaign", "the campaign was not touched (its helper journal, date, PCs, journals, scenes, actors, clocks)",
        changed.length ? "fail" : "ok", changed.length ? `changed: ${changed.slice(0, 8).join("; ")}${changed.length > 8 ? `; and ${changed.length - 8} more` : ""}`
          : "the same before and after", changed.length ? "Tell Claude before the next game: something in the sandbox reached the campaign." : "");
    });
  }

  // ---------- 10. the page ----------
  const green = results.filter(r => r.state === "ok").length, red = results.filter(r => r.state === "fail");
  const camp1 = results.find(r => r.id === "campaign");
  const rep = await bridgeCall("/sandbox-check", { op: "report", results, campaign: { ok: camp1?.state === "ok", detail: camp1?.detail }, dm: !!a.dm,
    seconds: Math.round((Date.now() - t0) / 1000) }, 60000);
  const page = rep.ok ? `${BRIDGE}/sandbox-check-page` : null;
  const head = red.length ? `Sandbox check: ${red.length} of ${green + red.length} lines red.` : `Sandbox check: all ${green} lines green.`;
  const lines = [head, ...red.map(r => `RED ${r.id} (${r.group}): ${r.name}: ${short(r.detail, 240)}`),
    page ? `The page: ${page}${red.length ? `; each red line is a finding (${(rep.data?.findings ?? []).map(n => `#${n}`).join(", ")})` : ""}.`
      : `The page and logs\\sandbox-check-last.json were not written (${rep.error ?? rep.data?.error}).`,
    `Took ${Math.round((Date.now() - t0) / 1000)} s.`];
  try {
    await ChatMessage.create({ whisper: [game.user.id], speaker: { alias: "Sandbox check" }, content:
      `<p><b>${foundry.utils.escapeHTML?.(head) ?? head}</b></p>${red.length ? `<ul>${red.slice(0, 12).map(r => `<li>${foundry.utils.escapeHTML?.(r.name) ?? r.name}</li>`).join("")}</ul>` : ""}` +
      (page ? `<p><a href="${page}" target="_blank">Open the page</a></p>` : "") });
  } catch (e) { /* no chat */ }
  return lines.join("\n");
}

default:
  return "Sandbox check actions: run {dm?, force?, only?} | list";
}
