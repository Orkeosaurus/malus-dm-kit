// Tests for keeping the hidden Claude login's World CLI pairing outside its browser
// (tools/world-cli/keep-pairing.mjs), thread "Work on World CLI", 2026-12-19.
// Brief: project-files/briefs/world-cli-keep-pairing.md. Run anywhere with Node 20+: node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { planPairing, keepPairing } from "../world-cli/keep-pairing.mjs";

const CLAUDE = { worldId: "malus", userId: "uClaude", userName: "Claude" };
const pairing = (id, clientId = "c1", who = CLAUDE) => ({ pairingId: id, clientId, worldId: who.worldId, userId: who.userId, userName: who.userName, label: "Malus hidden Claude login", origin: "http://localhost:30000" });
const page = (cred, clientId = "c1") => ({ ...CLAUDE, clientId, credential: cred ? { pairingId: cred, label: "Malus hidden Claude login", secret: "s-" + cred } : null });
const saved = (id, clientId = "c1", who = CLAUDE) => ({ ...who, clientId, pairingId: id, credential: { pairingId: id, label: "Malus hidden Claude login", secret: "s-" + id } });

test("a working pairing the file does not hold yet is saved", () => {
  const plan = planPairing({ page: page("pNew"), saved: null, listed: [pairing("pNew")] });
  assert.equal(plan.action, "save");
});

test("nothing to do when the page and the file hold the same working pairing", () => {
  const plan = planPairing({ page: page("p1"), saved: saved("p1"), listed: [pairing("p1")] });
  assert.equal(plan.action, "ok");
});

test("a re-pair that kept the pairing id but got a new secret is saved again", () => {
  const file = { ...saved("p1"), credential: { ...saved("p1").credential, secret: "s-old" } };
  const plan = planPairing({ page: page("p1"), saved: file, listed: [pairing("p1")] });
  assert.equal(plan.action, "save");
});

test("a pairing the browser lost (empty storage) is put back from the file", () => {
  const plan = planPairing({ page: { ...page(null), clientId: null }, saved: saved("p1"), listed: [pairing("p1")] });
  assert.equal(plan.action, "restore");
});

test("a page holding an older, revoked pairing gets the saved one back (seen 2026-12-05)", () => {
  const plan = planPairing({ page: page("pOld", "c0"), saved: saved("p1"), listed: [pairing("p1")] });
  assert.equal(plan.action, "restore");
});

test("with no working pairing anywhere it says to re-pair, and restores nothing", () => {
  const plan = planPairing({ page: page(null), saved: saved("pRevoked"), listed: [] });
  assert.equal(plan.action, "lost");
  assert.match(plan.why, /install\.mjs enable/);
  assert.match(plan.why, /no longer listed/);
});

test("a saved pairing of another user or world is never put back", () => {
  const other = { worldId: "malus", userId: "uDustin", userName: "Gamemaster" };
  const plan = planPairing({ page: page(null), saved: saved("pD", "c9", other), listed: [pairing("pD", "c9", other)] });
  assert.equal(plan.action, "lost");
});

// keepPairing does what the plan says, through the hidden login's page and the saved file
function fakes({ onPage, file, listed }) {
  const calls = { restored: null, written: null };
  const deps = {
    readPage: async () => onPage,
    listPairings: async () => listed,
    readSaved: () => file,
    writeSaved: (v) => { calls.written = v; },
    restorePage: async (v) => { calls.restored = v; },
    policy: { version: 1, overrides: { "actor.delete": "deny" } },
    now: () => new Date("2026-12-19T07:00:00Z"),
  };
  return { deps, calls };
}

test("restoring writes the saved credential, its client id and the repo's command policy, and asks for a reload", async () => {
  const { deps, calls } = fakes({ onPage: { ...page(null), clientId: null }, file: saved("p1"), listed: [pairing("p1")] });
  const r = await keepPairing(deps);
  assert.equal(r.action, "restore");
  assert.equal(r.reload, true);
  assert.deepEqual(calls.restored, { clientId: "c1", credential: saved("p1").credential, policy: deps.policy });
  assert.equal(calls.written, null);
});

test("saving keeps the page's credential with who it belongs to, and needs no reload", async () => {
  const { deps, calls } = fakes({ onPage: page("pNew", "c2"), file: saved("pOld"), listed: [pairing("pNew", "c2")] });
  const r = await keepPairing(deps);
  assert.equal(r.action, "save");
  assert.equal(r.reload, false);
  assert.equal(calls.written.pairingId, "pNew");
  assert.equal(calls.written.clientId, "c2");
  assert.equal(calls.written.userId, "uClaude");
  assert.deepEqual(calls.written.credential, page("pNew", "c2").credential);
  assert.equal(calls.written.savedAt, "2026-12-19T07:00:00.000Z");
  assert.equal(calls.restored, null);
});

test("with the hidden login down it changes nothing", async () => {
  const { deps, calls } = fakes({ onPage: null, file: saved("p1"), listed: [pairing("p1")] });
  const r = await keepPairing(deps);
  assert.equal(r.action, "skip");
  assert.equal(calls.restored, null);
  assert.equal(calls.written, null);
});
