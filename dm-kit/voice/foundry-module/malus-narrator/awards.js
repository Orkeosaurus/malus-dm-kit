// Malus Narrator: XP by the book, with Dustin's OK (issue #97, brief project-files/briefs/xp-by-the-book.md; his five
// answers, "recc", 2026-12-04).
// The DM proposes the night's XP (and at an adventure's end a Fate or Resilience rise) as Do lines; in the campaign the
// bridge holds them (panel\awards.py) instead of running them. This file shows the proposal on a card where the game's
// owner is now: a human GM login, or the owner's seat while no such window is open (#168, party.js ownerHere; never the
// hidden Claude login, never another player's window): one row per award, grouped
// by PC with each PC's XP now and after, an amount box (0 to 1000 in steps of 5; 0 strikes the row), a strike toggle,
// Approve and Later. It reads the bridge directly (GET /awards), never over the players' relay, which does not carry
// /awards at all. Approve sends Dustin's amounts and strikes; the bridge runs the kept rows through do.js, one chore.
// After Later the card comes back when this window next loads and at the next session's start (the bridge's
// session_mark). "XP waiting" sits in the Talk to the DM panel's title bar while a proposal is open.
// The tripwire: this window notices a PC's XP total rising outside an approved award (do.js marks those with the
// update option malusAward) in an "ask" space, and shows Dustin one notice. Nothing is undone. A player spending XP
// changes "spent", never the total.
// Tests: tools/test/awards.test.mjs; in Foundry dm-kit/build-test/xp-by-the-book/.
// Campaign-neutral: no scene, actor or plot name in this file.
import { setInterval } from "./clock.js";
import { normName } from "./do.js";
import { isPC, ownerHere } from "./party.js";
import { isSandboxActor } from "./space.js";

const BRIDGE = "http://127.0.0.1:30777";
const MODES = ["campaign", "tutorial"];
const POLL_MS = 5000;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- pure parts (tools/test/awards.test.mjs) ----------
// Who sees the card and approves now (the bridge looks for itself too, awards.approver_refused).
export const canSeeCard = (user) => ownerHere(user);

// An amount the card may send for a row of this kind: xp 0 to 1000 in steps of 5, Fate or Resilience 0 to 5 (0 strikes).
export function clampAmount(kind, value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return null;
  if (kind === "xp") return Math.min(1000, Math.max(0, Math.round(n / 5) * 5));
  return Math.min(5, Math.max(0, n));
}

// The card's model: the rows grouped by PC in order, each PC's XP now (xpOf(pc), or null when the sheet is not found)
// and after, counting only the rows not struck, at the amounts on the card. edits: {rowId: {amount?, struck?}}.
export function cardModel(view, xpOf = () => null, edits = {}) {
  const groups = [];
  for (const r of view?.rows ?? []) {
    let g = groups.find((x) => normName(x.pc) === normName(r.pc));
    if (!g) groups.push(g = { pc: r.pc, rows: [], now: xpOf(r.pc), add: 0, stats: [] });
    const e = edits[r.id] ?? {};
    const amount = e.amount ?? r.amount;
    const struck = !!e.struck || amount === 0;
    g.rows.push({ ...r, amount, struck, changed: amount !== r.amount });
    if (!struck && r.kind === "xp") g.add += amount;
    if (!struck && r.kind !== "xp") g.stats.push(`${r.kind} +${amount}`);
  }
  for (const g of groups) g.after = g.now === null ? null : g.now + g.add;
  return groups;
}

// What Approve sends: every row Dustin changed or struck (the rest are kept as they are).
export function approveRows(view, edits = {}) {
  return (view?.rows ?? []).flatMap((r) => {
    const e = edits[r.id];
    if (!e) return [];
    const out = { id: r.id };
    if (e.struck) out.struck = true;
    if (e.amount !== undefined && e.amount !== r.amount) out.amount = e.amount;
    return Object.keys(out).length > 1 ? [out] : [];
  });
}

// The tripwire: did the XP total rise outside an approved award? The rise, or 0.
export function riseOutside(before, after, options) {
  if (options?.malusAward) return 0;
  const b = Number(before), a = Number(after);
  return Number.isFinite(b) && Number.isFinite(a) && a > b ? a - b : 0;
}

// Should a card set aside with Later open again? On a new proposal, or a new session.
export const reopens = (view, laterOf) => !!view?.open && (!laterOf || laterOf.id !== view.id || laterOf.mark !== view.session_mark);

// ---------- in Foundry ----------
const views = { campaign: null, tutorial: null };
let box = null, mark = null, shownMode = null, edits = {}, later = {}, totals = new Map();
const notices = [];

async function call(path, body) {
  const r = await fetch(BRIDGE + path, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  return r.json();
}

// the PC's sheet for a name the DM wrote, in the proposal's space (the sandbox's copies there, the campaign's PCs here)
function actorFor(name, mode) {
  const n = normName(name);
  const all = game.actors.filter((a) => a.type === "character" && !a.getFlag?.("world", "fallen") && isSandboxActor(a) === (mode === "tutorial"));
  return all.find((a) => normName(a.name) === n) ?? all.find((a) => normName(a.name).startsWith(n)) ?? null;
}
const xpOf = (mode) => (pc) => {
  const t = actorFor(pc, mode)?.system?.details?.experience?.total;
  return t === undefined ? null : Number(t);
};

function build() {
  const css = document.createElement("style");
  css.textContent = `
  #malus-awards{position:fixed;left:50%;top:8%;transform:translateX(-50%);z-index:1001;width:560px;max-width:94vw;max-height:82vh;
    overflow:auto;padding:14px 16px 12px;background:#1d1a16f8;color:#eadfc8;border:2px solid #c9a24a;border-radius:10px;
    box-shadow:0 6px 30px #000c;font-family:var(--font-body, serif)}
  #malus-awards[hidden]{display:none}
  #malus-awards h2{margin:0 0 4px;border:none;color:#f1d79a;font-size:21px;text-align:center}
  #malus-awards .ma-sub{text-align:center;font-size:12px;opacity:.8;margin:0 0 8px}
  #malus-awards h3{margin:10px 0 4px;border-bottom:1px solid #3a3127;color:#f1d79a;font-size:16px}
  #malus-awards h3 small{float:right;color:#eadfc8;font-size:13px}
  #malus-awards .ma-row{display:flex;align-items:center;gap:8px;padding:3px 0}
  #malus-awards .ma-row.ma-struck .ma-why{text-decoration:line-through;opacity:.5}
  #malus-awards .ma-why{flex:1;font-size:13px}#malus-awards .ma-err{display:block;color:#f08a7a;font-size:12px}
  #malus-awards input[type=number]{width:70px;color:#1d1a16}
  #malus-awards .ma-buttons{display:flex;gap:8px;margin-top:12px}#malus-awards .ma-buttons button{flex:1;line-height:30px}
  #malus-awards .ma-msg{color:#f08a7a;font-size:13px;margin-top:6px}
  #malus-dm .ma-mark{margin-left:6px;padding:0 5px;border-radius:4px;background:#c9a24a;color:#1d1a16;font-size:11px;cursor:pointer}`;
  document.head.appendChild(css);
  box = document.createElement("section");
  box.id = "malus-awards";
  box.hidden = true;
  document.body.appendChild(box);
  box.addEventListener("change", (ev) => {
    const row = ev.target.closest("[data-row]");
    if (!row) return;
    const id = row.dataset.row, kind = row.dataset.kind;
    edits[id] = edits[id] ?? {};
    if (ev.target.type === "checkbox") edits[id].struck = ev.target.checked;
    else edits[id].amount = clampAmount(kind, ev.target.value) ?? 0;
    draw();
  });
  box.addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-act]");
    if (b) act(b.dataset.act);
  });
}

function draw(msg = "") {
  const v = views[shownMode];
  if (!box || !v?.open) { if (box) box.hidden = true; return; }
  const groups = cardModel(v, xpOf(shownMode), edits);
  box.innerHTML = `<h2>The night's XP: for your OK</h2>
    <p class="ma-sub">${shownMode === "tutorial" ? "Sandbox. " : ""}Proposed by the DM since ${esc(v.since)}. Nothing is on the sheets until you approve; the table hears it after.</p>
    ${groups.map((g) => `<h3>${esc(g.pc)}<small>${g.now === null ? "sheet not found" : `XP ${g.now} → ${g.after}`}${g.stats.length ? `; ${esc(g.stats.join(", "))}` : ""}</small></h3>
      ${g.rows.map((r) => `<div class="ma-row${r.struck ? " ma-struck" : ""}" data-row="${esc(r.id)}" data-kind="${esc(r.kind)}">
        <span class="ma-why">${r.kind === "xp" ? "" : `<b>${esc(r.kind)}</b> `}${esc(r.reason || "(no reason given)")}${r.error ? `<span class="ma-err">Not on the sheet: ${esc(r.error)}</span>` : ""}</span>
        <input type="number" min="0" max="${r.kind === "xp" ? 1000 : 5}" step="${r.kind === "xp" ? 5 : 1}" value="${r.amount}">
        <label><input type="checkbox" ${r.struck ? "checked" : ""}> strike</label></div>`).join("")}`).join("")}
    ${msg ? `<p class="ma-msg">${esc(msg)}</p>` : ""}
    <div class="ma-buttons"><button data-act="approve">Approve</button><button data-act="later">Later</button></div>`;
  box.hidden = false;
}

function drawMark() {
  const head = document.querySelector("#malus-dm header h3");
  const open = MODES.some((m) => views[m]?.open);
  if (!head) return;
  if (!mark) {
    mark = document.createElement("span");
    mark.className = "ma-mark";
    mark.textContent = "XP waiting";
    mark.title = "The DM's XP proposal is waiting for your OK";
    mark.onclick = (ev) => { ev.stopPropagation(); openCard(); };
  }
  if (open && !mark.isConnected) head.after(mark);
  if (!open && mark.isConnected) mark.remove();
}

export function openCard(mode = null) {
  if (!canSeeCard(game.user)) return false;
  shownMode = mode ?? MODES.find((m) => views[m]?.open) ?? null;
  if (!shownMode) return false;
  if (!box) build();
  draw();
  return true;
}

async function act(what) {
  const v = views[shownMode];
  if (!v) return;
  if (what === "later") {
    later[shownMode] = { id: v.id, mark: v.session_mark };
    box.hidden = true;
    call("/awards", { mode: shownMode, op: "later", user: game.user.name }).catch(() => {});
    return;
  }
  let r;
  try {
    r = await call("/awards", { mode: shownMode, op: "approve", rev: v.rev, rows: approveRows(v, edits),
      user: game.user.name, user_id: game.user.id, gm: game.user.isGM === true });
  } catch { return draw("The DM's bridge isn't reachable. Start it with the Start Malus shortcut."); }
  if (r?.rows) views[shownMode] = { ...v, ...r };
  if (!r?.ok) return draw(r?.error ?? "Not approved.");
  edits = {};
  if (r.failed?.length) return draw(`${r.failed.length} row(s) did not reach the sheet and stay here.`);
  box.hidden = true;
  drawMark();
  ui.notifications.info("XP approved: the DM tells the table.");
}

// the owner is at another login now (a Gamemaster window opened): this one shows nothing of it
function putAway() {
  if (box) box.hidden = true;
  for (const m of MODES) views[m] = null;
  later = {}; edits = {};
  drawMark();
}

export async function poll() {
  if (!canSeeCard(game.user)) return putAway();
  for (const m of MODES) {
    let v;
    try { v = await call(`/awards?mode=${m}`); } catch { continue; }
    if (!canSeeCard(game.user)) return putAway();       // a Gamemaster window opened while the bridge answered
    const old = views[m];
    views[m] = v;
    if (old && old.rev !== v.rev && shownMode === m && box && !box.hidden) draw();   // rows came while it was open
    // it opens when rows arrive (and on this window's first look); after Later only for a new proposal or session
    if (v.open && (!box || box.hidden) && reopens(v, later[m]) && (!old?.open || old.rev !== v.rev || later[m])) {
      later[m] = null;
      openCard(m);
    }
  }
  drawMark();
}

function seedTotals() {
  for (const a of game.actors) if (a.type === "character") totals.set(a.id, Number(a.system?.details?.experience?.total ?? 0));
}

function onUpdateActor(actor, change, options) {
  if (actor?.type !== "character") return;
  const after = foundry.utils.getProperty(change ?? {}, "system.details.experience.total");
  if (after === undefined) return;
  const before = totals.get(actor.id);
  totals.set(actor.id, Number(after));
  const mode = isSandboxActor(actor) ? "tutorial" : "campaign";
  if (views[mode]?.gate !== "ask" || before === undefined || !canSeeCard(game.user) || !(game.user.isGM || isPC(actor))) return;
  const rise = riseOutside(before, after, options);
  if (!rise) return;
  const text = `XP on ${actor.name} rose by ${rise} outside an approved award.`;
  notices.push({ at: Date.now(), actor: actor.name, rise, text });
  ui.notifications.warn(text, { permanent: true });
}

// The PC test's look into this window (dm-kit/build-test/xp-by-the-book/): a GM login asks on the module's socket,
// { malusAwardsProbe: { id, to } }, and the window of user `to` answers what its card shows. Read-only.
function onProbe(msg, sender) {
  const q = msg?.malusAwardsProbe;
  if (!q || q.to !== game.user.id || !game.users.get(sender ?? q.from)?.isGM) return;
  game.socket.emit("module.malus-narrator", { malusAwardsProbeReply: { id: q.id, user: game.user.name,
    card: globalThis.MalusAwards?.view?.() ?? null, marked: !!mark?.isConnected, notices: [...notices],
    windows: Object.values(ui.windows ?? {}).map((w) => String(w.title ?? ""))
      .concat([...(foundry.applications?.instances?.values?.() ?? [])].map((a) => String(a.title ?? ""))) } });
}

export function initAwards({ every = setInterval } = {}) {
  if (game.user.name === "Claude") return;
  game.socket.on("module.malus-narrator", (msg, sender) => { try { onProbe(msg, sender); } catch (e) { console.warn("Malus DM | XP probe failed", e); } });
  seedTotals();
  Hooks.on("updateActor", (a, c, o) => { try { onUpdateActor(a, c, o); } catch (e) { console.warn("Malus DM | XP tripwire failed", e); } });
  Hooks.on("createActor", (a) => { if (a.type === "character") totals.set(a.id, Number(a.system?.details?.experience?.total ?? 0)); });
  every(() => poll().catch(() => {}), POLL_MS);
  poll().catch(() => {});
  globalThis.MalusAwards = { build: "awards 2026-12-30", poll, open: openCard, act,
    view: () => (box && !box.hidden ? { mode: shownMode, text: box.innerText, rows: views[shownMode]?.rows ?? [] } : null),
    set: (id, amount) => { const r = views[shownMode]?.rows?.find((x) => x.id === id); edits[id] = { ...(edits[id] ?? {}), amount: clampAmount(r?.kind ?? "xp", amount) }; draw(); },
    strike: (id) => { edits[id] = { ...(edits[id] ?? {}), struck: true }; draw(); },
    marked: () => !!mark?.isConnected, notices: () => [...notices] };
  console.log("Malus DM | XP awards ready");
}
