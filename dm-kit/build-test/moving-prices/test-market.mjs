// Prices that move (issue #215 Build 1, brief project-files/briefs/moving-prices.md, "PC, sandbox, checks"): the real test in
// Foundry. Run from the clone's top folder with no player in the game and nobody logged in but the hidden Claude login (Foundry
// open at its login page), after the push is in, deployed, and the bridge restarted (resume-rule/restart-bridge.mjs: a new Do
// line and a new look-up), the places' and the fights' sounds switched off first:
//   node dm-kit/build-test/moving-prices/test-market.mjs            every step, after a backup of the world
//   node dm-kit/build-test/moving-prices/test-market.mjs --quick    the same without the two real DM turns (step 7)
//   node dm-kit/build-test/moving-prices/test-market.mjs --keep     the sandbox left as the test left it
// Needs: the Malus world and the test sandbox, the DM bridge, the travel maps, and a sandbox copy whose player logs in without a
// password from a headless Edge (../player-window.mjs). In the sandbox only; its clock moves about three weeks and its reset
// puts all of it back. Two DM turns (step 7; four when the DM asks back), no other.
//   1. the food list's names are the compendia's own
//   2. an Event of 50 marks the town; rations at double, the reason on the player's card, Pay takes it
//   3. an inn's bill: the room as it was, the meals double; `over`: rations at the list price again
//   4. a fair of two days: a sword at double; two days on by `pass`, not
//   5. 60 miles on foot to a town for three: one toll card with its parts
//   6. Altdorf: a failed roll tried again at double, which the offer carries
//   7. a real DM turn each, the DM passing the week itself: a PC who paid a week's inn is asked for nothing more; one who
//      paid for nothing is asked for the whole, on one card
//   8. the campaign's own prices, bills and purses are untouched
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed. The pictures it takes are named in the output: look at them.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, campaign, install, player } from "../fight-engine/fight-lib.mjs";
import { playerWindow } from "../player-window.mjs";
import { cdp } from "../effects/fx-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), KIT = path.join(HERE, "..", "..");
const MODULE = path.join(KIT, "voice", "foundry-module", "malus-narrator");
const E = await import(pathToFileURL(path.join(MODULE, "shop-engine.js")).href);
const MARKET = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODULE, "market.js"), "utf8"))[1];
const DATA = JSON.parse(fs.readFileSync(path.join(KIT, "foundry", "market.json"), "utf8"));
const BRIDGE = "http://127.0.0.1:30777", MODE = "tutorial", TOWN = "Weissbruck";
const RATIONS = "Rations, 1 day", ROOM = "Room, private/night";
const KEEP = process.argv.includes("--keep"), QUICK = process.argv.includes("--quick");
const J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
const coin = E.coinText;

async function post(p, body) {
  const r = await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
async function waitFor(fn, ms = 20000, step = 500) {
  let v;
  for (const end = Date.now() + ms; Date.now() < end; await sleep(step)) { try { if ((v = await fn())) return v; } catch {} }
  return v;
}
const helper = (args) => inPage(async (a) => String(await game.macros.getName("DM Helper").execute({ args: a })), { ...args, space: "sandbox" });
const shop = (o) => helper({ action: "shop", ...o }), pass = (o) => helper({ action: "pass", rest: "rough", ...o });
const line = async (l) => String((await post("/do", { mode: MODE, lines: [l] }))?.results?.[0]?.result);
const market = (o) => line(`> Do: DM Helper market ${J(o)}`);
const place = (at) => inPage((at) => MalusTravel.set("sandbox", { who: "party", at, why: "the moving prices test" }), at);
const store = (name = "DM Helper (Sandbox)") => inPage((n) => { const j = game.journal.getName(n); return { market: j?.getFlag("world", "malusMarket") ?? null, shop: j?.getFlag("world", "malusShop") ?? null }; }, name);
const listed = (name) => inPage(async (n) => (await MalusShop.lookUp(n)).map((h) => h.bp)[0] ?? null, name);
const purse = (id) => inPage((id) => MalusShop.purse(game.actors.get(id)), id);

const { prevScene } = await ready();
const builds = () => ev("({ market: globalThis.MalusMarket?.BUILD ?? null, shop: globalThis.MalusShop?.BUILD ?? null })");
const right = (b) => b.market === MARKET && b.shop === E.BUILD;
if (!right(await builds())) {
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  await inPage(install);                                   // the reload took fight-lib's helpers with it
}
check(right(await builds()), `0. this login runs ${MARKET} and ${E.BUILD}`, await builds());
const tableHere = await inPage(async () => (await import("/modules/malus-narrator/table.js")).tableGM());
check(tableHere, "0. the hidden login is the table (nobody is logged in as Gamemaster)", await ev("game.users.filter((u) => u.active).map((u) => u.name)"));
if (!tableHere || !right(await builds())) finish();

const backup = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
info(`the world is backed up first: ${J(backup).slice(0, 200)}`);
const before = await campaign(), ownBefore = await store("DM Helper");
const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const A = setup.pc, AN = String(A.name).split(" ")[0];
// a sandbox reset leaves what an earlier test left owed; on this copy it would stop a `pass` or reach the DM turns
const stale = await inPage(async (id) => (await MalusTests.dropOwed({ actor: game.actors.get(id) })).map((e) => `${e.asker ?? "?"} ${e.test ?? ""}`), A.id);
if (stale.length) info(`tests an earlier run left owed on ${A.name}, dropped: ${stale.join("; ")}`);
const P = playerWindow({ port: 9383, ready: "!!globalThis.MalusShop && !!globalThis.MalusMarket" });

// the newest card of ours in the player's window this test has not seen yet: what it says, drawn
const seen = new Set();
async function card(kind) {
  const c = await waitFor(() => P.run(({ kind, seen }) => {
    const m = [...game.messages.contents].reverse().find((x) => !seen.includes(x.id) && (kind === "offer" ? x.flags?.world?.malusOfferCard : x.type === "pay"));
    const el = m && document.querySelector(`[data-message-id="${m.id}"]`);
    return el ? { id: m.id, flavor: String(m.flavor ?? ""), text: el.textContent.replace(/\s+/g, " ").trim(), price: m.system?.itemData?.system?.price ?? null } : null;
  }, { kind, seen: [...seen] }), 20000);
  if (c) seen.add(c.id);
  return c;
}
const pressPay = (id) => P.run((id) => {
  const el = document.querySelector(`[data-message-id="${id}"]`);
  const b = [...(el?.querySelectorAll("button, a[data-action], [data-action]") ?? [])].find((x) => /pay/i.test(`${x.dataset?.action ?? ""} ${x.textContent}`) && !/haggle|avail/i.test(`${x.dataset?.action ?? ""} ${x.textContent}`));
  if (!b) return "no Pay button";
  b.click(); return "pressed";
}, id);
// Pay on a card, and what left the purse
async function pays(c, want, what) {
  const had = await purse(A.id), did = c ? await pressPay(c.id) : "no card";
  const now = await waitFor(async () => { const n = await purse(A.id); return n !== had ? n : null; }) ?? await purse(A.id);
  check(had - now === want, `${what}: Pay takes ${coin(want)}`, { did, had, now });
  await sleep(1500);                                       // the table's window marks it paid
}
async function picture(what) {
  try {
    const got = await cdp(P.page(), "Page.captureScreenshot", { format: "png" }), file = path.join(os.tmpdir(), `malus-market-${what}.png`);
    fs.writeFileSync(file, Buffer.from(got.data, "base64"));
    info(`a picture to look at: ${file}`);
  } catch (e) { info(`no picture of ${what} (${e.message})`); }
}
const offer = (item, more = {}) => shop({ op: "offer", to: A.name, items: [{ item }], ...more });
const askedFor = (c) => (c?.price ? Number(c.price.gc ?? 0) * 240 + Number(c.price.ss ?? 0) * 12 + Number(c.price.bp ?? 0) : null);

try {
  // ---------- 1. the names ----------
  const all = await inPage(async () => (await MalusShop.itemIndex()).map((i) => ({ name: i.name, from: i.from, bp: i.bp })));
  const fold = (s) => s.toLowerCase().replace(/[’`]/g, "'"), have = new Set(all.map((i) => fold(i.name)));
  const gone = [...DATA.food, ...DATA.rooms, ...DATA.stables].filter((n) => !have.has(fold(n)));
  check(!gone.length, "1. every name on the food, room and stable lists is an item of an owned book", gone);
  const onList = new Set([...DATA.food, ...DATA.rooms, ...DATA.stables].map(fold));
  info(`1. food and drink by their words, not on the list: ${[...new Set(all.filter((i) => /\b(ale|beer|wine|spirits?|brandy|rations?|food|meal|bread|cheese|water|biscuit|tack|grog|rum|room|stabl)/i.test(i.name) && !onList.has(fold(i.name))).map((i) => `${i.name} (${i.from}, ${coin(i.bp)})`))].join("; ") || "none"}`);
  const R = await listed(RATIONS), ROOMS = await listed(ROOM);

  info(`${await place(TOWN)}`);
  info(`coin to shop with: ${await line(`> Do: coin ${A.name}, +20gc, the PC step`)}`);
  await P.open(A.player);

  // ---------- 2. a failed harvest ----------
  const fifty = await helper({ action: "downtime", op: "event", roll: 50 });
  check(fifty.includes(`Prices in ${TOWN} and 20 miles around it: food`) && /double, until the next adventure ends/.test(fifty), "2. an Event of 50 marks the town the party is in", fifty);
  info(`2. the table's own words for 50: ${fifty.split("\n")[0].slice(0, 200)}`);
  check(!/Prices in/.test(await helper({ action: "downtime", op: "event", roll: 48 })), "2. and a 48 marks nothing");
  const o2 = await offer(RATIONS), c2 = await card("offer");
  check(o2.includes(`${RATIONS} for ${coin(R * 2)} (listed ${coin(R)}: the harvest failed here)`), `2. rations at ${coin(R * 2)}, listed ${coin(R)}`, o2);
  check(!!c2 && c2.flavor.includes("the harvest failed here") && c2.text.includes("the harvest failed here") && askedFor(c2) === R * 2, "2. the player's card says why, at that price", c2);
  await picture("rations");
  await pays(c2, R * 2, "2. rations");

  // ---------- 3. the inn, and over ----------
  const o3 = await shop({ op: "bill", to: A.name, inn: { room: "private", nights: 1, meals: 2 } }), c3 = await card("pay");
  check(o3.startsWith(`Pay card for ${coin(ROOMS + 48)} `) && o3.includes(`1 night in a private room ${coin(ROOMS)};`) && o3.includes("2 meals 4/-, listed 2/-"), "3. the inn's bill: the room as it was, two meals at double", o3);
  check(!!c3 && c3.text.includes("Food and drink are dear: the harvest failed here"), "3. and the card says why", c3);
  await picture("inn");
  await pays(c3, ROOMS + 48, "3. the inn");
  const over = await market({ op: "over" });
  check(/^ok: Food is at its listed price again in /.test(over), "3. the DM's line: the adventure is over", over);
  const o3b = await offer(RATIONS), c3b = await card("offer");
  check(o3b.includes(`${RATIONS} for ${coin(R)}.`) && askedFor(c3b) === R && !/price is up/.test(c3b.flavor), "3. rations at the list price again", [o3b, c3b]);

  // ---------- 4. a fair ----------
  const S = await listed("Sword"), sword = S ? "Sword" : "Hand Weapon", sbp = S ?? await listed(sword);
  const fair = await market({ op: "mark", kind: "fair", days: 2 });
  check(/^ok: Prices in .* everything the shops sell, double, until /.test(fair), "4. the DM's line: a fair for two days", fair);
  const o4 = await offer(sword), c4 = await card("offer");
  check(askedFor(c4) === sbp * 2 && /the fair is on/.test(c4?.flavor ?? ""), `4. a ${sword} at double`, [o4, c4]);
  const on = await pass({ days: 2 });
  check(/Prices: the fair in .* ended on /.test(on), "4. two days on, `pass` says the fair is over", on);
  const o4b = await offer(sword), c4b = await card("offer");
  check(askedFor(c4b) === sbp, `4. and the ${sword} is at its list price`, [o4b, c4b]);

  // ---------- 5. tolls ----------
  const o5 = await shop({ op: "bill", to: A.name, tolls: { miles: 60, people: 3, towns: 1 } }), c5 = await card("pay");
  check(/^Pay card for 3\/- \("tolls for 3 people"\)/.test(o5), "5. 60 miles on foot to a town for three: 3/-", o5);
  check(!!c5 && c5.text.includes("2 gates on 60 miles of road, 6 legs at 2d: 2/-") && c5.text.includes("the town's gate, 6 legs at 2d: 1/-"), "5. one card, with its parts", c5);
  await picture("tolls");
  await pays(c5, 36, "5. the tolls");

  // ---------- 6. Altdorf ----------
  await place("Altdorf");
  const rare = await inPage(async () => (await MalusShop.itemIndex()).find((i) => i.rarity === "rare" && /core/i.test(i.from) && i.bp > 0 && i.qty === 1)?.name);
  const force = (...d) => inPage((d) => { MalusShop.S.forced = d; return true; }, d);
  await force(99);
  const s6 = await shop({ op: "stock", item: rare, size: "city" });
  check(/rolled 99\. Not in stock\. They may try again tomorrow \(Altdorf's own rule/.test(s6), `6. ${rare} not in stock in Altdorf: tomorrow, not next week`, s6);
  await force(1);
  const d6 = await shop({ op: "stock", item: rare, size: "city", double: true });
  check(/rolled 1\. In stock.*At double the price/.test(d6), "6. tried again the same day at double", d6);
  await force();
  const o6 = await offer(rare), c6 = await card("offer"), rbp = await listed(rare);
  check(askedFor(c6) === rbp * 2 && /hard to find, so double/.test(c6?.flavor ?? ""), "6. and the offer carries it", [o6, c6]);
  await place(TOWN);

  // ---------- 7. the cost of living, by the DM ----------
  if (QUICK) info("7. the two DM turns left out (--quick)");
  else {
    // the DM moves the week itself, as it does at the table: `pass` answers with the `Keep:` line and brings guide/records/time.md
    const T = player(setup, MODE), bills = async () => ((await store()).shop?.bills ?? []).filter((b) => b.actor === A.id);
    const counted = async () => (await store()).shop?.keeps?.find((k) => k.id === A.id)?.day ?? null, now = () => inPage(() => game.time.worldTime);
    const status = await inPage((id) => { const s = game.actors.get(id).system.details.status; return { tier: { b: "Brass", s: "Silver", g: "Gold" }[s.tier], standing: Number(s.standing) }; }, A.id);
    const whole = E.keepOf({ status, days: 7, today: 7 }).need;
    info(`7. ${AN}'s Status: ${J(status)}; a week's keep ${coin(whole)}`);
    await inPage(async (id) => { await window.__ft.hub()?.tokens.get(id)?.delete(); return true; }, setup.foe.token);   // no Bandit beside a PC who spends a quiet week
    await shop({ op: "bill", to: A.name, keep: 1 });       // the days of the steps above are worked out: the week starts today
    await card("pay");
    // one week told to the DM: it moves the clock and works the keep out, asked once more when it only asked back
    async function week(words) {
      const day = await counted(), at = await now(), had = (await bills()).length, said = [];
      let done = null;
      for (const t of [words, "Nothing else: no light burning, nobody to see. Let the whole week go by, please."]) {
        const r = await T.nextReply(await T.say(t));
        said.push(r?.text ?? "(no reply)");
        if ((done = await waitFor(async () => (await counted()) > day, 45000, 1500))) break;
        if (await now() - at >= 6 * 86400) break;          // the clock has moved: saying it again would pass a second week
      }
      await sleep(3000);
      return { day, counted: await counted(), moved: Math.round((await now() - at) / 864) / 100, asked: (await bills()).slice(had), text: said.join("\n---\n") };
    }
    await shop({ op: "bill", to: A.name, inn: { room: "private", nights: 7, meals: "2 a day" } });
    await pays(await card("pay"), ROOMS * 7 + 14 * 12, "7. a week at the inn");
    const one = await week(`I spend a quiet week at the inn here in ${TOWN}, in the private room and with the meals I have just paid for. Nothing else. Let the seven days go by.`);
    info(`7. the DM, the week paid (${one.moved} days by the clock): ${one.text}`);
    check(one.counted === one.day + 7, "7. the DM lets a week go by, and the week's keep is counted", one);
    check(!one.asked.length, "7. a PC who paid a week's inn gets no card for more", one.asked);
    const two = await week(`I stay another quiet week in ${TOWN}. I have paid for no room and no meals this time. Nothing else. Let the next seven days go by.`);
    info(`7. the DM, nothing paid (${two.moved} days by the clock): ${two.text}`);
    check(two.asked.length === 1 && two.asked[0].bp === whole, `7. one who paid for nothing is asked for the whole, ${coin(whole)}, by one card`, two);
    check(!/^\s*>\s*Do:\s*coin/im.test(two.text), "7. and the DM takes no coin itself", two.text);
    const c7 = await card("pay");
    check(/For: 7 days' keep in town/.test(c7?.text ?? ""), "7. the player's card says what it is for", c7);
    await P.run((id) => { document.querySelector(`[data-message-id="${id}"]`)?.scrollIntoView({ block: "center" }); return true; }, c7?.id ?? "");
    await sleep(800);
    await picture("keep");
  }

  // ---------- 8. the campaign's ----------
  check(J(await store("DM Helper")) === J(ownBefore), "8. the campaign's own prices, offers and bills are untouched");
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e));
} finally {
  await P.close();
  await inPage(() => { if (globalThis.MalusShop?.S) MalusShop.S.forced = []; return true; });
  await backToStart(prevScene, { keep: KEEP });
  if (!KEEP) { const s = await store(); check(!s.market?.marks?.length && !s.shop?.keeps?.length, "the sandbox's reset cleared its prices", s); }
  check(J(await campaign()) === J(before), "the campaign's characters are untouched");
}
finish();
