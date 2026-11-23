// Lights that burn down (issue #51, 2026-11-23): the brief's PC step check 1, a search of the Foundry-only modules.
// Brief: project-files/briefs/lights-burn.md ("How to check it worked", "In the PC step", 1).
//
//   node dm-kit/build-test/lights/search-books.mjs
//
// The 4e Core gives a lantern's oil (Core p. 309) and the Light spell's minutes (p. 241), but no time for a candle
// and no torch at all; the build uses the 2e Core's numbers as table rules. The full text of the modules that live
// only in Foundry (Enemy in Shadows, Winds of Magic, the Dwarf bundle, Tribes and Tribulations, Sea of Claws, the
// Imperial Zoo, Up in Arms, Middenheim) was never searched in the cloud. This reads every wfrp4e-* journal and item
// pack through the hidden Claude login and prints:
//   - every item that is a light or its fuel (a "Torch" item above all), with its pack, price and description
//   - every journal page passage that gives a light a burn time or a reach ("a torch burns for an hour")
// A book number found here replaces a table rule (decisions 1 and 2): report it to the cloud thread, which changes
// lights-engine.js, the guide and the brief, and tells Dustin. Reads only; changes nothing in the world.
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333). Self-contained.

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000";

async function findGamePage() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return null; }
  return pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`)) ?? null;
}
function cdp(page, method, params, timeoutMs = 600000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== 1) return;
      clearTimeout(t); ws.close();
      if (m.result?.exceptionDetails) reject(new Error(m.result.exceptionDetails.exception?.description ?? "page error"));
      else resolve(m.result);
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}
const evaluate = async (page, expression) => (await cdp(page, "Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;

// ---------- in the page ----------
async function search() {
  const strip = (h) => String(h ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const LIGHT = /\b(torch(?:es)?|candles?|lanterns?|lamp ?oil|davrich|tallow|rushlight|brazier)\b/i;
  const TIME = /\b(\d+|one|two|three|four|five|six|eight|ten|twelve|half an?)\s*(?:\+\s*)?(minutes?|hours?|rounds?|turns?)\b|\bburns?\b|\blasts?\b|\bgutter|\bsputter|\bfuel\b/i;
  const REACH = /\b(\d+)\s*(yards?|yds?)\b/i;
  const ITEM = /^(?:tallow |wax |beeswax )?candles?\b|^torch(?:es)?\b|\blanterns?\b|^lamp ?oil\b|^davrich\b|^rushlight|^oil\b.*\blamp\b|\blamp\b/i;
  const out = { packs: [], items: [], passages: [], torchItem: [] };
  for (const pack of game.packs) {
    const pkg = pack.metadata.packageName ?? pack.metadata.package ?? "";
    if (!/^wfrp4e/.test(pkg)) continue;
    const type = pack.documentName;
    if (type !== "Item" && type !== "JournalEntry") continue;
    out.packs.push(`${pack.collection} (${type})`);
    if (type === "Item") {
      const idx = await pack.getIndex({ fields: ["type", "system.price", "system.encumbrance"] });
      for (const e of idx) {
        if (!ITEM.test(e.name)) continue;
        const doc = await pack.getDocument(e._id);
        const desc = strip(doc?.system?.description?.value).slice(0, 400);
        const p = doc?.system?.price ?? {};
        const row = { pack: pack.collection, name: e.name, type: e.type, price: `${p.gc ?? 0} GC ${p.ss ?? 0}/${p.bp ?? 0}`, desc };
        out.items.push(row);
        if (/^torch/i.test(e.name)) out.torchItem.push(row);
      }
      continue;
    }
    const docs = await pack.getDocuments();
    for (const j of docs) {
      for (const pg of j.pages ?? []) {
        const text = strip(pg.text?.content);
        if (!text || !LIGHT.test(text)) continue;
        const re = new RegExp(LIGHT.source, "gi");
        let m;
        while ((m = re.exec(text))) {
          const at = m.index, win = text.slice(Math.max(0, at - 220), at + 260);
          if (TIME.test(win) || REACH.test(win)) out.passages.push({ pack: pack.collection, journal: j.name, page: pg.name, word: m[0], text: win });
          re.lastIndex = at + 200;                       // one passage per 200 characters
        }
      }
    }
  }
  return out;
}

const page = await findGamePage();
if (!page) { console.log("FAIL  the hidden Claude login is not in the world (Edge on port 9333)"); process.exit(1); }
const r = await evaluate(page, `(${search.toString()})()`);
if (!r) { console.log("FAIL  the search gave nothing back"); process.exit(1); }
console.log(`INFO  packs searched (${r.packs.length}): ${r.packs.join(", ")}`);
console.log(`\n${r.torchItem.length ? "FOUND" : "NONE "}  a "Torch" item: ${r.torchItem.length ? r.torchItem.map((x) => `${x.name} in ${x.pack} (${x.price}): ${x.desc}`).join(" | ") : "no item named Torch in any wfrp4e pack"}`);
console.log(`\nINFO  light items (${r.items.length}):`);
for (const x of r.items) console.log(`  - ${x.name} [${x.type}] in ${x.pack}, ${x.price}: ${x.desc}`);
console.log(`\nINFO  passages that give a light a time or a reach (${r.passages.length}); read each, a book number replaces a table rule:`);
const seen = new Set();
for (const p of r.passages) {
  const k = `${p.pack}|${p.journal}|${p.page}|${p.text.slice(100, 200)}`;
  if (seen.has(k)) continue;
  seen.add(k);
  console.log(`  - ${p.pack} > ${p.journal} > ${p.page} [${p.word}]: ...${p.text}...`);
}
console.log("\nDONE  report every FOUND line and every passage with a burn time to the cloud thread (lights-engine.js SOURCES).");
