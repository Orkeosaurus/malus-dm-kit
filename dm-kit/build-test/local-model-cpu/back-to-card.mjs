// Gemma back off the processor (2026-11-20, thread "Get Gemma loading reliably during games"). Dustin: "no dont put
// it on the cpu". The PC test of the processor path left the bridge's own model running on the processor; this
// switches the scribe off and on through the bridge, so the model starts again under the setting now in
// local-config.json ("gpu": "always": the graphics card, or off while the card is short). Changes no file
// except the "enabled" line the switch writes and puts back. Run from the clone's top folder:
//   node dm-kit/build-test/local-model-cpu/back-to-card.mjs
// Prints PASS / FAIL / INFO lines and exits 1 if a check failed.
const BRIDGE = "http://127.0.0.1:30777";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const say = (k, what, info) => console.log(`${k} ${what}${info !== undefined ? `: ${typeof info === "string" ? info : JSON.stringify(info)}` : ""}`);
const check = (cond, what, info) => { if (!cond) failed++; say(cond ? "PASS" : "FAIL", what, info); return cond; };

async function state() {
  try {
    const r = await fetch(`${BRIDGE}/state?since=1000000`, { signal: AbortSignal.timeout(5000) });
    return r.ok ? (await r.json()).local : null;
  } catch { return null; }
}
async function sw(on) {
  const r = await fetch(`${BRIDGE}/local`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ on }), signal: AbortSignal.timeout(10000) });
  return r.ok ? (await r.json()).local : null;
}

const before = await state();
if (!check(before !== null, "the bridge answers", before)) process.exit(1);
say("INFO", "before", before);
await sw(false);
for (let i = 0; i < 30 && (await state())?.state !== "off"; i++) await sleep(1000);
await sw(true);
let st = null;
for (let i = 0; i < 250; i++) {
  st = await state();
  if (st && ["ready", "unavailable"].includes(st.state)) break;
  await sleep(1000);
}
check(st?.mode !== "cpu", "the model is not on the processor", st);
say("INFO", st?.state === "ready" ? "on the graphics card" : "off until the card has room (it tries again every 5 minutes)", st);
process.exit(failed ? 1 : 0);
