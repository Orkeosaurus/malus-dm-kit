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
// Build 2 (parts G to J): reading by the book (Core p. 142): a paper's writing goes into Polyglot's journal spans in its
// "language" (default the common tongue; "plain" and recaps have no rule), so a viewer whose PC lacks Read/Write or the
// language sees script; a "written" picture is blurred for them; "seen" is what anyone can see without reading. The DM
// hears once which readers cannot read it. "notes" {PC: text} become a page "What <PC> noticed" only that PC's player
// sees. The holder's player has "Show to..." and "Give to..." on the open paper: the table's GM window carries it out
// (POST /handout-move) and the DM is told in its next digest. /papers lists a player's papers on their screen only.
const BRIDGE = "http://127.0.0.1:30777";
const FOLDER = "Handouts";
// who plays which PC comes from Foundry (party.js), never from names in the code
import { resolve as resolveParty, pcOf, gmPC, isPC, isTutorialCopy } from "./party.js";
import { modeOfSpace, sceneSpace } from "./space.js";
import { toTell, whereLine, coverText, receiveText, first, languageKey, canRead, unreadText, writing, spanned, noteName,
  noteFolded, canPass, passTargets, giveAsk, papersOf, statusLine } from "./papers-view.js";
import { commonTongue } from "./common-tongue.js";
import { setTimeout, setInterval, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
const OWN = () => CONST.DOCUMENT_OWNERSHIP_LEVELS;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const hash = (s) => { let h = 5381; for (const c of String(s)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };

// the language a paper is written in, from Polyglot's list ({key, label}), or null for no reading rule (Build 2, part G)
const polyglotOn = () => !!game.modules.get("polyglot")?.active;
function langOf(h) {
  if (h.poster) return null;                       // a picture with a face on it: never a reading rule
  return languageKey(h.language, { languages: game.polyglot?.provider?.languages ?? {}, common: polyglotOn() ? commonTongue() : "",
    recap: /(^|\s)recaps?$/i.test(String(h.folder ?? "").trim()) });   // "Recaps", the sandbox's "Sandbox recaps"
}
// the languages a PC can read, by Polyglot's own rule (the common tongue's wrap included), or null without Polyglot
function literateOf(actor) {
  try { return game.polyglot?.provider?.getUserLanguages?.(actor)?.[1] ?? null; } catch { return null; }
}

// a PC's actor from its name (resolveParty gives the name): the party's own, not a tutorial copy
const actorOf = (pcName) => !pcName ? null : game.actors.find((a) => a.name === pcName && a.type === "character" && !isTutorialCopy(a))
  ?? game.actors.getName(pcName) ?? null;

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

// the text page in the handout's style; its writing in the paper's language (key: Polyglot's, or "" for plain).
// "seen" (what anyone holding it sees without reading) is always plain, above the writing.
function styled(h, key = "") {
  const style = String(h.style ?? "letter").toLowerCase();
  const w = (t) => spanned(t, key);
  const date = h.dateline ? `<div class="mh-dateline">${w(h.dateline)}</div>` : "";
  const seen = h.seen ? `<div class="mh-seen">${esc(h.seen)}</div>` : "";
  if (style === "broadsheet") {
    return `<div class="malus-handout malus-broadsheet">${seen}${h.masthead ? `<div class="mh-masthead">${w(h.masthead)}</div>` : ""}` +
      `<div class="mh-rule"></div>${date}${h.headline ? `<div class="mh-headline">${w(h.headline)}</div>` : ""}` +
      `<div class="mh-columns">${writing(h.text, key)}</div><div class="mh-rule"></div></div>`;
  }
  if (style === "chronicle") {
    return `<div class="malus-handout malus-chronicle">${seen}<div class="mh-title">${w(h.title)}</div>${date}` +
      `<div class="mh-body">${writing(h.text, key)}</div></div>`;
  }
  return `<div class="malus-handout">${seen}${date}${writing(h.text, key)}</div>`;
}

// the paper's own pages (never its notes, which keep their place when the paper is rebuilt)
function pagesFor(h, lang = null) {
  const pages = [];
  if (h.src) pages.push({ name: h.title, type: "image", src: h.src, image: { caption: h.caption ?? "" }, sort: 100 });
  const ownTitle = ["chronicle", "broadsheet"].includes(String(h.style ?? "").toLowerCase());   // they print their own title
  if (h.text) pages.push({ name: h.src ? "Text" : h.title, type: "text", sort: 200, ...(ownTitle ? { title: { show: false, level: 1 } } : {}),
    text: { content: styled(h, lang?.key ?? ""), format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML } });
  else if (h.seen) pages.push({ name: "What you see", type: "text", sort: 150,
    text: { content: `<div class="malus-handout"><div class="mh-seen">${esc(h.seen)}</div></div>`, format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML } });
  return pages;
}
const NOTE = "paperNote";                 // a note page's flag: {pc}
const isNote = (page) => !!page.getFlag?.("world", NOTE);

// "notes" {PC: what they notice}: one page per PC only that PC's player login may see; opened on their screen when it is
// added or changed. Never shows the paper itself to anyone again, never moves with the paper (Build 2, part H).
async function syncNotes(entry, h, readerNames) {
  const notes = h.notes && typeof h.notes === "object" && !Array.isArray(h.notes) ? h.notes : {};
  const shown = { ...(entry.getFlag("world", "handout")?.notesShown ?? {}) };
  const waiting = [];
  for (const [pcName, text] of Object.entries(notes)) {
    if (!String(text ?? "").trim()) continue;
    const pc = first(pcName);
    const res = resolve(pc);
    const ownership = { default: OWN().NONE };
    if (res.user) ownership[res.user.id] = OWN().OBSERVER;
    const content = `<div class="malus-handout mh-note"><p><i class="fas fa-eye"></i> ${esc(String(text))}</p></div>`;
    let page = entry.pages.find((pg) => first(pg.getFlag?.("world", NOTE)?.pc) === pc);
    if (!page) {
      [page] = await entry.createEmbeddedDocuments("JournalEntryPage", [{ name: noteName(pc), type: "text", sort: 900,
        ownership, text: { content, format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML }, flags: { world: { [NOTE]: { pc } } } }]);
    } else if (page.text?.content !== content || !foundry.utils.objectsEqual(effective(page.ownership), effective(ownership))) {
      await page.update({ "text.content": content, ownership: { ...Object.fromEntries(Object.keys(page.ownership)
        .filter((k) => k !== "default" && !game.users.get(k)?.isGM).map((k) => [k, OWN().NONE])), ...ownership } });
    }
    // open it for them once they are a reader and in the game, and again when it changes
    const sum = hash(String(text));
    if (shown[pc] === sum || !readerNames.some((n) => first(n).toLowerCase() === pc.toLowerCase())) continue;
    const user = res.viaGM ? res.gm : res.user;
    if (!user?.active) { waiting.push(pc); continue; }
    if (user.isSelf) entry.sheet.render(true, { pageId: page.id });
    else game.socket.emit("showEntry", page.uuid, { force: false, users: [user.id] }, () => {});
    shown[pc] = sum;
  }
  return { notesShown: shown, waiting };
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

let lastUnreadable = null;   // what the last sync found (the PC test's literacy probe reads it)
async function sync(handouts) {
  const status = {}, unreadable = {};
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
    const lang = langOf(h);
    const written = !!lang && !!h.src && h.written === true;        // a picture that is nothing but writing
    const paper = { holder: h.holder ?? null, held: !!h.held, gone: h.gone ?? null, readers: [...new Set(names.map(first))], all,
      lang: lang && (h.text || written) ? { key: lang.key, label: lang.label } : null, written, title: h.title };
    const pages = pagesFor(h, lang);
    const body = hash(JSON.stringify(pages));                      // what the paper's own pages hold

    let entry = game.journal.find((j) => j.getFlag("world", "handout")?.id === h.id);
    const flag = entry?.getFlag("world", "handout") ?? {};
    if (!entry) {
      entry = await JournalEntry.create({ name: h.title, folder: (await handoutFolder(h.folder)).id, ownership,
        pages, flags: { world: { handout: { id: h.id, rev: h.rev, body, shownTo: [], told: {}, ...paper } } } });
    } else if (flag.rev !== h.rev || flag.body !== body) {
      // the DM changed the paper's words or picture: rebuild its pages and show it again to the old way's readers. A change
      // to its notes alone, or this build's new page format for a paper made before it (no body yet), shows nothing again.
      const reshow = flag.rev !== h.rev && flag.body !== body;
      if (flag.body !== body) {
        await entry.deleteEmbeddedDocuments("JournalEntryPage", entry.pages.filter((pg) => !isNote(pg)).map((pg) => pg.id));
        await entry.createEmbeddedDocuments("JournalEntryPage", pages);
      }
      await entry.update({ name: h.title, folder: (await handoutFolder(h.folder)).id, ownership: withDrops(entry, ownership),
        "flags.world.handout": { ...flag, id: h.id, rev: h.rev, body, ...(reshow ? { shownTo: [] } : {}), ...paper } });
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
    // what each reader noticed (Build 2, part H)
    const notes = await syncNotes(entry, h, names);
    for (const n of notes.waiting) waiting.push(n);
    // who cannot read it (Build 2, part G): told to the DM once per paper and PC, by the bridge
    if (paper.lang && !all) {
      const cannot = names.filter((n) => { const a = actorOf(resolve(n).pc); const lit = a ? literateOf(a) : null; return lit && !lit.has(paper.lang.key); });
      if (cannot.length) unreadable[h.id] = { pcs: cannot.map(first), title: h.title, language: paper.lang.label };
    }
    const before = entry.getFlag("world", "handout") ?? {};
    const after = { ...before, ...paper, shownTo: [...shownTo], told, notesShown: notes.notesShown };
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
  lastUnreadable = unreadable;
  fetch(BRIDGE + "/handout-status", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status, where: where(), unreadable }) }).catch(() => {});
}

// ---------- every window: the open paper says where it is; a GM window covers another PC's paper ----------
const party = () => game.actors.filter((a) => a.type === "character" && !isTutorialCopy(a) && isPC(a)).map((a) => a.name);
const uncovered = new WeakSet();   // sheets whose viewer pressed Show (for that viewing)
const unfolded = new WeakSet();    // sheets whose viewer pressed Show on the other PCs' notes

function onRender(app, el) {
  const entry = app?.document;
  const f = entry?.getFlag?.("world", "handout");
  if (!f || !Array.isArray(f.readers)) return;     // not a paper, or not synced since this build
  el = el instanceof HTMLElement ? el : el?.[0];
  const box = el?.querySelector?.(".window-content") ?? el;
  if (!box) return;
  box.querySelectorAll(":scope > .mdm-paper-where, :scope > .mdm-paper-cover").forEach((x) => x.remove());
  box.classList.remove("mdm-paper-covered");
  const viewerPC = pcOf(game.user)?.name ?? null;
  const claude = game.user.name === "Claude";
  const line = whereLine(f, viewerPC);
  const pass = canPass({ claude, viewerPC, holder: f.holder, gone: f.gone });
  if (line || pass) {
    const d = document.createElement("div");
    d.className = "mdm-paper-where";
    d.innerHTML = (line ? `<span><i class="fas fa-hand-holding"></i> ${esc(line)}</span>` : "<span></span>") + (pass
      ? `<span class="mdm-paper-pass"><button type="button" data-op="show"><i class="fas fa-eye"></i> Show to...</button>` +
        `<button type="button" data-op="give"><i class="fas fa-hand-holding-hand"></i> Give to...</button></span>` : "");
    d.querySelectorAll(".mdm-paper-pass button").forEach((b) => {
      b.onclick = (ev) => { ev.preventDefault(); passDialog(entry, b.dataset.op).catch((e) => console.error("Malus DM | papers", e)); };
    });
    box.prepend(d);
  }
  // a picture that is nothing but writing, for a viewer whose PC cannot read its language (Build 2, part G)
  // (by a class on the sheet, so a page drawn after this hook is caught too)
  box.classList.remove("mdm-paper-unreadable");
  box.querySelectorAll(":scope > .mdm-paper-unread-why, :scope > .mdm-paper-notefold").forEach((x) => x.remove());
  if (f.written && f.lang && !canRead({ gm: game.user.isGM, key: f.lang.key, literate: game.polyglot?.literateLanguages })) {
    box.classList.add("mdm-paper-unreadable");
    const n = document.createElement("p");
    n.className = "mdm-paper-unread-why";
    n.innerHTML = `<i class="fas fa-eye-low-vision"></i> ${esc(unreadText(f.lang.label))}`;
    box.prepend(n);
  }
  // another PC's note on a Gamemaster login: folded, as a covered paper is (Build 2, part H)
  const fold = (entry.pages ?? []).filter((pg) => pg.getFlag?.("world", NOTE)?.pc && !unfolded.has(app)
    && noteFolded({ gm: game.user.isGM, claude, gmPC: gmPC()?.name ?? null, notePC: pg.getFlag("world", NOTE).pc }));
  if (fold.length) {
    const d = document.createElement("div");
    d.className = "mdm-paper-notefold";
    d.innerHTML = `<style>${fold.map((pg) => `[data-page-id="${pg.id}"]:is(article,section,.journal-entry-page) > :not(header){display:none !important}`).join("")}</style>` +
      `<i class="fas fa-eye-slash"></i> ${esc(fold.map((pg) => pg.name).join(", "))}: hidden here, so each stays that character's. <a>Show</a>`;
    d.querySelector("a").onclick = (ev) => { ev.preventDefault(); unfolded.add(app); d.remove(); };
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

// ---------- Build 2, part I: the holder shows or gives the paper ----------
const partyNames = () => party().map(first);
const moving = new Map();
const active = () => game.users.some((u) => u.active && u.isGM);

// The holder's player picks whom to show it to, or give it to (Give asks first).
async function passDialog(entry, op) {
  const f = entry.getFlag("world", "handout") ?? {};
  const names = passTargets(partyNames(), f.holder);
  if (!names.length) { ui.notifications.info("There is nobody else in the party to pass it to."); return; }
  const D = foundry.applications.api.DialogV2;
  const to = await D.wait({ window: { title: `${op === "give" ? "Give" : "Show"} "${entry.name}" to...` },
    content: `<p>${op === "give" ? "Give the paper to" : "Show the paper to"}:</p>`,
    buttons: [...names.map((n, i) => ({ action: n, label: n, default: i === 0 })), { action: "mdm-cancel", label: "Cancel" }],
    rejectClose: false }).catch(() => null);
  if (!to || to === "mdm-cancel") return;
  if (op === "give" && !(await D.confirm({ window: { title: "Give it away?" }, content: `<p>${esc(giveAsk(to))}</p>`, rejectClose: false }).catch(() => false))) return;
  const r = await movePaper(entry, op, to);
  (r.ok ? ui.notifications.info : ui.notifications.warn).call(ui.notifications, r.text);
}

// Asks the table's GM window to carry it out (players cannot reach the bridge). Answers {ok, text}.
export async function movePaper(entry, op, to) {
  if (!active()) return { ok: false, text: "No Gamemaster window is open, so the paper can't be shown or given now." };
  const q = { rid: Math.random().toString(36).slice(2), uuid: entry.uuid, op, to, from: game.user.id };
  if (tableWindow()) return doMove(q);
  return new Promise((resolve) => {
    const t = setTimeout(() => { moving.delete(q.rid); resolve({ ok: false, text: "The Gamemaster window didn't answer, so the paper was not passed." }); }, 15000);
    moving.set(q.rid, (r) => { clearTimeout(t); moving.delete(q.rid); resolve(r); });
    game.socket.emit(CHANNEL, { papersMove: q });
  });
}

// On the table's GM window: the asker's PC must hold it; the bridge records it and tells the DM; the next sync opens it.
async function doMove(q) {
  const entry = await fromUuid(q.uuid);
  const f = entry?.getFlag?.("world", "handout");
  const user = game.users.get(q.from);
  if (!f || !user) return { ok: false, text: "That paper is not there any more." };
  const by = pcOf(user)?.name ?? null;
  if (!canPass({ claude: user.name === "Claude", viewerPC: by, holder: f.holder, gone: f.gone })) {
    return { ok: false, text: `${first(by) || "Your character"} does not hold that paper now.` };
  }
  let r;
  try {
    r = await (await fetch(BRIDGE + "/handout-move", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: f.id, op: q.op, by: first(by), to: q.to, player: user.isGM ? null : user.name, party: partyNames() }) })).json();
  } catch { return { ok: false, text: "The DM isn't running (the bridge did not answer), so the paper was not passed." }; }
  if (!r?.ok) return { ok: false, text: `Not passed: ${r?.why ?? "the bridge said no"}.` };
  again = true;
  tick();
  return { ok: true, text: `You ${q.op === "give" ? "gave" : "showed"} "${entry.name}" to ${first(q.to)}.`, facts: r.facts ?? [] };
}

// ---------- Build 2, part J: /papers and the status line ----------
function journalPapers() {
  return game.journal.filter((j) => Array.isArray(j.getFlag("world", "handout")?.readers)).map((j) => {
    const f = j.getFlag("world", "handout");
    return { id: f.id, uuid: j.uuid, title: j.name, holder: f.holder ?? null, gone: f.gone ?? null, readers: f.readers,
      sandbox: String(f.id ?? "").startsWith("sandbox-"), visible: j.testUserPermission(game.user, "OBSERVER") };
  });
}
const RX_PAPERS = /^\/papers\b/i;
let lastPapers = 0;
// On that player's screen only: what their PC holds and has read, each a link that opens it. Posts nothing.
export async function papersCommand({ quiet = false, sandbox: sb } = {}) {
  if (game.user.name === "Claude" && !quiet) return null;
  if (!quiet && Date.now() - lastPapers < 1500) return null;      // Chat Commander and the core hook both see it
  lastPapers = Date.now();
  const pc = pcOf(game.user)?.name ?? null;
  if (!pc) { if (!quiet) ui.notifications.warn("This login plays no character, so it holds no papers."); return { pc: null, held: [], read: [] }; }
  const sandbox = typeof sb === "boolean" ? sb : modeOfSpace(sceneSpace(canvas?.scene ?? game.scenes.active)) === "tutorial";
  const { held, read } = papersOf(journalPapers().filter((p) => p.visible || game.user.isGM), pc, sandbox);
  const out = { pc: first(pc), sandbox, held: held.map((p) => p.title), read: read.map((p) => p.title) };
  if (quiet) return out;
  if (!held.length && !read.length) { ui.notifications.info(`${first(pc)} has no papers.`); return out; }
  const list = (ps) => ps.length ? `<ul class="mdm-papers">${ps.map((p) => `<li><a data-uuid="${esc(p.uuid)}"><i class="fas fa-scroll"></i> ${esc(p.title)}</a></li>`).join("")}</ul>` : "<p><i>None.</i></p>";
  const d = new foundry.applications.api.DialogV2({ window: { title: `${first(pc)}'s papers` },
    content: `<h4>In your hands</h4>${list(held)}<h4>Read before</h4>${list(read)}`,
    buttons: [{ action: "close", label: "Close", default: true }] });
  await d.render(true);
  d.element?.querySelectorAll?.("a[data-uuid]").forEach((a) => {
    a.onclick = async (ev) => { ev.preventDefault(); (await fromUuid(a.dataset.uuid))?.sheet?.render(true); };
  });
  return out;
}
// For the DM Helper's status: who holds which papers on this table (sandbox: the test sandbox's).
export const papersStatusLine = (sandbox = false) => statusLine(journalPapers(), sandbox);

// ---------- the PC step's test (dm-kit/build-test/handouts/test-handouts.mjs): what a window shows of a paper ----------
const CHANNEL = "module.malus-narrator";
export const BUILD = 3;                    // the test checks it runs this build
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
    const read = () => ({ where: el?.querySelector(".mdm-paper-where > span")?.textContent?.trim() || null,
      cover: el?.querySelector(".mdm-paper-cover p")?.textContent?.trim() ?? null,
      // Build 2: Polyglot's script, the blurred picture, the buttons, the notes this viewer may see
      spans: el?.querySelectorAll("span.polyglot-journal").length ?? 0,
      scrambled: el?.querySelectorAll('span.polyglot-journal[data-tooltip="????"]').length ?? 0,
      blurred: el?.querySelector(".mdm-paper-unreadable") ? el.querySelectorAll(".mdm-paper-unreadable img").length : 0,
      unread: el?.querySelector(".mdm-paper-unread-why")?.textContent ?? null,
      pass: !!el?.querySelector(".mdm-paper-pass"),
      notes: entry.pages.filter((pg) => isNote(pg) && pg.testUserPermission(game.user, "OBSERVER")).map((pg) => pg.name),
      foldedNotes: el?.querySelector(".mdm-paper-notefold")?.textContent?.trim() ?? null });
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
  // Build 2: Show or Give as the button does, without its dialogs; /papers without its window
  move: async ({ uuid, op, to }) => { const e = await fromUuid(uuid); return e ? movePaper(e, op, to) : { ok: false, text: "no such journal" }; },
  papers: ({ sandbox }) => papersCommand({ quiet: true, sandbox }),
  // what Polyglot says this window's user can read
  // why a reader is or is not told as unable to read (PC step 2026-11-27: the line never came)
  literacy: ({ names = [] } = {}) => ({ user: game.user.name, last: lastUnreadable, polyglot: !!game.polyglot?.provider,
    readers: names.map((n) => {
      const r = resolve(n), a = actorOf(r.pc);
      let lit = null, err = null;
      try { const out = a ? game.polyglot?.provider?.getUserLanguages?.(a) : null; lit = out?.[1] instanceof Set ? [...out[1]] : (out ? String(out) : null); }
      catch (e) { err = String(e?.message ?? e); }
      return { name: n, pc: r.pc ?? null, actor: a?.name ?? null, literate: lit, error: err };
    }) }),
  reads: () => ({ user: game.user.name, literate: [...(game.polyglot?.literateLanguages ?? [])], known: [...(game.polyglot?.knownLanguages ?? [])] }),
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

let busy = false, again = false;
const started = Date.now();
async function tick() {
  if (!game.user.isGM || !(game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf) return;
  if (busy) { again = true; return; }
  // Polyglot reads WFRP4e's languages a little after "ready": wait for them (a minute at most), so a paper's language is
  // the one it keeps (a paper built before would be rebuilt once)
  if (polyglotOn() && !Object.keys(game.polyglot?.provider?.languages ?? {}).length && Date.now() - started < 60000) return;
  busy = true;
  do {
    again = false;
    try {
      const r = await fetch(BRIDGE + "/handouts", { cache: "no-store" });
      if (r.ok) await sync((await r.json()).handouts ?? []);
    } catch (e) {
      if (!(e instanceof TypeError)) console.warn("Malus DM | handouts", e);   // TypeError = bridge not running
    }
  } while (again);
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
    .mdm-paper-line{margin:0 0 4px}
    .mdm-paper-where{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px}
    .mdm-paper-pass{display:flex;gap:6px;font-style:normal}.mdm-paper-pass button{width:auto;padding:0 10px;line-height:24px}
    .malus-handout .mh-seen{font-style:italic;color:#5a4630;border-bottom:1px solid #7a644066;padding:0 0 6px;margin:0 0 10px}
    .malus-handout.mh-note{background:#f1e6cc;font-size:15px}
    .mdm-paper-unreadable img{filter:blur(7px) sepia(.4);pointer-events:none}
    .mdm-paper-unread-why{font-style:italic;text-align:center;margin:6px 0}
    .mdm-papers{list-style:none;padding:0;margin:0 0 8px}.mdm-papers li{margin:2px 0}.mdm-papers a{cursor:pointer}`;
  document.head.appendChild(css);
  setInterval(tick, 4000);
  tick();
  for (const hook of ["userConnected", "createUser", "updateUser"]) Hooks.on(hook, () => setTimeout(tick, 500));
  Hooks.on("renderJournalEntrySheet", onRender);
  Hooks.on("closeJournalEntrySheet", (app) => { uncovered.delete(app); unfolded.delete(app); });
  Hooks.on("renderChatMessageHTML", onChat);
  game.socket.on(CHANNEL, async (msg) => {
    if (msg?.papersMove && tableWindow()) {           // a player's Show or Give (Build 2, part I)
      const r = await doMove(msg.papersMove).catch((e) => ({ ok: false, text: String(e?.message ?? e) }));
      game.socket.emit(CHANNEL, { papersMoved: { rid: msg.papersMove.rid, to: msg.papersMove.from, ...r } });
    }
    if (msg?.papersMoved?.to === game.user.id) moving.get(msg.papersMoved.rid)?.(msg.papersMoved);
    if (msg?.papersTest) onAsk(msg.papersTest);
    if (msg?.papersTestReply?.to === game.user.id) asked.get(msg.papersTestReply.id)?.(msg.papersTestReply);
  });
  // /papers (Build 2, part J): on that player's screen only, as /map and /look are
  Hooks.on("chatMessage", (log, message) => {
    if (!RX_PAPERS.test(String(message ?? "").trim())) return;
    papersCommand().catch((e) => console.error("Malus DM | /papers", e));
    return false;
  });
  const register = (cc) => {
    try {
      cc?.register?.({ name: "/papers", module: "malus-narrator", description: "The papers your character holds and has read (only you)",
        icon: "<i class='fas fa-scroll'></i>", requiredRole: "NONE", callback: () => { papersCommand().catch(() => {}); return {}; } });
    } catch (e) { console.warn("Malus DM | /papers not registered with Chat Commander", e); }
  };
  if (game.chatCommands) register(game.chatCommands);
  Hooks.on("chatCommandsReady", register);
  globalThis.MalusPapers = { build: BUILD, ask, run: (r, a) => RUNS[r]?.(a ?? {}), statusLine: papersStatusLine, papers: papersCommand };
  console.log("Malus DM | handouts ready");
}
