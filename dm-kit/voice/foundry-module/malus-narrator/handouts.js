// Malus Narrator: player handouts.
// The DM writes handouts\<id>.json in the Malus DM folder; the bridge (panel\bridge.py) serves
// them at /handouts. The active GM's client turns each one into a journal entry in the
// "Handouts" folder that only the named players can see, and pops it open on their screens.
// Players without a Foundry user yet are remembered: the handout is shared and shown to them
// as soon as their user exists (or is given their character) and logs in.
// Session recaps (2026-11-18) are handouts too: "folder" picks the journal folder ("Recaps"),
// "style" the look ("letter" = parchment, "chronicle" = a traveller's chronicle page,
// "broadsheet" = a news-sheet with "masthead" and "headline"), "dateline" the in-world date.
// Papers (issue #28 Build 1, brief project-files/briefs/handouts.md): the bridge serves each handout with its paper
// state (dm-kit/panel/handouts.py). A PREPARED one (no "for", nobody handed it yet) gets no journal at all. A DM's line
// ("> Handout for <PC>: <id>", "shown to", "gone") changes its holder and readers: each reader's login gets Observer
// for good, the paper opens on their screen and a private "You receive: <title>" line with an Open button goes to
// their chat (folded on other GM logins). The open paper says where it is ("In your hands", ...). On a Gamemaster
// window a paper not for the PC played there never opens by itself and opens covered, with a Show button.
const BRIDGE = "http://127.0.0.1:30777";
const FOLDER = "Handouts";
// who plays which PC comes from Foundry (party.js), never from names in the code
import { resolve as resolveParty, pcOf, gmPC, isPC, isTutorialCopy } from "./party.js";
import { modeOfSpace, sceneSpace } from "./space.js";
import { toTell, whereLine, coverText, receiveText, first } from "./papers-view.js";
import { setTimeout, setInterval, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
const OWN = () => CONST.DOCUMENT_OWNERSHIP_LEVELS;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const html = (text) => String(text).split(/\n{2,}/).map((p) =>
  `<p>${esc(p).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|\W)\*(.+?)\*(?=\W|$)/g, "$1<i>$2</i>").replace(/\n/g, "<br>")}</p>`).join("");

const isAll = (names) => names.some((n) => /^(all|everyone|party)$/i.test(n));

// who a recipient name (a PC's name or first name, or a player's login) means. The player login
// gets the journal; a PC played from the GM window also pops up there while its player login is
// off (GMs see every handout anyway).
function resolve(name) {
  const r = resolveParty(name);
  return { name, label: r.label, user: r.player, viaGM: r.viaGM, gm: r.user, pc: r.pcName };
}
const LINE_FLAG = "paperLine";   // the "You receive" chat line: {id, to: user id, pc}

// the player-visible part of an ownership object (GMs always own everything)
const effective = (o) => Object.fromEntries(Object.entries(o)
  .filter(([k, v]) => k === "default" || (v > 0 && !game.users.get(k)?.isGM)));
// players no longer on the list go back to None
const withDrops = (entry, ownership) => ({ ...Object.fromEntries(Object.keys(entry.ownership)
  .filter((k) => k !== "default" && !game.users.get(k)?.isGM).map((k) => [k, OWN().NONE])), ...ownership });

export async function handoutFolder(name = FOLDER) {
  name = String(name || FOLDER).trim() || FOLDER;
  return game.folders.find((f) => f.type === "JournalEntry" && f.name === name)
    ?? Folder.create({ name, type: "JournalEntry", color: "#7a6440" });
}

// the text page in the handout's style
function styled(h) {
  const style = String(h.style ?? "letter").toLowerCase();
  const date = h.dateline ? `<div class="mh-dateline">${esc(h.dateline)}</div>` : "";
  if (style === "broadsheet") {
    return `<div class="malus-handout malus-broadsheet">${h.masthead ? `<div class="mh-masthead">${esc(h.masthead)}</div>` : ""}` +
      `<div class="mh-rule"></div>${date}${h.headline ? `<div class="mh-headline">${esc(h.headline)}</div>` : ""}` +
      `<div class="mh-columns">${html(h.text)}</div><div class="mh-rule"></div></div>`;
  }
  if (style === "chronicle") {
    return `<div class="malus-handout malus-chronicle"><div class="mh-title">${esc(h.title)}</div>${date}` +
      `<div class="mh-body">${html(h.text)}</div></div>`;
  }
  return `<div class="malus-handout">${date}${html(h.text)}</div>`;
}

function pagesFor(h) {
  const pages = [];
  if (h.src) pages.push({ name: h.title, type: "image", src: h.src, image: { caption: h.caption ?? "" }, sort: 100 });
  const ownTitle = ["chronicle", "broadsheet"].includes(String(h.style ?? "").toLowerCase());   // they print their own title
  if (h.text) pages.push({ name: h.src ? "Text" : h.title, type: "text", sort: 200, ...(ownTitle ? { title: { show: false, level: 1 } } : {}),
    text: { content: styled(h), format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML } });
  return pages;
}

// what the table's window last reported for the DM's records: the in-world date and the players' scene
function where() {
  const out = {};
  try {
    const scene = game.scenes.active ?? null;
    let date = null;
    try { const c = globalThis.CALENDARIA?.api; date = c.formatDate(c.getCurrentDateTime()); } catch { /* no calendar */ }
    const name = scene?.name ?? null;
    const mode = modeOfSpace(sceneSpace(scene));
    out[mode] = { ...(date ? { date: String(date) } : {}), ...(name ? { scene: name } : {}) };
  } catch { /* nothing to say */ }
  return out;
}

// the private chat line a reader gets, with Open; its flag folds it on other GM logins
async function tell(user, entry, h, r) {
  await ChatMessage.create({ whisper: [user.id], speaker: { alias: "The DM" },
    content: `<p class="mdm-paper-line"><i class="fas fa-scroll"></i> ${esc(receiveText(r.how, h.title))}</p>` +
      `<button type="button" class="mdm-paper-open" data-uuid="${esc(entry.uuid)}"><i class="fas fa-book-open"></i> Open</button>`,
    flags: { world: { [LINE_FLAG]: { id: h.id, to: user.id, pc: r.pc } } } });
}

async function sync(handouts) {
  const status = {};
  for (const h of handouts) {
    if (h.error) { status[h.id] = `NOT SHARED, the file has a problem: ${h.error}`; continue; }
    const forAll = isAll([].concat(h.for ?? []).map(String));
    if (h.prepared) { status[h.id] = "prepared: no journal until a line hands it over."; continue; }
    // readers: the bridge's (an old file's "for" names among them, t 0); an older bridge sends none: "for" as before
    const readers = Array.isArray(h.readers) ? h.readers : [].concat(h.for ?? []).filter((n) => !isAll([String(n)])).map((pc) => ({ pc: String(pc), t: 0 }));
    const names = readers.map((r) => String(r.pc));
    if (!h.title || (!forAll && !names.length) || !(h.src || h.text)) {
      status[h.id] = 'NOT SHARED: needs "title", "for" (or a line handing it over) and an "image" or "text".'; continue;
    }
    const all = forAll;
    const who = all ? [] : names.map(resolve);
    const ownership = { default: all ? OWN().OBSERVER : OWN().NONE };
    for (const r of who) if (r.user) ownership[r.user.id] = OWN().OBSERVER;
    const paper = { holder: h.holder ?? null, held: !!h.held, gone: h.gone ?? null, readers: [...new Set(names.map(first))], all };

    let entry = game.journal.find((j) => j.getFlag("world", "handout")?.id === h.id);
    const flag = entry?.getFlag("world", "handout") ?? {};
    if (!entry) {
      entry = await JournalEntry.create({ name: h.title, folder: (await handoutFolder(h.folder)).id, ownership,
        pages: pagesFor(h), flags: { world: { handout: { id: h.id, rev: h.rev, shownTo: [], told: {}, ...paper } } } });
    } else if (flag.rev !== h.rev) {   // the DM changed the handout: rebuild it and show it again
      await entry.deleteEmbeddedDocuments("JournalEntryPage", entry.pages.map((p) => p.id));
      await entry.update({ name: h.title, folder: (await handoutFolder(h.folder)).id, ownership: withDrops(entry, ownership),
        "flags.world.handout": { ...flag, id: h.id, rev: h.rev, shownTo: [], ...paper } });
      await entry.createEmbeddedDocuments("JournalEntryPage", pagesFor(h));
    } else if (!foundry.utils.objectsEqual(effective(entry.ownership), effective(ownership))) {
      await entry.update({ ownership: withDrops(entry, ownership) });   // a reader's user appeared or changed character
    }

    // the old way, for an old file's "for" names and a paper for everyone: open it once for those logged in
    const old = all ? [] : who.filter((r, i) => !readers[i].t);
    const shownTo = new Set(entry.getFlag("world", "handout")?.shownTo ?? []);
    const wantShow = h.show !== false;
    const online = all ? game.users.filter((u) => u.active && !u.isGM) : old.filter((r) => r.user?.active).map((r) => r.user);
    const toShow = wantShow ? online.filter((u) => !shownTo.has(u.id)) : [];
    if (toShow.length) {
      game.socket.emit("showEntry", entry.uuid, { force: false, users: toShow.map((u) => u.id) }, () => {});
      toShow.forEach((u) => shownTo.add(u.id));
    }
    // a PC played from the GM window: its handouts pop up on the GM screen
    const gmKey = `gm:${game.user.id}`;
    if (wantShow && (all || old.some((r) => r.viaGM)) && !shownTo.has(gmKey)) {
      entry.sheet.render(true);
      opened.add(entry.id);
      shownTo.add(gmKey);
    }

    // the DM's lines: open it for each reader it went up to since, with the "You receive" line in their chat
    const told = { ...(entry.getFlag("world", "handout")?.told ?? {}) };
    const waiting = [];
    for (const r of toTell(readers, told)) {
      const res = resolve(r.pc);
      const user = res.viaGM ? res.gm : res.user;
      if (!user?.active) { waiting.push(res.label); continue; }
      if (user.isSelf) { entry.sheet.render(true); opened.add(entry.id); }
      else game.socket.emit("showEntry", entry.uuid, { force: false, users: [user.id] }, () => {});
      await tell(user, entry, h, r);
      told[r.pc] = r.t;
    }
    const before = entry.getFlag("world", "handout") ?? {};
    const after = { ...before, ...paper, shownTo: [...shownTo], told };
    if (JSON.stringify(before) !== JSON.stringify(after)) await entry.setFlag("world", "handout", after);

    // a line for handouts\status.md, so the DM knows where it got to (the bridge adds the holder and readers)
    const shownNames = [...shownTo].map((id) => id.startsWith("gm:") ? "the GM screen" : game.users.get(id)?.name).filter(Boolean);
    const parts = [`journal "${entry.name}"`];
    if (all) parts.push("shared with everyone");
    else {
      const ok = who.filter((r) => r.user || r.viaGM).map((r) => r.user ? `${r.label} as user ${r.user.name}` : `${r.label} on the GM login`);
      const nouser = who.filter((r) => !r.user && !r.viaGM).map((r) => r.label);
      if (ok.length) parts.push(`shared with ${ok.join(", ")}`);
      if (nouser.length) parts.push(`waiting for a Foundry user for ${nouser.join(", ")} (shared and shown automatically once they have one)`);
    }
    if (waiting.length) parts.push(`waiting for ${waiting.join(", ")} to log in (it opens then)`);
    if (old.length || all) parts.push(!wantShow ? "not popped up (show is false)" : shownNames.length ? `shown to ${shownNames.join(", ")}` : "not shown yet (nobody it's for is logged in)");
    status[h.id] = parts.join("; ") + ".";
  }
  fetch(BRIDGE + "/handout-status", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status, where: where() }) }).catch(() => {});
}

// ---------- every window: the open paper says where it is; a GM window covers another PC's paper ----------
const party = () => game.actors.filter((a) => a.type === "character" && !isTutorialCopy(a) && isPC(a)).map((a) => a.name);
const uncovered = new WeakSet();   // sheets whose viewer pressed Show (for that viewing)

function onRender(app, el) {
  const entry = app?.document;
  const f = entry?.getFlag?.("world", "handout");
  if (!f || !Array.isArray(f.readers)) return;     // not a paper, or not synced since this build
  el = el instanceof HTMLElement ? el : el?.[0];
  const box = el?.querySelector?.(".window-content") ?? el;
  if (!box) return;
  box.querySelectorAll(":scope > .mdm-paper-where, :scope > .mdm-paper-cover").forEach((x) => x.remove());
  box.classList.remove("mdm-paper-covered");
  const line = whereLine(f, pcOf(game.user)?.name ?? null);
  if (line) {
    const d = document.createElement("div");
    d.className = "mdm-paper-where";
    d.innerHTML = `<i class="fas fa-hand-holding"></i> ${esc(line)}`;
    box.prepend(d);
  }
  const cover = coverText({ gm: game.user.isGM, claude: game.user.name === "Claude", gmPC: gmPC()?.name ?? null,
    readers: f.readers, party: party(), all: !!f.all });
  if (!cover || uncovered.has(app)) return;
  box.classList.add("mdm-paper-covered");                // every part of the paper hidden, however far it scrolls
  const c = document.createElement("div");
  c.className = "mdm-paper-cover";
  c.innerHTML = `<p><i class="fas fa-eye-slash"></i> ${esc(cover)}</p><p class="mdm-paper-cover-why">Covered on this screen, ` +
    `so someone playing from it does not read another character's paper.</p><button type="button"><i class="fas fa-eye"></i> Show</button>`;
  c.querySelector("button").onclick = (ev) => { ev.preventDefault(); uncovered.add(app); c.remove(); box.classList.remove("mdm-paper-covered"); };
  box.prepend(c);
  box.scrollTop = 0;
}

// the "You receive" line: Open opens the paper; on a GM login another reader's line is folded, as whispers are
function onChat(msg, el) {
  el = el instanceof HTMLElement ? el : el?.[0];
  const f = msg.getFlag?.("world", LINE_FLAG);
  if (!f || !el) return;
  el.querySelectorAll(".mdm-paper-open").forEach((b) => {
    b.onclick = async (ev) => { ev.preventDefault(); (await fromUuid(b.dataset.uuid))?.sheet?.render(true); };
  });
  if (!game.user.isGM || f.to === game.user.id) return;
  const c = el.querySelector(".message-content");
  if (!c || c.dataset.mdmFolded) return;
  c.dataset.mdmFolded = "1";
  const original = c.innerHTML;
  c.innerHTML = `<p class="mdm-w-folded"><i class="fas fa-eye-slash"></i> A paper for ${esc(f.pc)}, hidden here so it stays theirs. <a>Show</a></p>`;
  c.querySelector("a").onclick = (ev) => {
    ev.preventDefault();
    c.innerHTML = original;
    c.querySelectorAll(".mdm-paper-open").forEach((b) => { b.onclick = async (e) => { e.preventDefault(); (await fromUuid(b.dataset.uuid))?.sheet?.render(true); }; });
  };
}

// ---------- the PC step's test (dm-kit/build-test/handouts/test-handouts.mjs): what a window shows of a paper ----------
const CHANNEL = "module.malus-narrator";
export const BUILD = 1;                    // the test checks it runs this build
const opened = new Set();                  // journal ids this window opened by itself (sync), for the test
const tableWindow = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
const RUNS = {
  // open the paper here as a person would; say what the window shows: the where line, the cover, and after Show
  view: async ({ uuid, show }) => {
    const entry = await fromUuid(uuid);
    if (!entry) return { error: "no such journal" };
    const sheet = entry.sheet;
    const was = sheet.rendered;
    await sheet.render(true);
    await new Promise((r) => setTimeout(r, 800));
    const el = sheet.element instanceof HTMLElement ? sheet.element : sheet.element?.[0];
    const read = () => ({ where: el?.querySelector(".mdm-paper-where")?.textContent?.trim() ?? null,
      cover: el?.querySelector(".mdm-paper-cover p")?.textContent?.trim() ?? null });
    const before = read();
    let after = null;
    if (show && el?.querySelector(".mdm-paper-cover button")) {
      el.querySelector(".mdm-paper-cover button").click();
      await new Promise((r) => setTimeout(r, 300));
      after = read();
    }
    if (!was) await sheet.close();
    return { user: game.user.name, openedByItself: opened.has(entry.id), ...before, afterShow: after };
  },
  // the "You receive" lines this window has in its chat for a paper: whether each is folded here
  lines: ({ id }) => [...document.querySelectorAll("#chat .chat-message, .chat-log .chat-message")].map((li) => {
    const m = game.messages.get(li.dataset.messageId);
    const f = m?.getFlag?.("world", LINE_FLAG);
    return f?.id === id ? { to: game.users.get(f.to)?.name ?? f.to, folded: !!li.querySelector(".message-content")?.dataset.mdmFolded,
      open: !!li.querySelector(".mdm-paper-open") } : null;
  }).filter(Boolean),
  build: () => ({ build: BUILD, user: game.user.name, table: !!tableWindow() }),
};
const asked = new Map();
export async function ask(run, args, who = "table") {   // who: "table" (the table's GM window) or a user id
  const id = Math.random().toString(36).slice(2);
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { asked.delete(id); reject(new Error("that window did not answer (is it reloaded since the push?)")); }, 15000);
    asked.set(id, (r) => { clearTimeout(t); asked.delete(id); r.error ? reject(new Error(r.error)) : resolve(r.value); });
    game.socket.emit(CHANNEL, { papersTest: { id, run, args, who, from: game.user.id } });
  });
}
async function onAsk(q) {
  const me = q?.who === "table" ? tableWindow() && game.user.name !== "Claude" : q?.who === game.user.id;
  if (!me || !game.users.get(q?.from)?.isGM || !RUNS[q.run]) return;
  let reply;
  try { reply = { value: await RUNS[q.run](q.args ?? {}) }; } catch (e) { reply = { error: String(e?.message ?? e) }; }
  game.socket.emit(CHANNEL, { papersTestReply: { id: q.id, to: q.from, ...reply } });
}

let busy = false;
async function tick() {
  if (busy || !game.user.isGM || !(game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf) return;
  busy = true;
  try {
    const r = await fetch(BRIDGE + "/handouts", { cache: "no-store" });
    if (r.ok) await sync((await r.json()).handouts ?? []);
  } catch (e) {
    if (!(e instanceof TypeError)) console.warn("Malus DM | handouts", e);   // TypeError = bridge not running
  }
  busy = false;
}

export function initHandouts() {
  const css = document.createElement("style");
  css.textContent = `.malus-handout{background:#ead7b0;color:#2a1f14;padding:18px 22px;border:1px solid #7a6440;
    box-shadow:inset 0 0 40px #8a6a3a55;font-family:var(--font-body, serif);font-size:16px;line-height:1.5}
    .malus-handout p{margin:0 0 10px}
    .malus-handout .mh-dateline{font-style:italic;text-align:center;color:#5a4630;margin:0 0 12px;font-size:14px}
    .malus-chronicle .mh-title{font-family:"Modesto Condensed",var(--font-serif,Georgia),serif;font-size:30px;line-height:1.1;text-align:center;margin:0 0 4px;color:#3a2814}
    .malus-chronicle .mh-body>p:first-child::first-letter{float:left;font-family:"Modesto Condensed",var(--font-serif,Georgia),serif;font-size:3.4em;line-height:.85;padding:4px 8px 0 0;color:#6b1e10}
    .malus-broadsheet{background:#f3ecdc;color:#1d1a16;border:1px solid #3a3127;box-shadow:inset 0 0 30px #7a6a5033;font-family:var(--font-serif,Georgia),serif}
    .malus-broadsheet .mh-masthead{font-family:"Modesto Condensed",var(--font-serif,Georgia),serif;font-weight:700;font-size:40px;line-height:1;text-align:center;letter-spacing:1px;text-transform:uppercase;margin:0 0 6px}
    .malus-broadsheet .mh-rule{border-top:3px double #1d1a16;margin:6px 0 8px}
    .malus-broadsheet .mh-dateline{color:#3a3127;margin:0 0 8px}
    .malus-broadsheet .mh-headline{font-family:"Modesto Condensed",var(--font-serif,Georgia),serif;font-weight:700;font-size:26px;line-height:1.1;text-align:center;margin:0 0 10px}
    .malus-broadsheet{container-type:inline-size}
    .malus-broadsheet .mh-columns{column-count:2;column-gap:22px;column-rule:1px solid #b8ab94;text-align:left}
    @container (max-width:560px){.malus-broadsheet .mh-columns{column-count:1}}
    @media (max-width:600px){.malus-broadsheet .mh-columns{column-count:1}}
    .malus-people h2{font-family:"Modesto Condensed",var(--font-serif,Georgia),serif;font-size:26px;margin:0 0 8px;border:none;color:#3a2814}
    .malus-people img.mh-portrait{float:right;max-width:140px;max-height:180px;margin:0 0 8px 12px;border:1px solid #7a6440}
    .mdm-paper-where{font-style:italic;padding:4px 10px;margin:0 0 6px;border-left:3px solid #7a6440;background:#7a644022}
    .mdm-paper-covered > :not(.mdm-paper-cover){visibility:hidden !important}
    .mdm-paper-covered{overflow:hidden !important}
    .mdm-paper-cover{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:200px;
      gap:8px;background:var(--color-cool-5, #1b1712);color:var(--color-light-1, #eee);text-align:center;padding:20px}
    .mdm-paper-cover p{margin:0;font-size:16px}.mdm-paper-cover .mdm-paper-cover-why{font-size:12px;opacity:.75}
    .mdm-paper-cover button{width:auto;padding:2px 14px}
    .mdm-paper-line{margin:0 0 4px}`;
  document.head.appendChild(css);
  setInterval(tick, 4000);
  tick();
  for (const hook of ["userConnected", "createUser", "updateUser"]) Hooks.on(hook, () => setTimeout(tick, 500));
  Hooks.on("renderJournalEntrySheet", onRender);
  Hooks.on("closeJournalEntrySheet", (app) => uncovered.delete(app));
  Hooks.on("renderChatMessageHTML", onChat);
  game.socket.on(CHANNEL, (msg) => {
    if (msg?.papersTest) onAsk(msg.papersTest);
    if (msg?.papersTestReply?.to === game.user.id) asked.get(msg.papersTestReply.id)?.(msg.papersTestReply);
  });
  globalThis.MalusPapers = { build: BUILD, ask, run: (r, a) => RUNS[r]?.(a ?? {}) };
  console.log("Malus DM | handouts ready");
}
