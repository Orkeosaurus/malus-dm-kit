// One night of the nightly run: the scripts in their order, each looked at before and after, until the time is up or
// something comes that it gives way to. Everything it touches is handed in (`pc`), so it is tested without a PC
// (tools/test/nightly-night.test.mjs); tools/nightly-tests.mjs hands it the real PC (tools/nightly/pc.mjs).
import { failLines, giveWay, idOf, judge, order, worldChanges } from "./engine.mjs";

// pc: { facts(), run(test) -> {code, timedOut, text, minutes, usage}, sounds(to), activate(sceneId), settle(), save(results), say(line), now(), remember(sounds) }
// opts: { ignore: [reason names], only: [names] | null, minutes: the night's length }
// Returns the night for the report: {began, ended, ran, stopped, left, skipped: null}; `results` is changed in place.
export async function night(cfg, tests, results, pc, opts = {}) {
  const began = pc.now(), ignore = ["running", ...(opts.ignore ?? [])], todo = order(tests, results, opts.only ?? null);
  const out = { began, ended: began, ran: [], stopped: null, left: 0, skipped: null };
  const budget = (opts.minutes ?? cfg.night_minutes) * 60000;
  let first = await pc.facts(), was = null;
  try {
    for (let i = 0; i < todo.length; i++) {
      const t = todo[i], id = idOf(t);
      if (pc.now() - began >= budget) { out.stopped = `its ${Math.round(budget / 60000)} minutes were up`; break; }
      const f = first ?? await pc.facts();
      first = null;
      const g = giveWay(f, cfg, ignore);
      if (g) { out.stopped = g.why; break; }
      if (!was && f.table?.sounds) {                                               // a PC test is silent
        was = f.table.sounds;
        pc.remember?.(was);
        await pc.sounds({ bedsOn: false, fightSounds: false });
      }
      pc.say(`RUN  ${id}`);
      const r = await pc.run(t);
      const after = (await pc.settle()) ?? null, notes = [], blind = !after?.table;
      const changes = blind ? [] : worldChanges(f.table, after.table), left = changes.filter((c) => c.left);
      for (const c of changes) notes.push(c.text);
      if (changes.some((c) => c.scene) && f.table.active) notes.push(await pc.activate(f.table.active) ? "the run put the old scene back" : "the old scene could NOT be put back");
      if (r.usage > 0) notes.push(`${r.usage} line${r.usage === 1 ? "" : "s"} of AI usage were logged while it ran`);
      if (blind) notes.push("Foundry could not be read after it, so what it left in the world is not known");
      const why = r.timedOut ? `it was stopped after ${cfg.script_minutes} minutes` : r.code !== 0 ? `it ended with code ${r.code}`
        : left.length ? "every check passed, but it left the world changed" : null;
      const { rec, change } = judge(results[id], { ok: !why, why, at: pc.now(), minutes: r.minutes, lines: r.code !== 0 || r.timedOut ? failLines(r.text) : left.map((c) => c.text) });
      results[id] = rec;
      out.ran.push({ id, change, minutes: r.minutes, notes });
      pc.save(results);
      pc.say(`${why ? "RED  " : "GREEN"} ${id} (${r.minutes} min)${why ? `: ${why}` : ""}${change === "went red" ? "  <-- WENT FROM GREEN TO RED" : ""}`);
      if (r.timedOut || left.length) { out.stopped = `${id} ${r.timedOut ? "ran out of time" : "left the world changed"}: nothing more is run on top of that`; break; }
      if (blind) { out.stopped = `Foundry could not be read after ${id}`; break; }
    }
  } catch (e) {
    out.stopped = `the run itself failed: ${e?.message ?? e}`;
  } finally {
    if (was) {
      let back = await pc.sounds(was).catch(() => null);
      if (!back) back = await pc.sounds(was).catch(() => null);
      if (!back) { out.sounds = was; pc.say(`FAIL the sound switches could not be put back (they were ${JSON.stringify(was)})`); }
    }
    out.ended = pc.now();
    out.left = todo.length - out.ran.length;
  }
  return out;
}
