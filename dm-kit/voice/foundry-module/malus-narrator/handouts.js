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
// Build 3 (parts K to N): more looks ("note", "bill", "ledger", "page"; "hand", "seal", "signed", "rows", "number"), drawn
// with CSS, the system's Caslon Antique for print and two free handwriting fonts in fonts/; a "map" paper cut from a
// travel map Dustin owns, drawn here on the table's window and saved under worlds/<world>/handouts/maps/ (never the DM
// kit); a "pin" puts the paper on a scene as a map note anyone may open (a player who opens it is that PC reading it, and
// the DM hears it once); "Read it to me" plays the paper's writing in the narrator's or the writer's voice, in the window
// that asked and nowhere else (the table's window asks the bridge, POST /handout-voice).
// Slow mail (issue #183, brief project-files/briefs/slow-mail.md): a player's own letter is a paper too (letters.js has its form
// and its Send button; the table's window asks the bridge, POST /handout-letter); "broken" shows a seal broken on the way.
const BRIDGE = "http://127.0.0.1:30777";
const FOLDER = "Handouts";
// who plays which PC comes from Foundry (party.js), never from names in the code
import { resolve as resolveParty, pcOf, gmPC, isPC, isTutorialCopy, gmPCPlayerOnline } from "./party.js";
import { modeOfSpace, sceneSpace } from "./space.js";
import { toTell, whereLine, coverText, receiveText, first, languageKey, canRead, unreadText, writing, spanned, noteName,
  noteFolded, canPass, passTargets, giveAsk, papersOf, statusLine, handOf, sealOf, mapBox, markAt, mapFile, spotsOf, pinPoint,
  pinnedLine, canHear, seenText } from "./papers-view.js";
import { commonTongue } from "./common-tongue.js";
import { setTimeout, setInterval, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM } from "./table.js";   // which window acts as the table (#135)
const OWN = () => CONST.DOCUMENT_OWNERSHIP_LEVELS;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const hash = (s) => { let h = 5381; for (const c of String(s)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };

// the language a paper is written in, from Polyglot's list ({key, label}), or null for no reading rule (Build 2, part G)
const polyglotOn = () => !!game.modules.get("polyglot")?.active;
function langOf(h) {
  if (h.poster || h.map) return null;              // a picture with a face on it, or a map: never a reading rule
  return languageKey(h.language, { languages: game.polyglot?.provider?.languages ?? {}, common: polyglotOn() ? commonTongue() : "",
    recap: /(^|\s)recaps?$/i.test(String(h.folder ?? "").trim()) });   // "Recaps", the sandbox's "Sandbox recaps"
}
// the languages a PC can read, by Polyglot's own rule (the common tongue's wrap included), or null without Polyglot
export function literateOf(actor) {
  try { return game.polyglot?.provider?.getUserLanguages?.(actor)?.[1] ?? null; } catch { return null; }
}

const isAll = (names) => names.some((n) => /^(all|everyone|party)$/i.test(n));

// who a recipient name (a PC's name or first name, or a player's login) means. The player login
// gets the journal; a PC played from the GM window also pops up there while its player login is
// off (GMs see every handout anyway).
function resolve(name) {
  const r = resolveParty(name);
  return { name, label: r.label, user: r.player, viaGM: r.viaGM, gm: r.user, pc: r.pcName, actor: r.pc ?? null };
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
  const style = String(h.style ?? "letter").trim().toLowerCase();
  const w = (t) => spanned(t, key);
  const date = h.dateline ? `<div class="mh-dateline">${w(h.dateline)}</div>` : "";
  const sight = seenText(h);
  const seen = sight ? `<div class="mh-seen">${esc(sight)}</div>` : "";
  // Build 3, part K: the hand, the signature and the wax seal (one of Foundry's own icons pressed into it)
  const hand = handOf(style, h.hand);
  const hc = hand ? ` mh-hand-${hand}` : "";
  const sl = sealOf(h.seal) ?? (h.broken ? sealOf("red") : null);
  const wax = sl ? `<div class="mh-seal mh-seal-${sl.wax}"><img class="mh-seal-icon" src="${esc(sl.icon)}" alt=""></div>` : "";
  const seal = h.broken ? `<div class="mh-seal-broken">${wax}${wax}</div>` : wax;        // its two halves, cracked apart
  const signed = h.signed ? `<div class="mh-signed">${w(String(h.signed))}</div>` : "";
  const body = h.text ? writing(h.text, key) : "";
  if (style === "broadsheet") {
    return `<div class="malus-handout malus-broadsheet">${seen}${h.masthead ? `<div class="mh-masthead">${w(h.masthead)}</div>` : ""}` +
      `<div class="mh-rule"></div>${date}${h.headline ? `<div class="mh-headline">${w(h.headline)}</div>` : ""}` +
      `<div class="mh-columns">${body}</div><div class="mh-rule"></div>${signed}${seal}</div>`;
  }
  if (style === "chronicle") {
    return `<div class="malus-handout malus-chronicle">${seen}<div class="mh-title">${w(h.title)}</div>${date}` +
      `<div class="mh-body">${body}</div>${signed}${seal}</div>`;
  }
  if (style === "note") return `<div class="malus-handout malus-note${hc}">${seen}${date}${body}${signed}${seal}</div>`;
  if (style === "bill") {
    return `<div class="malus-handout malus-bill">${seen}${h.headline ? `<div class="mh-headline">${w(h.headline)}</div>` : ""}` +
      `<div class="mh-rule"></div>${date}<div class="mh-body">${body}</div><div class="mh-signline">${h.signed ? w(String(h.signed)) : ""}</div>${seal}</div>`;
  }
  if (style === "ledger") {
    const rows = (Array.isArray(h.rows) ? h.rows : []).filter((r) => Array.isArray(r) && r.length);
    const table = rows.length ? `<table class="mh-ledger-rows"><tbody>${rows.map((r) => `<tr>${r.map((c, i) =>
      `<td${i === r.length - 1 && r.length > 1 ? ' class="mh-sum"' : ""}>${w(String(c ?? ""))}</td>`).join("")}</tr>`).join("")}</tbody></table>` : "";
    return `<div class="malus-handout malus-ledger">${seen}${date}${body ? `<div class="mh-body">${body}</div>` : ""}${table}${signed}${seal}</div>`;
  }
  if (style === "page") {
    return `<div class="malus-handout malus-page">${seen}${date}<div class="mh-body">${body}</div>${signed}${seal}` +
      `${h.number != null && h.number !== "" ? `<div class="mh-pageno">${esc(String(h.number))}</div>` : ""}</div>`;
  }
  return `<div class="malus-handout${hc}">${seen}${date}${body}${signed}${seal}</div>`;
}
// a paper with writing on it: its text, or a ledger's rows
const hasWriting = (h) => !!h.text || (String(h.style ?? "").trim().toLowerCase() === "ledger" && Array.isArray(h.rows) && h.rows.length > 0);

// the paper's own pages (never its notes, which keep their place when the paper is rebuilt)
function pagesFor(h, lang = null) {
  const pages = [], sight = seenText(h);
  if (h.src) pages.push({ name: h.title, type: "image", src: h.src, image: { caption: h.caption ?? "" }, sort: 100 });
  const ownTitle = ["chronicle", "broadsheet"].includes(String(h.style ?? "").trim().toLowerCase());   // they print their own title
  if (hasWriting(h)) pages.push({ name: h.src ? "Text" : h.title, type: "text", sort: 200, ...(ownTitle ? { title: { show: false, level: 1 } } : {}),
    text: { content: styled(h, lang?.key ?? ""), format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML } });
  else if (sight) pages.push({ name: "What you see", type: "text", sort: 150,
    text: { content: `<div class="malus-handout"><div class="mh-seen">${esc(sight)}</div></div>`, format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML } });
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
    if (h.error) { status[h.id] = `NOT SHARED, the file has a problem: ${h.error}`; await unpin(h.id); continue; }
    const forAll = isAll([].concat(h.for ?? []).map(String));
    if (h.prepared) { status[h.id] = "prepared: no journal until a line hands it over."; await unpin(h.id); continue; }
    // a map handout (Build 3, part L): its picture is cut once per rev on this window, the first time it is handed over
    if (h.map && !h.src) {
      const was = game.journal.find((j) => j.getFlag("world", "handout")?.id === h.id)?.getFlag("world", "handout");
      if (was?.mapRev === h.rev && was.mapSrc) h.src = was.mapSrc;
      else {
        try { h.src = await mapPicture(h); }
        catch (e) { status[h.id] = `NOT SHARED: the map piece could not be made: ${String(e?.message ?? e)}`; continue; }
      }
    }
    // readers: the bridge's (an old file's "for" names among them, t 0); an older bridge sends none: "for" as before
    const readers = Array.isArray(h.readers) ? h.readers : [].concat(h.for ?? []).filter((n) => !isAll([String(n)])).map((pc) => ({ pc: String(pc), t: 0 }));
    const names = readers.map((r) => String(r.pc));
    const pinned = !!h.pinned;                       // out on a map for anyone to find (Build 3, part M)
    if (!forAll && !names.length && !pinned && h.pin) {      // it went from its pin before anyone read it
      status[h.id] = `gone before anyone read it${h.gone ? `: ${h.gone}` : ""}; its pin is taken down.`; await unpin(h.id); continue;
    }
    if (!h.title || (!forAll && !names.length && !pinned) || !(h.src || hasWriting(h))) {
      status[h.id] = 'NOT SHARED: needs "title", "for" (or a line handing it over) and an "image", "map" or "text".'; continue;
    }
    const all = forAll;
    const who = all ? [] : names.map(resolve);
    const ownership = { default: all || pinned ? OWN().OBSERVER : OWN().NONE };
    for (const r of who) if (r.user) ownership[r.user.id] = OWN().OBSERVER;
    const lang = langOf(h);
    const written = !!lang && !!h.src && h.written === true;        // a picture that is nothing but writing
    const paper = { holder: h.holder ?? null, held: !!h.held, gone: h.gone ?? null, readers: [...new Set(names.map(first))], all,
      lang: lang && (hasWriting(h) || written) ? { key: lang.key, label: lang.label } : null, written, title: h.title,
      // Build 3: pinned on a map; writing to read out; a map piece's picture for this rev
      pinned, pinScene: pinned ? String(h.pin?.scene ?? "") : null, hasText: hasWriting(h),
      ...(h.map ? { mapSrc: h.src, mapRev: h.rev } : {}),
      ...(h.letter ? { letter: { to: h.letter.to, at: h.letter.at, asked: !!h.asked } } : {}) };      // a player's own (slow mail)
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

    // the old way, for an old file's "for" names and a paper for everyone: open it once for those logged in. A pinned
    // paper pops up for nobody, and a reader who opened it from its pin opened it themselves ("self").
    const old = all ? [] : who.filter((r, i) => !readers[i].t && !readers[i].self && !pinned);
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
    // the paper's marker on its map (Build 3, part M): put there while it is pinned, taken away once someone holds it
    const pinSaid = await syncPin(entry, h).catch((e) => `the pin could not be put up: ${String(e?.message ?? e)}`);
    // what each reader noticed (Build 2, part H)
    const notes = await syncNotes(entry, h, names);
    for (const n of notes.waiting) waiting.push(n);
    // who cannot read it (Build 2, part G): told to the DM once per paper and PC, by the bridge
    if (paper.lang && !all) {
      const cannot = names.filter((n) => { const a = resolve(n).actor; const lit = a ? literateOf(a) : null; return lit && !lit.has(paper.lang.key); });
      if (cannot.length) unreadable[h.id] = { pcs: cannot.map(first), title: h.title, language: paper.lang.label };
    }
    const before = entry.getFlag("world", "handout") ?? {};
    const after = { ...before, ...paper, shownTo: [...shownTo], told, notesShown: notes.notesShown };
    if (JSON.stringify(before) !== JSON.stringify(after)) await entry.setFlag("world", "handout", after);

    // a line for handouts\status.md, so the DM knows where it got to (the bridge adds the holder and readers)
    const shownNames = [...shownTo].map((id) => id.startsWith("gm:") ? "the GM screen" : game.users.get(id)?.name).filter(Boolean);
    const parts = [`journal "${entry.name}"`];
    if (pinSaid) parts.push(pinSaid);
    if (all) parts.push("shared with everyone");
    else if (pinned) parts.push("any player may open it from its pin");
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
// What our own lines on an open paper stand in: a strip between the window's title and the paper. Foundry lays a journal
// window's content out side by side, so a line put in there takes the paper's own width (slow mail's PC test, #183).
function barsOf(el, box) {
  el.querySelectorAll(".mdm-paper-bars").forEach((x) => x.remove());
  const bars = document.createElement("div");
  bars.className = "mdm-paper-bars";
  box !== el && box.parentElement ? box.before(bars) : box.prepend(bars);
  return bars;
}

function onRender(app, el) {
  const entry = app?.document;
  const f = entry?.getFlag?.("world", "handout");
  if (!f || !Array.isArray(f.readers)) return;     // not a paper, or not synced since this build
  el = el instanceof HTMLElement ? el : el?.[0];
  const box = el?.querySelector?.(".window-content") ?? el;
  if (!box) return;
  box.querySelectorAll(":scope > .mdm-paper-cover").forEach((x) => x.remove());
  const bars = barsOf(el, box);
  box.classList.remove("mdm-paper-covered");
  const viewerPC = pcOf(game.user)?.name ?? null;
  const claude = game.user.name === "Claude";
  const line = whereLine(f, viewerPC) ?? pinnedLine(f);
  // a player who opens a pinned paper is that PC reading it (Build 3, part M): the table's window tells the bridge
  // (on a Gamemaster login, the PC played from it, unless its player is on their own login: then that login reads)
  const reader = claude ? null : game.user.isGM ? (gmPCPlayerOnline() ? null : gmPC()?.name ?? null) : viewerPC;
  const rk = `${f.id}:${first(reader)}`;
  if (f.pinned && reader && !(f.readers ?? []).some((r) => first(r).toLowerCase() === first(reader).toLowerCase()) && !reported.has(rk)) {
    reported.add(rk);
    askTable("read", { id: f.id }).then((r) => { if (!r?.ok) reported.delete(rk); }, () => reported.delete(rk));   // tried again next time
  }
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
    bars.append(d);
  }
  // a picture that is nothing but writing, for a viewer whose PC cannot read its language (Build 2, part G)
  // (by a class on the sheet, so a page drawn after this hook is caught too)
  box.classList.remove("mdm-paper-unreadable");
  if (f.written && f.lang && !canRead({ gm: game.user.isGM, key: f.lang.key, literate: game.polyglot?.literateLanguages })) {
    box.classList.add("mdm-paper-unreadable");
    const n = document.createElement("p");
    n.className = "mdm-paper-unread-why";
    n.innerHTML = `<i class="fas fa-eye-low-vision"></i> ${esc(unreadText(f.lang.label))}`;
    bars.prepend(n);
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
    bars.prepend(d);
  }
  const cover = coverText({ gm: game.user.isGM, claude: game.user.name === "Claude", gmPC: gmPC()?.name ?? null,
    readers: f.readers, party: party(), all: !!f.all || !!f.pinned });
  const readable = canRead({ gm: game.user.isGM, key: f.lang?.key, literate: game.polyglot?.literateLanguages });
  const hearBar = () => { if (canHear({ claude, hasText: f.hasText, all: !!f.all, covered: false, readable })) hearButton(bars, entry, f); };
  if (!cover || uncovered.has(app)) { hearBar(); return; }
  box.classList.add("mdm-paper-covered");                // every part of the paper hidden, however far it scrolls
  bars.hidden = true;                                    // and our own lines on it
  const c = document.createElement("div");
  c.className = "mdm-paper-cover";
  c.innerHTML = `<p><i class="fas fa-eye-slash"></i> ${esc(cover)}</p><p class="mdm-paper-cover-why">Covered on this screen, ` +
    `so someone playing from it does not read another character's paper.</p><button type="button"><i class="fas fa-eye"></i> Show</button>`;
  c.querySelector("button").onclick = (ev) => { ev.preventDefault(); uncovered.add(app); c.remove(); box.classList.remove("mdm-paper-covered"); bars.hidden = false; hearBar(); };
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

// ---------- Build 3, part N: Read it to me ----------
let hearing = null;                         // {sound, id, src}: the paper playing in this window, and only here
const stopHearing = () => { try { hearing?.sound?.stop?.(); } catch { /* gone */ } hearing = null; document.querySelectorAll(".mdm-paper-hear button").forEach(resetHear); };
const resetHear = (b) => { b.disabled = false; b.dataset.state = ""; b.innerHTML = '<i class="fas fa-volume-high"></i> Read it to me'; };
function hearButton(bars, entry, f) {
  const d = document.createElement("div");
  d.className = "mdm-paper-hear";
  d.innerHTML = '<button type="button"></button><span class="mdm-paper-hear-why"></span>';
  const b = d.querySelector("button"), why = d.querySelector("span");
  resetHear(b);
  if (hearing?.id === f.id) { b.dataset.state = "playing"; b.innerHTML = '<i class="fas fa-stop"></i> Stop'; }
  b.onclick = (ev) => { ev.preventDefault(); hear(b, why, f).catch((e) => { why.textContent = String(e?.message ?? e); resetHear(b); }); };
  bars.append(d);
}
// Never by itself: only a press. The clip is asked of the table's window, made once per paper and rev, and played here.
async function hear(b, why, f) {
  if (b.dataset.state === "playing") { stopHearing(); return; }
  stopHearing();
  why.textContent = "";
  b.disabled = true; b.dataset.state = "asking"; b.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Finding the voice...';
  let r = null;
  for (let i = 0; i < 70; i++) {                         // a render takes a few seconds; give it two minutes at most
    r = await askTable("voice", { id: f.id });
    if (!r?.ok || !r.pending) break;
    await new Promise((res) => setTimeout(res, 2000));
  }
  if (!r?.ok || !r.src) { resetHear(b); why.textContent = `No voice: ${r?.why ?? r?.text ?? "it did not come in time"}.`; lastHeard = { id: f.id, error: why.textContent }; return; }
  const Helper = foundry.audio?.AudioHelper ?? globalThis.AudioHelper;
  lastHeard = { id: f.id, src: r.src, made: !!r.made };
  // this window only. Foundry holds sound until the window has had a click or key (game.audio.locked); a press of the
  // button is one, so in play it starts at once
  const sound = await Helper.play({ src: r.src, volume: 0.9, autoplay: true, loop: false }, false);
  hearing = { sound, id: f.id, src: r.src };
  b.disabled = false; b.dataset.state = "playing"; b.innerHTML = '<i class="fas fa-stop"></i> Stop';
  try { sound?.addEventListener?.("end", () => { if (hearing?.sound === sound) stopHearing(); }); } catch { /* an older Sound */ }
}
let lastHeard = null;

// ---------- asking the table's window (Build 3): a pinned paper read, a paper's voice ----------
const asking = new Map();
const reported = new Set();
export async function askTable(kind, q) {
  if (!active()) return { ok: false, text: "No Gamemaster window is open." };
  const ask = { rid: Math.random().toString(36).slice(2), kind, from: game.user.id, ...q };
  if (tableGM()) return answerTable(ask);
  return new Promise((resolve) => {
    const t = setTimeout(() => { asking.delete(ask.rid); resolve({ ok: false, text: "The Gamemaster window didn't answer" }); }, 15000);
    asking.set(ask.rid, (r) => { clearTimeout(t); asking.delete(ask.rid); resolve(r); });
    game.socket.emit(CHANNEL, { papersAsk: ask });
  });
}
async function answerTable(q) {
  const user = game.users.get(q.from);
  if (!user) return { ok: false, text: "no such user" };
  const call = async (path, body) => {
    try {
      return await (await fetch(BRIDGE + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
    } catch { return { ok: false, why: "the DM isn't running (the bridge did not answer)" }; }
  };
  if (q.kind === "read") {
    const pc = user.isGM ? (user.name === "Claude" || gmPCPlayerOnline() ? null : gmPC()?.name ?? null) : pcOf(user)?.name ?? null;
    if (!pc) return { ok: false, text: "that login plays no character" };
    const r = await call("/handout-read", { id: q.id, pc: first(pc), player: user.name });
    if (r?.facts?.length) { again = true; tick(); }
    return r;
  }
  if (q.kind === "voice") return call("/handout-voice", { id: q.id });
  // slow mail (#183): a letter written, or its Send pressed, by the PC that login plays at the table open now
  if (q.kind === "letter") {
    const pc = pcOf(user)?.name ?? null;
    if (!pc) return { ok: false, why: "that login plays no character" };
    const r = await call("/handout-letter", { op: q.op, mode: modeOfSpace(sceneSpace(game.scenes.active)), id: q.id, pc: first(pc),
      player: user.isGM ? null : user.name, to: q.to, at: q.at, text: q.text, penned: q.penned, language: q.language });
    if (r?.ok) { again = true; tick(); }
    return r;
  }
  return { ok: false, text: "unknown ask" };
}

// ---------- Build 3, part L: a map piece cut from a travel map Dustin owns ----------
const MAP_OUT = 1024;                        // the piece's size in pixels
const PARCHMENT = "#e4d3a8", INK = "#2a1a0e";
const loadImage = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(`the map's picture would not load (${src})`)); i.src = src; });
// The travel map's own picture, found as travel.js finds it when it makes the map's scene, without making one: the
// scene's picture when it has one; else the catalogue's art, the module scene's picture or the module's own picture;
// else the cut of the world sheet (PC step 2026-11-27: a map nobody had shown yet had no scene).
const bgOf = (s) => { try { const lv = s?.initialLevel ?? s?.levels?.contents?.[0] ?? null; return lv?.background?.src ?? s?.background?.src ?? null; } catch { return s?.background?.src ?? null; } };
async function mapSource(T, ch, map, space) {
  const scene = await T.sceneForMap(map.id, space);
  if (bgOf(scene)) return bgOf(scene);
  const e = (ch.cat ?? []).find((x) => x.id === map.id);
  if (e?.art) return e.art;
  if (e?.source?.pack) {
    const doc = await game.packs.get(e.source.pack)?.getDocument(e.source.id).catch(() => null);
    const b = (doc?.levels?.contents?.[0] ?? doc?.levels?.[0])?.background?.src ?? doc?.background?.src ?? doc?.img ?? null;
    if (b) return b;
  }
  if (e?.source?.img) return e.source.img;
  const sh = ch.sheets ?? {};
  if (map.kind === "overview" || (sh.cuts ?? []).some((c) => c.id === map.id)) return `${sh.dir ?? "assets/malus-maps/old-world"}/${map.id}.webp`;
  return null;
}
async function mapPicture(h) {
  const T = globalThis.MalusTravel, G = T?.geo;
  if (!T || !G) throw new Error("the travel maps are not loaded in this window");
  const m = h.map ?? {}, space = String(h.id).startsWith("sandbox-") ? "sandbox" : "campaign";
  const ch = await T.loadChain();
  const hit = G.findMap(ch.maps, m.of);
  if (!hit.map) throw new Error(hit.error ?? `"${m.of}" could be: ${(hit.choices ?? []).join(", ")}`);
  const map = hit.map;
  if (!Array.isArray(map.m)) throw new Error(`"${map.title}" is a town map; a map handout is cut from a travel map`);
  const src = await mapSource(T, ch, map, space);
  if (!src) throw new Error(`no picture found for "${map.title}"`);
  if (!ch.mpp) throw new Error("the travel maps have no scale");
  const point = async (at) => {
    const r = await T.resolvePoint(space, at ?? "party", { map: map.id });
    if (r.error) throw new Error(r.error);
    const u = G.toMap(map, r.w);
    if (!u) throw new Error(`"${at}" is not on "${map.title}"`);
    return u;
  };
  const centre = await point(m.around ?? "party");
  const miles = Number(m.miles) > 0 ? Number(m.miles) : 30, dw = miles / ch.mpp;
  const w0 = G.toWorld(map, centre), u1 = G.toMap(map, [w0[0] + dw, w0[1]]);
  const img = await loadImage(src);
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const box = mapBox({ u: centre, hx: Math.abs((u1?.[0] ?? centre[0]) - centre[0]), imgW: iw, imgH: ih });
  const cv = document.createElement("canvas");
  cv.width = cv.height = MAP_OUT;
  const g = cv.getContext("2d");
  const sketch = String(m.look ?? "sketch").toLowerCase() !== "plain";
  if (sketch) {
    // drained of colour and tinted like ink on parchment, with soft edges
    g.fillStyle = PARCHMENT; g.fillRect(0, 0, MAP_OUT, MAP_OUT);
    g.filter = "grayscale(1) sepia(0.8) contrast(1.25) brightness(1.08)";
    g.globalAlpha = 0.9;
  }
  g.drawImage(img, box.sx, box.sy, box.side, box.side, 0, 0, MAP_OUT, MAP_OUT);
  g.filter = "none"; g.globalAlpha = 1;
  // the party's own map (#188): a piece cut from it has the same wrong spots as the table's map
  const PM = globalThis.MalusPartyMap, piece = { mapId: map.id, space, scale: iw / 100 * MAP_OUT / box.side, toPx: (u) => markAt(u, box, { imgW: iw, imgH: ih, out: MAP_OUT }) };
  try { await PM?.paintPiece?.(g, { ...piece, stage: "paper" }); } catch (e) { console.warn("Malus DM | the party's map on a map piece", e); }
  if (sketch) {
    g.globalCompositeOperation = "multiply"; g.fillStyle = "#dcc79a"; g.fillRect(0, 0, MAP_OUT, MAP_OUT);
    g.globalCompositeOperation = "source-over";
    const c = MAP_OUT / 2, rg = g.createRadialGradient(c, c, MAP_OUT * 0.3, c, c, MAP_OUT * 0.72);
    rg.addColorStop(0, "rgba(228,211,168,0)"); rg.addColorStop(1, "rgba(228,211,168,1)");
    g.fillStyle = rg; g.fillRect(0, 0, MAP_OUT, MAP_OUT);
  }
  try { await PM?.paintPiece?.(g, { ...piece, stage: "ink" }); } catch (e) { console.warn("Malus DM | the party's map on a map piece", e); }
  // the marks: ink crosses with their labels in the rough hand
  try { await document.fonts.load('40px "MalusHandRough"'); } catch { /* the fallback face */ }
  for (const k of m.marks ?? []) {
    const at = markAt(await point(k.at), box, { imgW: iw, imgH: ih, out: MAP_OUT });
    if (!at) continue;
    const [x, y] = at, r = 16;
    g.strokeStyle = INK; g.lineWidth = 6; g.lineCap = "round";
    g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke();
    if (k.label) {
      g.font = '44px "MalusHandRough", "CaslonAntique", serif'; g.fillStyle = INK; g.textBaseline = "middle";
      g.fillText(String(k.label), Math.min(x + r + 10, MAP_OUT - g.measureText(String(k.label)).width - 8), y);
    }
  }
  const blob = await new Promise((res) => cv.toBlob(res, "image/webp", 0.88));
  if (!blob) throw new Error("the piece could not be saved as a picture");
  const FP = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
  const base = `worlds/${game.world.id}/handouts`, dir = `${base}/maps`;
  for (const d of [base, dir]) { try { await FP.createDirectory("data", d, {}); } catch { /* there already */ } }
  const name = mapFile(h.id, h.rev);
  const up = await FP.upload("data", dir, new File([blob], name, { type: "image/webp" }), {}, { notify: false });
  if (up === false || up?.status === "error") throw new Error(`the upload was refused (${up?.message ?? "no answer"})`);
  return `${dir}/${name}?v=${String(h.rev ?? "")}`;
}

// ---------- Build 3, part M: a paper pinned on a map ----------
const PIN_FLAG = "paperPin";               // a pin note's flag: {id, key, gone?}
const isPin = (n) => { const f = (n?.document ?? n)?.getFlag?.("world", PIN_FLAG); return !!f && !f.gone; };
const levelOf = (s) => { try { return s.initialLevel?.id ?? s.levels?.contents?.[0]?.id ?? null; } catch { return null; } };
async function pinXY(scene, at) {
  const d = scene.dimensions ?? {};
  const dims = { sceneX: d.sceneX ?? 0, sceneY: d.sceneY ?? 0, size: d.size ?? scene.grid?.size ?? 100, distance: scene.grid?.distance ?? 2 };
  if (Array.isArray(at)) return pinPoint(at, dims);
  const m = game.macros.getName("Scene Maker");
  if (!m) return { error: "no Scene Maker macro to find the spot" };
  const args = { action: "where", place: scene.name };
  return pinPoint(at, dims, spotsOf(String((await m.execute({ args, ...args })) ?? "")));
}
// a paper that is no longer out on a map (gone before anyone read it, its pin taken out of the file, a broken file):
// its pins come down and its journal is no longer open to every player (its readers keep theirs)
async function unpin(id) {
  const notes = game.scenes.contents.flatMap((s) => s.notes.filter((n) => n.getFlag("world", PIN_FLAG)?.id === id && isPin(n)));
  for (const n of notes) await n.update({ entryId: null, text: `${n.text ?? ""} (taken)`, "texture.tint": "#777777", [`flags.world.${PIN_FLAG}.gone`]: true });
  const entry = game.journal.find((j) => j.getFlag("world", "handout")?.id === id);
  const f = entry?.getFlag("world", "handout");
  if (f?.pinned) {
    await entry.update({ "ownership.default": OWN().NONE });
    await entry.setFlag("world", "handout", { ...f, pinned: false });
  }
}
async function syncPin(entry, h) {
  const mine = game.scenes.contents.flatMap((s) => s.notes.filter((n) => n.getFlag("world", PIN_FLAG)?.id === h.id && isPin(n)));
  const takeDown = async (n) => n.update({ entryId: null, text: `${n.text ?? ""} (taken)`, "texture.tint": "#777777",
    [`flags.world.${PIN_FLAG}.gone`]: true });       // kept, never deleted: it opens nothing now
  if (!h.pinned) {
    for (const n of mine) await takeDown(n);
    return mine.length ? "its pin was taken down (someone holds it now)" : null;
  }
  const want = h.pin ?? {};
  const scene = game.scenes.find((s) => s.name === want.scene) ?? game.scenes.find((s) => s.name.toLowerCase() === String(want.scene).toLowerCase());
  if (!scene) return `NOT PINNED: no scene called "${want.scene}"`;
  for (const n of mine.filter((n) => n.parent !== scene)) await takeDown(n);
  const label = String(want.label ?? h.title);
  const key = JSON.stringify([want.at, label]);
  const have = mine.find((n) => n.parent === scene);
  if (have && have.getFlag("world", PIN_FLAG)?.key === key && have.entryId === entry.id) return `pinned on "${scene.name}"`;
  const pt = await pinXY(scene, want.at);
  if (pt.error) return `NOT PINNED: ${pt.error}`;
  const data = { x: pt.x, y: pt.y, entryId: entry.id, text: label, fontSize: 24, iconSize: 40, textAnchor: 1, global: true,
    texture: { src: "icons/svg/book.svg", tint: "#e8d9b0" }, flags: { world: { [PIN_FLAG]: { id: h.id, key } } } };
  const lv = levelOf(scene);
  if (have) await have.update(data);
  else await scene.createEmbeddedDocuments("Note", [lv ? { ...data, level: lv } : data]);
  return `pinned on "${scene.name}"`;
}
// Foundry hides every map note behind each user's own "display notes" switch. A pinned paper must be seen and clicked
// without anyone changing a setting, so while that switch is off the notes layer is shown here with only the paper
// pins on it (the other notes stay hidden, as the switch has them). Nothing is saved: it is this window's display only.
function pinsShow() {
  const layer = canvas?.notes;
  if (!layer?.objects || !canvas.ready) return;
  let toggled = false;
  try { toggled = game.settings.get("core", "notesDisplayToggle"); } catch { /* none */ }
  if (layer.active || toggled) return;
  const pins = layer.placeables.filter(isPin);
  if (!pins.length) return;
  layer.objects.visible = true;
  layer.interactiveChildren = true;
  for (const n of layer.placeables) if (!isPin(n)) n.visible = false;
}
function pinsInit() {
  Hooks.on("canvasReady", () => {
    const L = canvas.notes;
    if (L && !L._mdmPins) {
      const off = L._deactivate.bind(L);
      L._deactivate = (...a) => { const r = off(...a); pinsShow(); return r; };
      L._mdmPins = true;
    }
    setTimeout(pinsShow, 300);
  });
  Hooks.on("refreshNote", (n) => {
    if (!isPin(n) && canvas.notes?.objects?.visible && !canvas.notes.active) {
      let toggled = false;
      try { toggled = game.settings.get("core", "notesDisplayToggle"); } catch { /* none */ }
      if (!toggled) n.visible = false;
    }
  });
  for (const hk of ["createNote", "updateNote", "deleteNote"]) Hooks.on(hk, () => setTimeout(pinsShow, 200));
  Hooks.on("clientSettingChanged", (k) => { if (String(k).endsWith("notesDisplayToggle")) setTimeout(pinsShow, 100); });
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
  if (tableGM()) return doMove(q);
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
  const list = (ps) => ps.length ? `<ul class="mdm-papers">${ps.map((p) => `<li><a data-uuid="${esc(p.uuid)}"><i class="fas fa-scroll"></i> ${esc(p.title)}</a></li>`).join("")}</ul>` : "<p><i>None.</i></p>";
  const d = new foundry.applications.api.DialogV2({ window: { title: `${first(pc)}'s papers` },
    content: `<h4>In your hands</h4>${list(held)}<h4>Read before</h4>${list(read)}`,
    buttons: [{ action: "letter", label: "Write a letter", icon: "fas fa-feather", callback: () => { globalThis.MalusLetters?.open(); } },
      { action: "close", label: "Close", default: true }] });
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
export const BUILD = 7;                    // the test checks it runs this build (6: letters and broken seals, #183; 7: our lines above the paper, not beside it)
const opened = new Set();                  // journal ids this window opened by itself (sync), for the test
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
      // Build 3: the look and its parts, the map piece, the Read button
      looks: [...(el?.querySelectorAll(".malus-handout") ?? [])].map((x) => x.className),
      fonts: [...(el?.querySelectorAll(".malus-handout") ?? [])].map((x) => getComputedStyle(x).fontFamily),
      seal: !!el?.querySelector(".mh-seal img"), rows: el?.querySelectorAll(".mh-ledger-rows tr").length ?? 0,
      images: [...(el?.querySelectorAll("img") ?? [])].map((i) => i.getAttribute("src")).filter((s) => !/^icons\//.test(s ?? "")),
      hear: !!el?.querySelector(".mdm-paper-hear button"),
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
  build: () => ({ build: BUILD, user: game.user.name, table: !!tableGM() }),
  // Build 2: Show or Give as the button does, without its dialogs; /papers without its window
  move: async ({ uuid, op, to }) => { const e = await fromUuid(uuid); return e ? movePaper(e, op, to) : { ok: false, text: "no such journal" }; },
  papers: ({ sandbox }) => papersCommand({ quiet: true, sandbox }),
  // what Polyglot says this window's user can read
  // why a reader is or is not told as unable to read (PC step 2026-11-27: the line never came)
  literacy: ({ names = [] } = {}) => ({ user: game.user.name, last: lastUnreadable, polyglot: !!game.polyglot?.provider,
    readers: names.map((n) => {
      const r = resolve(n), a = r.actor;
      let lit = null, err = null;
      try { const out = a ? game.polyglot?.provider?.getUserLanguages?.(a) : null; lit = out?.[1] instanceof Set ? [...out[1]] : (out ? String(out) : null); }
      catch (e) { err = String(e?.message ?? e); }
      return { name: n, pc: r.pc ?? null, actor: a?.name ?? null, literate: lit, error: err };
    }) }),
  reads: () => ({ user: game.user.name, literate: [...(game.polyglot?.literateLanguages ?? [])], known: [...(game.polyglot?.knownLanguages ?? [])] }),
  // Build 3: the handwriting fonts loaded in this window; the pins this window shows on its map and opening one by a
  // double-click, as a person would; "Read it to me" pressed on an open paper; what this window is playing
  fonts: async () => {
    for (const f of ['24px "MalusHandNeat"', '24px "MalusHandRough"', '20px "CaslonAntique"']) { try { await document.fonts.load(f); } catch { /* none */ } }
    return { user: game.user.name, neat: document.fonts.check('24px "MalusHandNeat"'), rough: document.fonts.check('24px "MalusHandRough"'),
      caslon: document.fonts.check('20px "CaslonAntique"') };
  },
  pins: async ({ scene, open }) => {
    const s = game.scenes.find((x) => x.name === scene);
    if (s && canvas.scene?.id !== s.id) { await s.view(); await new Promise((r) => setTimeout(r, 3000)); }
    pinsShow();
    const L = canvas.notes, toggled = (() => { try { return game.settings.get("core", "notesDisplayToggle"); } catch { return null; } })();
    const pins = (L?.placeables ?? []).filter(isPin).map((n) => ({ id: n.document.id, paper: n.document.getFlag("world", PIN_FLAG).id,
      text: n.document.text, visible: !!n.visible, worldVisible: !!n.worldVisible, canView: !!n._canView?.(game.user) }));
    const others = (L?.placeables ?? []).filter((n) => !isPin(n)).map((n) => ({ text: n.document.text, visible: !!n.visible }));
    let opened = null;
    if (open) {
      const n = (L?.placeables ?? []).find((x) => isPin(x) && x.document.getFlag("world", PIN_FLAG).id === open);
      if (n) { n._onClickLeft2(new PointerEvent("pointerdown")); await new Promise((r) => setTimeout(r, 1500)); }
      opened = [...(foundry.applications.instances?.values?.() ?? [])].some((a) => a.document?.getFlag?.("world", "handout")?.id === open && a.rendered);
    }
    return { user: game.user.name, scene: canvas.scene?.name ?? null, toggled, layerShown: !!L?.objects?.visible, clickable: !!L?.interactiveChildren, pins, others, opened };
  },
  hear: async ({ uuid, stop }) => {
    const entry = await fromUuid(uuid);
    if (!entry) return { error: "no such journal" };
    await entry.sheet.render(true);
    await new Promise((r) => setTimeout(r, 800));
    const el = entry.sheet.element instanceof HTMLElement ? entry.sheet.element : entry.sheet.element?.[0];
    const b = el?.querySelector(".mdm-paper-hear button");
    if (!b) return { user: game.user.name, button: false };
    lastHeard = null;
    b.click();
    for (let i = 0; i < 70 && !lastHeard; i++) await new Promise((r) => setTimeout(r, 2000));
    for (let i = 0; i < 20 && lastHeard?.src && hearing?.src !== lastHeard.src; i++) await new Promise((r) => setTimeout(r, 500));
    const out = { user: game.user.name, button: true, heard: lastHeard, playing: hearing?.src ?? null, locked: !!game.audio?.locked };
    if (stop) stopHearing();
    return out;
  },
  playing: () => ({ user: game.user.name, playing: hearing?.src ?? null,
    sounds: [...(game.audio?.playing?.values?.() ?? [])].map((s) => String(s.src)).filter((s) => s.includes("/paper-")) }),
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
  const me = q?.who === "table" ? tableGM() && game.user.name !== "Claude" : q?.who === game.user.id;
  if (!me || !game.users.get(q?.from)?.isGM || !RUNS[q.run]) return;
  let reply;
  try { reply = { value: await RUNS[q.run](q.args ?? {}) }; } catch (e) { reply = { error: String(e?.message ?? e) }; }
  game.socket.emit(CHANNEL, { papersTestReply: { id: q.id, to: q.from, ...reply } });
}

let busy = false, again = false;
const started = Date.now();
async function tick() {
  if (!game.user.isGM || !tableGM()) return;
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

const font = (f) => { try { return foundry.utils.getRoute(`modules/malus-narrator/fonts/${f}`); } catch { return `modules/malus-narrator/fonts/${f}`; } };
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
    .application:has(> .mdm-paper-bars){display:flex;flex-direction:column}
    .mdm-paper-bars + .window-content{flex:1 1 0;min-height:0}
    .mdm-paper-bars{flex:0 0 auto;display:flex;flex-direction:column;gap:4px;padding:6px 10px;background:#2a2118;color:#f0e6d0;border-bottom:1px solid #7a6440}
    .mdm-paper-bars:empty,.mdm-paper-bars[hidden]{display:none}
    .mdm-paper-bars a{color:#e8c98a}.mdm-paper-bars button{background:#e9dcbc;color:#2a1f14;border:1px solid #7a6440}
    .mdm-paper-bars button:hover{background:#fff3d6;color:#2a1f14}.mdm-paper-bars button i{color:inherit}
    .mdm-paper-where{font-style:italic;padding:0 0 0 8px;margin:0;border-left:3px solid #b08d57}
    .mdm-paper-covered > :not(.mdm-paper-cover){visibility:hidden !important}
    .mdm-paper-covered{overflow:hidden !important;position:relative}
    .mdm-paper-cover{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:200px;
      gap:8px;background:var(--color-cool-5, #1b1712);color:var(--color-light-1, #eee);text-align:center;padding:20px}
    .mdm-paper-cover p{margin:0;font-size:16px}.mdm-paper-cover .mdm-paper-cover-why{font-size:12px;opacity:.75}
    .mdm-paper-cover button{width:auto;padding:2px 14px}
    .mdm-paper-line{margin:0 0 4px}
    .mdm-paper-where{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px}
    .mdm-paper-pass{display:flex;flex-wrap:wrap;gap:6px;font-style:normal}.mdm-paper-pass button{width:auto;padding:0 10px;line-height:24px}
    .malus-handout .mh-seen{font-style:italic;color:#5a4630;border-bottom:1px solid #7a644066;padding:0 0 6px;margin:0 0 10px}
    .malus-handout.mh-note{background:#f1e6cc;font-size:15px}
    .mdm-paper-unreadable img{filter:blur(7px) sepia(.4);pointer-events:none}
    .mdm-paper-unread-why{font-style:italic;margin:0}
    .mdm-papers{list-style:none;padding:0;margin:0 0 8px}.mdm-papers li{margin:2px 0}.mdm-papers a{cursor:pointer}
    @font-face{font-family:"MalusHandNeat";src:url("${font("pinyon-script.woff2")}") format("woff2");font-display:swap}
    @font-face{font-family:"MalusHandRough";src:url("${font("caveat-brush.woff2")}") format("woff2");font-display:swap}
    .malus-broadsheet,.malus-bill,.malus-page{font-family:"CaslonAntique",var(--font-serif,Georgia),serif}
    .malus-handout.mh-hand-neat{font-family:"MalusHandNeat","CaslonAntique",serif;font-size:25px;line-height:1.3}
    .malus-handout.mh-hand-rough{font-family:"MalusHandRough","CaslonAntique",serif;font-size:22px;line-height:1.3}
    .malus-handout:is(.mh-hand-neat,.mh-hand-rough) :is(.mh-dateline,.mh-seen){font-family:"CaslonAntique",serif;font-size:14px}
    .malus-note{background:#e9dcbc;max-width:540px;margin:12px auto;padding:28px 30px;transform:rotate(-1.3deg);
      clip-path:polygon(0 3%,9% 0,24% 2%,40% 0,58% 3%,77% 0,93% 2%,100% 0,98% 34%,100% 66%,98% 100%,79% 97%,61% 100%,42% 97%,22% 100%,6% 97%,0 100%,2% 63%,0 31%)}
    .malus-bill{background:#efe5cc;text-align:center;border:3px double #2a1f14;padding:22px 28px}
    .malus-bill .mh-headline{font-size:46px;line-height:1;text-transform:uppercase;letter-spacing:2px;margin:0 0 6px}
    .malus-bill .mh-rule{border-top:2px solid #2a1f14;margin:8px 18% 14px}
    .malus-bill .mh-body{font-size:18px}
    .malus-bill .mh-signline{border-top:1px solid #2a1f14;width:45%;min-height:1.5em;margin:26px 0 0 auto;padding-top:4px;font-style:italic;text-align:center}
    .malus-ledger{background:#f1e8d2 repeating-linear-gradient(transparent 0 29px,#8fa6bf55 29px 30px);border-left:3px double #a33a2a}
    .malus-ledger .mh-body{font-family:"MalusHandNeat","CaslonAntique",serif;font-size:22px;margin:0 0 6px}
    .mh-ledger-rows{width:100%;border-collapse:collapse;border:none;background:none;font-family:"MalusHandNeat","CaslonAntique",serif;font-size:22px}
    .mh-ledger-rows td{border:none;border-bottom:1px solid #8fa6bf88;padding:2px 6px;background:none}
    .mh-ledger-rows td.mh-sum{text-align:right;white-space:nowrap;border-left:1px solid #a33a2a88;width:22%}
    .malus-page{background:#f4ecd8;font-size:17px;padding:26px 34px;box-shadow:inset 0 0 50px #8a6a3a44}
    .malus-page .mh-body>p:first-child::first-letter{float:left;font-size:3.6em;line-height:.8;padding:5px 7px 0 0;color:#6b1e10}
    .malus-page .mh-pageno{text-align:center;font-size:14px;margin-top:12px;color:#5a4630}
    .mh-signed{text-align:right;margin:10px 0 0;font-style:italic}
    .mh-seal{width:66px;height:66px;border-radius:50%;margin:16px auto 0;display:flex;align-items:center;justify-content:center;
      box-shadow:inset -4px -5px 8px #0007,inset 3px 3px 6px #fff4,1px 2px 4px #0006}
    .mh-seal-red{background:radial-gradient(circle at 35% 35%,#c0392b,#7a1610)}
    .mh-seal-black{background:radial-gradient(circle at 35% 35%,#4a4542,#111)}
    .mh-seal-green{background:radial-gradient(circle at 35% 35%,#4f7a45,#1c3a1a)}
    .mh-seal-broken{position:relative;width:86px;height:74px;margin:16px auto 0}
    .mh-seal-broken .mh-seal{position:absolute;top:2px;left:6px;margin:0;clip-path:polygon(0 0,58% 0,44% 22%,60% 41%,40% 60%,55% 79%,46% 100%,0 100%);transform:rotate(-7deg)}
    .mh-seal-broken .mh-seal + .mh-seal{left:15px;top:5px;clip-path:polygon(58% 0,100% 0,100% 100%,46% 100%,55% 79%,40% 60%,60% 41%,44% 22%);transform:rotate(9deg)}
    .malus-handout img.mh-seal-icon{width:40px;height:40px;border:none;margin:0;opacity:.5;filter:brightness(.2) drop-shadow(1px 1px 0 #fff6)}
    .mdm-paper-hear{display:flex;align-items:center;gap:8px;margin:0}.mdm-paper-hear button{width:auto;padding:0 12px;line-height:24px}
    .mdm-paper-hear-why{font-style:italic;font-size:13px}`;
  document.head.appendChild(css);
  setInterval(tick, 4000);
  tick();
  for (const hook of ["userConnected", "createUser", "updateUser"]) Hooks.on(hook, () => setTimeout(tick, 500));
  Hooks.on("renderJournalEntrySheet", onRender);
  Hooks.on("closeJournalEntrySheet", (app) => { uncovered.delete(app); unfolded.delete(app);
    if (hearing && app?.document?.getFlag?.("world", "handout")?.id === hearing.id) stopHearing(); });   // closing it stops the voice
  pinsInit();
  for (const f of ['24px "MalusHandNeat"', '24px "MalusHandRough"']) document.fonts.load(f).catch(() => {});
  Hooks.on("renderChatMessageHTML", onChat);
  game.socket.on(CHANNEL, async (msg) => {
    if (msg?.papersMove && tableGM()) {           // a player's Show or Give (Build 2, part I)
      const r = await doMove(msg.papersMove).catch((e) => ({ ok: false, text: String(e?.message ?? e) }));
      game.socket.emit(CHANNEL, { papersMoved: { rid: msg.papersMove.rid, to: msg.papersMove.from, ...r } });
    }
    if (msg?.papersMoved?.to === game.user.id) moving.get(msg.papersMoved.rid)?.(msg.papersMoved);
    if (msg?.papersAsk && tableGM()) {            // a pinned paper read, a paper's voice (Build 3)
      const r = await answerTable(msg.papersAsk).catch((e) => ({ ok: false, text: String(e?.message ?? e) }));
      game.socket.emit(CHANNEL, { papersAnswer: { rid: msg.papersAsk.rid, to: msg.papersAsk.from, ...r } });
    }
    if (msg?.papersAnswer?.to === game.user.id) asking.get(msg.papersAnswer.rid)?.(msg.papersAnswer);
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
