// Token stacking (#106): a read of how Foundry keeps a token's draw order (`sort`), for the PC step. The first two
// runs of test-stacking.mjs showed sorts 0..8 on nine tokens, never the values stack.js writes. It works on the test
// scene "zz Stacking test" only, changes two test NPCs' `sort` and moves one a square and back, and prints what
// Foundry made of it. Run: node dm-kit/build-test/token-stacking/probe-sort.mjs
import { info, finish, inPage } from "../fight-engine/fight-lib.mjs";

const out = await inPage(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const s = game.scenes.find((x) => x.getFlag("world", "stackingTest") && !x.getFlag("world", "buildBin"));
  if (!s) return { error: "no test scene" };
  const all = () => Object.fromEntries(s.tokens.map((t) => [t.name, { sort: t.sort, src: t._source.sort, z: t.object?.zIndex ?? null, mesh: t.object?.mesh?.sort ?? null, elev: t.elevation }]));
  const f = s.tokens.contents[0].schema.fields.sort, r = { steps: [] };
  r.field = { type: f?.constructor?.name, min: f?.min ?? null, max: f?.max ?? null, integer: f?.integer ?? null, initial: typeof f?.initial === "function" ? "fn" : f?.initial ?? null };
  r.modules = game.modules.filter((m) => m.active).map((m) => m.id).filter((id) => /sort|z-?index|token|elevat|level|wall|height/i.test(id));
  const step = async (what, fn) => { let err = null; try { await fn(); } catch (e) { err = String(e?.message ?? e); } await sleep(1500); r.steps.push({ what, err, sorts: all() }); };
  const A = s.tokens.find((t) => t.name === "zz Stack A"), C = s.tokens.find((t) => t.name === "zz Stack C");
  const seen = [];
  const h1 = Hooks.on("preUpdateToken", (td, ch, o) => { if ("sort" in ch) seen.push({ pre: td.name, sort: ch.sort, opts: Object.keys(o ?? {}) }); });
  const h2 = Hooks.on("updateToken", (td, ch, o, uid) => { if ("sort" in ch) seen.push({ upd: td.name, sort: ch.sort, by: game.users.get(uid)?.name }); });
  await step("as found", async () => {});
  await step("zz Stack A sort 100 (plain update)", () => A.update({ sort: 100 }));
  await step("zz Stack C sort -20 (plain update)", () => C.update({ sort: -20 }));
  await step("both in one updateEmbeddedDocuments with malusStack", () => s.updateEmbeddedDocuments("Token", [{ _id: A.id, sort: 100 }, { _id: C.id, sort: -20 }], { malusStack: true, animate: false }));
  const x0 = C.x;
  await step("zz Stack C moved one square east (malusStack)", () => C.update({ x: x0 + s.grid.size }, { malusStack: true, animate: false }));
  await step("zz Stack C moved back (plain move())", () => C.move({ x: x0, y: C.y }));
  await step("MalusStack.sortScene on the whole scene, from this window", () => globalThis.MalusStack.sortScene(s));
  Hooks.off("preUpdateToken", h1); Hooks.off("updateToken", h2);
  r.seen = seen;
  r.tokenLayerSort = String(canvas.tokens?.constructor?.name) + " sortableChildren " + (canvas.tokens?.objects?.sortableChildren ?? null);
  r.placeableSort = (() => { try { const src = String(CONFIG.Token.objectClass.prototype._refreshState ?? ""); const m = src.match(/[^\n]*zIndex[^\n]*/g); return m ? m.slice(0, 4) : null; } catch { return null; } })();
  r.docHooks = ["_preUpdate", "_onUpdate", "_preUpdateOperation"].map((k) => { try { const src = String(CONFIG.Token.documentClass.prototype[k] ?? CONFIG.Token.documentClass[k] ?? ""); const m = src.match(/[^\n]*\bsort\b[^\n]*/g); return { k, lines: m ? m.slice(0, 6) : null }; } catch { return { k }; } });
  return r;
}, null, 120000);
info(`field: ${JSON.stringify(out.field)}; modules: ${JSON.stringify(out.modules)}`);
for (const st of out.steps ?? []) info(`${st.what}${st.err ? ` (ERROR ${st.err})` : ""}: ${JSON.stringify(st.sorts)}`);
info(`sort changes seen: ${JSON.stringify(out.seen)}`);
info(`layer: ${out.tokenLayerSort}; zIndex lines: ${JSON.stringify(out.placeableSort)}; document: ${JSON.stringify(out.docHooks)}`);
if (out.error) info(`ERROR ${out.error}`);
finish();
