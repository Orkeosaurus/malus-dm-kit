// Malus Narrator: player handouts.
// The DM writes handouts\<id>.json in the Malus DM folder; the bridge (panel\bridge.py) serves
// them at /handouts. The active GM's client turns each one into a journal entry in the
// "Handouts" folder that only the named players can see, and pops it open on their screens.
// Players without a Foundry user yet are remembered: the handout is shared and shown to them
// as soon as their user exists (or is given their character) and logs in.
// Session recaps (2026-11-18) are handouts too: "folder" picks the journal folder ("Recaps"),
// "style" the look ("letter" = parchment, "chronicle" = a traveller's chronicle page,
// "broadsheet" = a news-sheet with "masthead" and "headline"), "dateline" the in-world date.
const BRIDGE = "http://127.0.0.1:30777";
const FOLDER = "Handouts";
// who plays which PC comes from Foundry (party.js), never from names in the code
import { setTimeout, setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { resolve as resolveParty } from "./party.js";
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
  return { name, label: r.label, user: r.player, viaGM: r.viaGM };
}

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

async function sync(handouts) {
  const status = {};
  for (const h of handouts) {
    if (h.error) { status[h.id] = `NOT SHARED, the file has a problem: ${h.error}`; continue; }
    const names = [].concat(h.for ?? []).map(String);
    if (!h.title || !names.length || !(h.src || h.text)) {
      status[h.id] = 'NOT SHARED: needs "title", "for" and an "image" or "text".'; continue;
    }
    const all = isAll(names);
    const who = all ? [] : names.map(resolve);
    const ownership = { default: all ? OWN().OBSERVER : OWN().NONE };
    for (const r of who) if (r.user) ownership[r.user.id] = OWN().OBSERVER;

    let entry = game.journal.find((j) => j.getFlag("world", "handout")?.id === h.id);
    const flag = entry?.getFlag("world", "handout") ?? {};
    if (!entry) {
      entry = await JournalEntry.create({ name: h.title, folder: (await handoutFolder(h.folder)).id, ownership,
        pages: pagesFor(h), flags: { world: { handout: { id: h.id, rev: h.rev, shownTo: [] } } } });
    } else if (flag.rev !== h.rev) {   // the DM changed the handout: rebuild it and show it again
      await entry.deleteEmbeddedDocuments("JournalEntryPage", entry.pages.map((p) => p.id));
      await entry.update({ name: h.title, folder: (await handoutFolder(h.folder)).id, ownership: withDrops(entry, ownership),
        "flags.world.handout": { id: h.id, rev: h.rev, shownTo: [] } });
      await entry.createEmbeddedDocuments("JournalEntryPage", pagesFor(h));
    } else if (!foundry.utils.objectsEqual(effective(entry.ownership), effective(ownership))) {
      await entry.update({ ownership: withDrops(entry, ownership) });   // a player's user appeared or changed character
    }

    // show it to recipients who are logged in and haven't had it shown yet
    const shownTo = new Set(entry.getFlag("world", "handout")?.shownTo ?? []);
    const wantShow = h.show !== false;
    const online = all ? game.users.filter((u) => u.active && !u.isGM) : who.filter((r) => r.user?.active).map((r) => r.user);
    const toShow = wantShow ? online.filter((u) => !shownTo.has(u.id)) : [];
    if (toShow.length) {
      game.socket.emit("showEntry", entry.uuid, { force: false, users: toShow.map((u) => u.id) }, () => {});
      toShow.forEach((u) => shownTo.add(u.id));
    }
    // a PC played from the GM window: its handouts pop up on the GM screen
    const gmKey = `gm:${game.user.id}`;
    if (wantShow && (all || who.some((r) => r.viaGM)) && !shownTo.has(gmKey)) {
      entry.sheet.render(true);
      shownTo.add(gmKey);
    }
    if (shownTo.size !== (entry.getFlag("world", "handout")?.shownTo ?? []).length)
      await entry.setFlag("world", "handout", { ...entry.getFlag("world", "handout"), shownTo: [...shownTo] });

    // a line for handouts\status.md, so the DM knows where it got to
    const shownNames = [...shownTo].map((id) => id.startsWith("gm:") ? "the GM screen" : game.users.get(id)?.name).filter(Boolean);
    const parts = [`journal "${entry.name}"`];
    if (all) parts.push("shared with everyone");
    else {
      const ok = who.filter((r) => r.user || r.viaGM).map((r) => r.user ? `${r.label} as user ${r.user.name}` : `${r.label} on the GM login`);
      const waiting = who.filter((r) => !r.user && !r.viaGM).map((r) => r.label);
      if (ok.length) parts.push(`shared with ${ok.join(", ")}`);
      if (waiting.length) parts.push(`waiting for a Foundry user for ${waiting.join(", ")} (shared and shown automatically once they have one)`);
    }
    parts.push(!wantShow ? "not popped up (show is false)" : shownNames.length ? `shown to ${shownNames.join(", ")}` : "not shown yet (nobody it's for is logged in)");
    status[h.id] = parts.join("; ") + ".";
  }
  fetch(BRIDGE + "/handout-status", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }) }).catch(() => {});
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
    .malus-people img.mh-portrait{float:right;max-width:140px;max-height:180px;margin:0 0 8px 12px;border:1px solid #7a6440}`;
  document.head.appendChild(css);
  setInterval(tick, 4000);
  tick();
  for (const hook of ["userConnected", "createUser", "updateUser"]) Hooks.on(hook, () => setTimeout(tick, 500));
  console.log("Malus DM | handouts ready");
}
