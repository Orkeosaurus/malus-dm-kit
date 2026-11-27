// Hireling templates applied in full by code (issue #37 gap 3, thread "Finish the four small roadmap fixes", Dustin
// 2026-11-27 "Build it now in this thread").
//
// An Up in Arms hireling template (an Item of type "template", e.g. "Veteran of Adventures") applies itself when it
// lands on an actor: the WFRP4e system's TemplateModel.apply() asks in an ItemDialog for every choice it holds (one
// skill of a group, a talent of a group, an "or" branch of its trappings), then makes the skills, talents, traits and
// trappings in one go. A hireling made by the DM Helper on the hidden Claude login has nobody to answer those dialogs,
// so the PC step's probe (2026-11-27) found the actor got the template item alone: no skills, no trappings.
//
// applyTemplate() makes the template item with warhammer-lib's two choice windows answered by code for as long as the
// apply runs: ItemDialog.create (a skill or talent of a group) and ChoiceDecision.awaitSubmit (the trappings' and/or
// tree, its "filter" options going on to ItemDialog). Both are reached as warhammer.apps.<name>: the library is a plain
// script, so they are no globalThis property (PC step 2026-11-27). Each choice is a random pick of as many as asked (a table rule, not a book rule: the book leaves the pick
// to the GM, and these are NPCs, never a player's character). It waits for the items the template makes and says
// what it picked. Pure helpers (pickFrom, chooseTree, autoAnswer, autoChoose) are exported for tests (tools/test/template-auto.test.mjs).

import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)

const WAIT_MS = 15000;

export function pickFrom(list, count, rnd = Math.random) {
  const pool = Array.from(list ?? []);
  const n = Math.max(0, Math.min(pool.length, Number.isFinite(Number(count)) ? Number(count) : 1));
  const out = [];
  while (out.length < n) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out;
}

const nameOf = (x) => String(x?.name ?? x?.label ?? x?.text ?? x ?? "?");

// Hold host[key] with an answer by code while held; nested holds share one patch, and the last release gives the
// original back. impl(log, ...args) answers, log(line) says what it picked to every holder.
function hold(host, key, impl, picks) {
  if (!host || typeof host[key] !== "function") return () => {};
  const mark = "__malusAuto_" + key;
  if (!host[mark]) {
    const original = host[key];
    const st = { original, holds: 0, logs: new Set() };
    host[mark] = st;
    host[key] = async function (...args) { return impl((line) => { for (const l of st.logs) l.push(line); }, ...args); };
  }
  const st = host[mark];
  st.holds += 1;
  st.logs.add(picks);
  return () => {
    st.logs.delete(picks);
    st.holds -= 1;
    if (st.holds <= 0) { host[key] = st.original; delete host[mark]; }
  };
}

// ItemDialog.create(items, count, opts): one skill of a group, a specialisation, a lore's spells.
export function autoAnswer(host, picks, rnd = Math.random) {
  return hold(host, "create", (log, items, count, opts = {}) => {
    const chosen = pickFrom(items, count, rnd);
    log(`${opts?.title ? opts.title + ": " : ""}${opts?.text ? opts.text + ": " : ""}${chosen.map(nameOf).join(", ") || "nothing"}`);
    return chosen;
  }, picks);
}

// The choice tree of a template's trappings (warhammer-lib ChoiceModel.compileTree(): structure nodes "and", "or",
// "option"): every branch of an "and", one branch of an "or" by dice. Returns the chosen option ids.
export function chooseTree(node, rnd = Math.random, picked = [], out = new Set()) {
  if (!node) return out;
  if (node.type === "option") out.add(node.id);
  else if (node.type === "or") { const [one] = pickFrom(node.options ?? [], 1, rnd); if (one) { picked.push(one); chooseTree(one, rnd, picked, out); } }
  else for (const o of node.options ?? []) chooseTree(o, rnd, picked, out);
  return out;
}

// ChoiceDecision.awaitSubmit(choices, options): the trappings form. Answers as its Submit does: the tree's options
// that are chosen (warhammer-lib src/apps/choice-decision.js).
export function autoChoose(host, picks, rnd = Math.random) {
  return hold(host, "awaitSubmit", (log, choices) => {
    if (!choices?.options?.length) return [];
    const tree = choices.compileTree();
    const picked = [];
    const ids = tree.options.length === 1 ? new Set([tree.options[0].id]) : chooseTree(tree.structure, rnd, picked);
    const chosen = tree.options.filter((o) => ids.has(o.id));
    const label = (n) => n.type === "option" ? nameOf(tree.options.find((o) => o.id === n.id) ?? n) : (n.options ?? []).map(label).join(" and ");
    if (picked.length) log(`trappings: ${picked.map(label).join("; ")}`);
    return chosen;
  }, picks);
}

const libApp = (name) => globalThis.warhammer?.apps?.[name] ?? globalThis[name];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Make the template on the actor and wait for what it makes. Returns { made, picks, waiting } where made is the names
// of the items the template made, picks what code chose, and waiting true when nothing came in WAIT_MS (a choice this
// code does not answer).
export async function applyTemplate(actor, itemData, { dialog = libApp("ItemDialog"), decision = libApp("ChoiceDecision"), wait = WAIT_MS, rnd = Math.random, pause = sleep } = {}) {
  const picks = [];
  const releases = [autoAnswer(dialog, picks, rnd), autoChoose(decision, picks, rnd)];
  try {
    const [tpl] = await actor.createEmbeddedDocuments("Item", [itemData]);
    const id = tpl?.id;
    const mine = () => actor.items.filter((i) => id && i.getFlag?.("wfrp4e", "fromTemplate") === id);
    const until = Date.now() + wait;
    while (!mine().length && Date.now() < until) await pause(250);
    const made = mine().map((i) => i.name);
    return { made, picks, waiting: !made.length, name: tpl?.name ?? itemData?.name };
  } finally {
    releases.forEach((r) => r());
  }
}

// One line for the DM Helper's hire reply.
export function templateNote(r) {
  if (!r) return "";
  if (r.waiting) return `, template "${r.name}" added but its skills and trappings did not come (a choice no code answers: give them by hand)`;
  const picked = r.picks.length ? `; picked by dice: ${r.picks.join("; ")}` : "";
  return `, template "${r.name}" applied (${r.made.length} items: ${r.made.join(", ")}${picked})`;
}

globalThis.MalusTemplates = { applyTemplate, templateNote, pickFrom, autoAnswer, autoChoose, chooseTree };
