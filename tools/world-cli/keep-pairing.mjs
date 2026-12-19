// Keeps the hidden Claude login's World CLI pairing in a file outside its browser, and puts it back
// when the browser has lost it. Brief: project-files/briefs/world-cli-keep-pairing.md (thread
// "Work on World CLI", 2026-12-19).
//
// Why: World CLI keeps its pairing only in client settings, that is in the hidden login's browser
// storage (Edge profile %LOCALAPPDATA%\MalusClaudeLogin). At some starts that Edge writes its storage
// into a throwaway log that the next start deletes as obsolete (seen 2026-12-19: the store began again
// at sequence 1 in 000003.log, while the real store last held the 2026-11-20 pairing). So every re-pair
// since 2026-11-20 was lost at a later restart, and the store came back empty or with a revoked pairing.
//
// The cause was found the same day (brief project-files/briefs/hidden-login-storage.md): an Edge started from inside the
// Claude app used the app's private copy of the store and deleted the real one's newest log, and the forced close
// dropped the last minute's writes. dm-kit/panel/claude-login.mjs now starts Edge outside the app and closes it
// gently; this stays as the guard for a pairing lost some other way or revoked.
//
// Putting the same pairing back grants nothing new: World CLI's helper still checks it against its own
// record, and a revoked pairing is never put back (it is no longer listed). The file holds a secret:
// it stays in FoundryMCP\world-cli on the PC, never in the repo, and nothing here prints it.

export const NOTE = "World CLI pairing of the hidden Claude login, kept outside its browser by tools/world-cli/keep-pairing.mjs. Holds a secret: never copy it into the repo or a report.";

const short = (id) => String(id ?? "").slice(0, 8);
const listedAs = (listed, p) => (listed ?? []).find((e) => e.pairingId === p.pairingId && e.clientId === p.clientId
  && e.worldId === p.worldId && e.userId === p.userId) ?? null;

// page: { worldId, userId, userName, clientId, credential } as the hidden login holds them;
// saved: the file; listed: World CLI's `auth list` pairings (a revoked pairing is not listed).
// -> { action: "ok" | "save" | "restore" | "lost", why? }
export function planPairing({ page, saved, listed }) {
  const onPage = page?.credential?.pairingId
    ? { pairingId: page.credential.pairingId, clientId: page.clientId, worldId: page.worldId, userId: page.userId } : null;
  if (onPage && listedAs(listed, onPage)) {
    const same = saved && saved.pairingId === onPage.pairingId && saved.clientId === onPage.clientId
      && saved.worldId === onPage.worldId && saved.userId === onPage.userId
      && JSON.stringify(saved.credential) === JSON.stringify(page.credential); // a re-pair can keep the id and change the secret
    return { action: same ? "ok" : "save" };
  }
  if (saved?.credential && saved.worldId === page?.worldId && saved.userId === page?.userId && listedAs(listed, saved))
    return { action: "restore", why: `${onPage ? `the hidden login held pairing ${short(onPage.pairingId)}, which World CLI no longer lists` : "the hidden login's browser had lost its pairing"}: put back the saved pairing ${short(saved.pairingId)}` };
  const pageSays = onPage ? `the hidden login holds pairing ${short(onPage.pairingId)}, which World CLI no longer lists` : "the hidden login holds no pairing";
  const fileSays = !saved ? "no pairing is saved" : (saved.worldId !== page?.worldId || saved.userId !== page?.userId)
    ? `the saved pairing belongs to another login (${saved.userName ?? saved.userId})`
    : `the saved pairing ${short(saved.pairingId)} is no longer listed by World CLI (revoked)`;
  return { action: "lost", why: `${pageSays}, and ${fileSays}: re-pair with node tools/world-cli/install.mjs enable (needs Dustin's word)` };
}

// Does what the plan says. deps: readPage() -> page | null (null: the hidden login is not up as Claude),
// listPairings() -> listed, readSaved() -> file | null, writeSaved(file), restorePage({ clientId, credential,
// policy }), policy (the hidden login's commandPolicy setting from policy.json), now().
// -> { action: "skip" | "ok" | "save" | "restore" | "lost", reload, why?, pairingId? }
export async function keepPairing(deps) {
  const page = await deps.readPage();
  if (!page) return { action: "skip", reload: false, why: "the hidden Claude login is not up" };
  const listed = await deps.listPairings();
  const saved = deps.readSaved();
  const plan = planPairing({ page, saved, listed });
  if (plan.action === "save") {
    deps.writeSaved({
      note: NOTE, savedAt: deps.now().toISOString(), worldId: page.worldId, userId: page.userId, userName: page.userName,
      clientId: page.clientId, pairingId: page.credential.pairingId, label: page.credential.label ?? null, credential: page.credential,
    });
    return { ...plan, reload: false, pairingId: page.credential.pairingId };
  }
  if (plan.action === "restore") {
    await deps.restorePage({ clientId: saved.clientId, credential: saved.credential, policy: deps.policy });
    return { ...plan, reload: true, pairingId: saved.pairingId };
  }
  return { ...plan, reload: false, pairingId: plan.action === "ok" ? saved.pairingId : undefined };
}

// ---------- the hidden login's side (run in its page through CDP by pc.mjs)

const MODULE_ID = "fvtt-world-cli";

// The pairing as the page holds it, or null when the page is not the Claude GM login in the world with the module on.
export const PAGE_READ = `(() => {
  const M = ${JSON.stringify(MODULE_ID)};
  if (!game?.ready || game.world?.id !== "malus" || !game.modules.get(M)?.active || game.user?.name !== "Claude" || !game.user.isGM) return null;
  const creds = game.settings.get(M, "credentials") || {};
  return { worldId: game.world.id, userId: game.user.id, userName: game.user.name,
    clientId: game.settings.get(M, "clientId") || null, credential: creds[game.world.id + ":" + game.user.id] ?? null };
})()`;

// Writes back what install.mjs enable writes: the client id, the credential under this login's own key, the
// command policy, Connect automatically on and the "helper not running" notice off. The bridge reads them at load.
// It answers with a fixed word, never an error's text, so the secret cannot reach a log.
export function pageRestore({ clientId, credential, policy }) {
  return `(async () => { try {
  const M = ${JSON.stringify(MODULE_ID)};
  if (!game?.ready || game.world?.id !== "malus" || game.user?.name !== "Claude" || !game.user.isGM) return "not the hidden Claude login";
  const creds = { ...(game.settings.get(M, "credentials") || {}) };
  creds[game.world.id + ":" + game.user.id] = ${JSON.stringify(credential)};
  await game.settings.set(M, "clientId", ${JSON.stringify(clientId)});
  await game.settings.set(M, "credentials", creds);
  await game.settings.set(M, "commandPolicy", ${JSON.stringify(policy)});
  await game.settings.set(M, "autoConnect", true);
  await game.settings.set(M, "warnDaemonUnavailable", false);
  return "restored";
} catch (e) { return "failed (" + (e?.name ?? "error") + ")"; } })()`;
}
