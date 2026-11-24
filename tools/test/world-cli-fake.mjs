// A fake World CLI daemon with a small in-memory world, for tools/test/world-change.test.mjs.
// It answers the commands the runner sends the way World CLI 1.4.0 shapes them (document under a
// type-named key, lists with total and hasMore, dryRun previews with id null), and keeps a log of
// every call. Only what the runner uses; the real check is the PC step's trial.
import { idKeys } from "../world-cli/rules.mjs";

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const PLURAL = { actor: "actors", item: "items", journal: "journals", scene: "scenes", table: "tables", playlist: "playlists", cards: "cards", folder: "folders" };
const EMBED = { scene: ["token", "wall", "light", "sound", "note", "drawing", "tile", "region", "level"], actor: ["item", "effect"], journal: ["page"], table: ["result"], playlist: ["sound"] };

function merge(target, patch) {
  for (const [k, v] of Object.entries(patch)) {
    if (k.startsWith("-=")) { delete target[k.slice(2)]; continue; }
    if (k.startsWith("==")) { target[k.slice(2)] = clone(v); continue; }
    if (v && typeof v === "object" && !Array.isArray(v)) { target[k] = target[k] && typeof target[k] === "object" ? target[k] : {}; merge(target[k], v); }
    else target[k] = clone(v);
  }
  return target;
}

export function fakeWorld(registry, seed = {}) {
  let n = 0;
  const id = () => `id${String(++n).padStart(14, "0")}`;
  const db = { actor: [], item: [], journal: [], scene: [], table: [], playlist: [], cards: [], folder: [] };
  const users = seed.users ?? [
    { id: "uGM", name: "Gamemaster", isGM: true, character: null },
    { id: "uClaude", name: "Claude", isGM: true, character: null },
    { id: "uSable", name: "Sable", isGM: false, character: null },
  ];
  const settings = { "malus-narrator.gmPlays": seed.gmPlays ?? "" };
  const add = (fam, doc) => {
    const d = { id: doc.id ?? id(), folder: null, flags: {}, ownership: { default: 0 }, ...clone(doc) };
    d._id = d.id;
    for (const k of EMBED[fam] ?? []) d[`_${k}`] = (d[`_${k}`] ?? []).map((x) => ({ id: x.id ?? id(), flags: {}, ...x }));
    db[fam].push(d);
    return d;
  };
  for (const [fam, docs] of Object.entries(seed.docs ?? {})) for (const d of docs) add(fam, d);

  const w = {
    db, users, settings, calls: [], writes: [], info: {
      world: { id: "malus", title: "Malus" }, user: { id: "uClaude", name: "Claude", isGM: true },
      module: { id: "fvtt-world-cli", version: "1.4.0" }, foundry: { version: "14.370", generation: 14 }, system: { id: "wfrp4e", version: "10.1.2" },
    },
    policy: seed.policy ?? { approve: [], deny: [] },
    fail: seed.fail ?? {},        // { "<command>": { code, message } } or (params) => error|null
    add,
    find: (fam, docId) => db[fam].find((d) => d.id === docId),
    byName: (fam, name) => db[fam].filter((d) => d.name === name),
  };

  const view = (fam, d) => {
    const out = {};
    for (const [k, v] of Object.entries(d)) if (!k.startsWith("_") || k === "_id") out[k] = clone(v);
    if (fam === "actor") { out.items = clone(d._item); out.effects = clone(d._effect); }
    if (fam === "journal") out.pages = clone(d._page);
    return out;
  };
  const summary = (fam, d) => ({ id: d.id, _id: d.id, name: d.name, type: d.type ?? null, folder: d.folder ?? null, ...(fam === "folder" ? { type: d.type } : {}) });
  const ok = (result) => ({ ok: true, result });
  const bad = (code, message, details) => ({ ok: false, error: { code, message, ...(details ? { details } : {}) } });

  w.send = async (command, params = {}) => {
    w.calls.push({ command, params: clone(params) });
    const f = typeof w.fail === "function" ? w.fail(command, params) : w.fail[command];
    if (f) return bad(f.code ?? "INTERNAL_ERROR", f.message ?? "fake failure", f.details);
    if (!registry[command]) return bad("UNKNOWN_COMMAND", command);
    const dry = params.dryRun === true;
    if (registry[command].mutation && !dry) w.writes.push({ command, params: clone(params) });
    const parts = command.split(".");
    const verb = parts.pop();
    const fam = parts.join(".");
    const keys = idKeys(registry, command).filter((k) => k !== "entryId");   // an import's entryId is a pack entry, not a world document
    if (command === "system.info") return ok(clone(w.info));
    if (command === "system.ping") return ok({ pong: true });
    if (command === "policy.snapshot") return ok(clone(w.policy));
    if (command === "user.list") return ok({ users: clone(users), total: users.length, hasMore: false });
    if (command === "setting.get") {
      const k = `${params.namespace}.${params.key}`;
      if (!(k in settings)) return bad("SETTING_NOT_FOUND", k);
      return ok({ setting: { id: k, value: settings[k] } });
    }
    if (command === "world.references") return ok({ references: [], total: 0, hasMore: false });
    const packs = seed.packs ?? [];                          // [{ id, label, type, packageName, entries: [{ _id, name, type }] }]
    if (command === "compendium.list") return ok({ packs: packs.map(({ entries, ...p }) => clone(p)), total: packs.length, hasMore: false });
    if (command === "compendium.index") {
      const p = packs.find((x) => x.id === params.pack);
      if (!p) return bad("PACK_NOT_FOUND", `pack ${params.pack} not found`);
      const e = p.entries.filter((x) => !params.name || (params.exact ? x.name === params.name : x.name.toLowerCase().includes(params.name.toLowerCase())));
      const withType = (params.fields ?? []).includes("type");
      return ok({ pack: p.id, entries: e.map((x) => ({ id: x._id, _id: x._id, name: x.name, ...(withType ? { type: x.type } : {}) })), total: e.length, hasMore: false });
    }

    if (db[fam]) {                                           // a whole document
      if (verb === "list") {
        let rows = db[fam];
        if (params.type) rows = rows.filter((d) => d.type === params.type);
        if (params.name) rows = rows.filter((d) => String(d.name).toLowerCase().includes(params.name.toLowerCase()));
        return ok({ [PLURAL[fam]]: rows.map((d) => summary(fam, d)), total: rows.length, hasMore: false });
      }
      if (verb === "get-many") {
        const docs = params.ids.map((i) => w.find(fam, i));
        if (docs.some((d) => !d)) return bad("NOT_FOUND", "get-many");
        return ok({ [PLURAL[fam]]: docs.map((d) => view(fam, d)) });
      }
      const target = keys[0] ? w.find(fam, params[keys[0]]) : null;
      if (keys[0] && !target) return bad(`${fam.toUpperCase()}_NOT_FOUND`, `${fam} ${params[keys[0]]} not found`);
      if (verb === "get") return ok({ [fam]: view(fam, target) });
      if (verb === "create" || verb === "import-from-compendium") {
        let data = params.data;
        if (verb === "import-from-compendium") {                  // the pack entry (its items come with it), then the patch
          const e = packs.find((x) => x.id === params.pack)?.entries.find((x) => x._id === params.entryId);
          if (!e) return bad("ENTRY_NOT_FOUND", `entry ${params.entryId} not found in ${params.pack}`);
          data = { name: e.name, type: e.type, ...clone(params.patch ?? {}), folder: params.folder ?? params.patch?.folder ?? null };
        }
        if (dry) return ok({ dryRun: true, [fam]: { ...clone(data), id: null } });
        return ok({ [fam]: view(fam, add(fam, data)) });
      }
      if (verb === "clone") {
        const data = merge({ ...view(fam, target), id: undefined, _id: undefined }, params.patch ?? {});
        delete data.id; delete data._id;
        if (dry) return ok({ dryRun: true, [fam]: { ...data, id: null } });
        const d = add(fam, { ...data, ...Object.fromEntries((EMBED[fam] ?? []).map((k) => [`_${k}`, clone(target[`_${k}`]).map((x) => ({ ...x, id: undefined }))])) });
        return ok({ [fam]: view(fam, d) });
      }
      if (verb === "update") {
        if (dry) return ok({ dryRun: true, [fam]: merge(view(fam, target), params.patch) });
        merge(target, params.patch);
        return ok({ [fam]: view(fam, target) });
      }
      if (verb === "delete") return dry ? ok({ dryRun: true, id: target.id }) : (db[fam].splice(db[fam].indexOf(target), 1), ok({ id: target.id, deleted: true }));
    }
    const top = parts[0], kind = parts.slice(1).join(".");
    if (fam.endsWith(".ownership") && db[top]) {
      const t = w.find(top, params[keys[0]]);
      if (!t) return bad("NOT_FOUND", "ownership target");
      if (dry) return ok({ dryRun: true, [top]: view(top, t) });
      if ("default" in params) t.ownership.default = params.default;
      Object.assign(t.ownership, params.users ?? {});
      return ok({ [top]: view(top, t) });
    }
    if (db[top] && EMBED[top]?.includes(kind)) {                  // a thing inside a document
      const parent = w.find(top, params[keys[0]]);
      if (!parent) return bad(`${top.toUpperCase()}_NOT_FOUND`, `${top} ${params[keys[0]]} not found`);
      const list = parent[`_${kind}`];
      if (verb === "list") {
        let rows = list;
        if (params.name) rows = rows.filter((d) => String(d.name ?? "").toLowerCase().includes(params.name.toLowerCase()));
        return ok({ [`${kind}s`]: rows.map((d) => ({ id: d.id, name: d.name ?? null, actorId: d.actorId ?? null, actorLink: d.actorLink ?? false })), total: rows.length, hasMore: false });
      }
      if (verb === "create" || verb === "import-from-compendium") {
        let data = params.data;
        if (verb === "import-from-compendium") {
          const e = packs.find((x) => x.id === params.pack)?.entries.find((x) => x._id === params.entryId);
          if (!e) return bad("ENTRY_NOT_FOUND", `entry ${params.entryId} not found in ${params.pack}`);
          data = { name: e.name, type: e.type, ...clone(params.patch ?? {}) };
        }
        if (dry) return ok({ dryRun: true, [kind]: { ...clone(data), id: null } });
        const d = { id: id(), flags: {}, ...clone(data) };
        list.push(d);
        return ok({ [`${top}Id`]: parent.id, [kind]: clone(d) });
      }
      const child = list.find((d) => d.id === params[keys[1]]);
      if (!child) return bad(`${kind.toUpperCase()}_NOT_FOUND`, `${kind} ${params[keys[1]]} not found`);
      if (verb === "get") return ok({ [`${top}Id`]: parent.id, [kind]: clone(child) });
      if (verb === "update") { if (!dry) merge(child, params.patch); return ok({ ...(dry ? { dryRun: true } : {}), [kind]: clone(child) }); }
      if (verb === "delete") { if (!dry) list.splice(list.indexOf(child), 1); return ok({ ...(dry ? { dryRun: true } : {}), id: child.id, deleted: !dry }); }
      if (verb === "clone") {
        if (dry) return ok({ dryRun: true, [kind]: { ...clone(child), id: null } });
        const d = merge({ ...clone(child), id: id() }, params.patch ?? {});
        list.push(d);
        return ok({ [kind]: clone(d) });
      }
    }
    return bad("UNSUPPORTED_IN_FAKE", command);
  };
  return w;
}
