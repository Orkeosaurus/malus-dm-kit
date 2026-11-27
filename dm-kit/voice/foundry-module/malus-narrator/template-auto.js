// Hireling templates applied in full by code (issue #37 gap 3, thread "Finish the four small roadmap fixes", Dustin
// 2026-11-27 "Build it now in this thread").
//
// An Up in Arms hireling template (an Item of type "template", e.g. "Veteran of Adventures") applies itself when it
// lands on an actor: the WFRP4e system's TemplateModel.apply() asks in an ItemDialog for every choice it holds (one
// skill of a group, a talent of a group, an "or" branch of its trappings), then makes the skills, talents, traits and
// trappings in one go. A hireling made by the DM Helper on the hidden Claude login has nobody to answer those dialogs,
// so the PC step's probe (2026-11-27) found the actor got the template item alone: no skills, no trappings.
//
// applyTemplate() makes the template item with ItemDialog.create answered by code for as long as the apply runs: each
// choice is a random pick of as many as the dialog asks for (a table rule, not a book rule: the book leaves the pick
// to the GM, and these are NPCs, never a player's character). It waits for the items the template makes and says
// what it picked. Pure helpers (pickFrom, autoAnswer) are exported for tests (tools/test/template-auto.test.mjs).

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

// Replace host[key] (an ItemDialog-like class's create) with an auto answer while held; nested holds share one patch.
export function autoAnswer(host, picks, rnd = Math.random) {
  if (!host || typeof host.create !== "function") return () => {};
  if (!host.__malusAuto) {
    const original = host.create;
    host.__malusAuto = { original, holds: 0, logs: new Set() };
    host.create = async function (items, count, opts = {}) {
      const chosen = pickFrom(items, count, rnd);
      const say = `${opts?.title ? opts.title + ": " : ""}${opts?.text ? opts.text + ": " : ""}${chosen.map(nameOf).join(", ") || "nothing"}`;
      for (const log of host.__malusAuto.logs) log.push(say);
      return chosen;
    };
  }
  const st = host.__malusAuto;
  st.holds += 1;
  st.logs.add(picks);
  return () => {
    st.logs.delete(picks);
    st.holds -= 1;
    if (st.holds <= 0) { host.create = st.original; delete host.__malusAuto; }
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Make the template on the actor and wait for what it makes. Returns { made, picks, waiting } where made is the names
// of the items the template made, picks what code chose, and waiting true when nothing came in WAIT_MS (a choice this
// code does not answer).
export async function applyTemplate(actor, itemData, { dialog = globalThis.ItemDialog, wait = WAIT_MS, rnd = Math.random, pause = sleep } = {}) {
  const picks = [];
  const release = autoAnswer(dialog, picks, rnd);
  try {
    const [tpl] = await actor.createEmbeddedDocuments("Item", [itemData]);
    const id = tpl?.id;
    const mine = () => actor.items.filter((i) => id && i.getFlag?.("wfrp4e", "fromTemplate") === id);
    const until = Date.now() + wait;
    while (!mine().length && Date.now() < until) await pause(250);
    const made = mine().map((i) => i.name);
    return { made, picks, waiting: !made.length, name: tpl?.name ?? itemData?.name };
  } finally {
    release();
  }
}

// One line for the DM Helper's hire reply.
export function templateNote(r) {
  if (!r) return "";
  if (r.waiting) return `, template "${r.name}" added but its skills and trappings did not come (a choice no code answers: give them by hand)`;
  const picked = r.picks.length ? `; picked by dice: ${r.picks.join("; ")}` : "";
  return `, template "${r.name}" applied (${r.made.length} items: ${r.made.join(", ")}${picked})`;
}

globalThis.MalusTemplates = { applyTemplate, templateNote, pickFrom, autoAnswer };
