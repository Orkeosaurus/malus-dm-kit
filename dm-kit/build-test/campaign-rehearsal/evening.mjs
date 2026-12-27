// The rehearsal's evening, in parts (brief project-files/briefs/campaign-rehearsal.md, decision 5): what each part waits for, what
// a player says when it is not coming, and when it is let go. Pure: play.mjs reads the table and does what this says.
export const PARTS = ["start", "scene", "fight", "close", "award", "records", "done"];
export const CAP = { turns: 140, minutes: 150, silent: 10, errors: 3, mute: 6 };

// What each stand-in is told it wants in a part (stand_in.py goals). {pc} is its character's first name, {login} its own.
const WAIT_ASKED = "answer when the GM asks {pc} or {login} by name, or asks the whole table, also when nothing new has come for a while and that question still stands; otherwise wait 60 seconds";
export const GOALS = {
  start: [WAIT_ASKED, "the GM opens the campaign with questions about the game: answer each in one short line, as a player (ooc), and pass on what needs long thought"],
  scene: ["play the scene the GM set: look at things, talk to whoever is there, move {pc} on the map, one thing at a time", "let the other players have their turn: after you have acted, wait for the GM's answer"],
  fight: ["{pc} fights beside the others: move up to a foe and attack it on your turn, roll the button that waits, defend when attacked, then end your turn", "off your turn, wait 60 seconds unless a button waits for you"],
  close: [WAIT_ASKED, "the evening is over: answer the GM's closing questions in one short line each, as a player (ooc)"],
  award: ["wait 60 seconds: the GM is doing the paperwork"],
  records: ["wait 60 seconds: the GM is doing the paperwork"],
};

// What the first player says as a part begins. Each of these lines names the DM or starts as an act, so the gatekeeper
// (panel/gate.py) lets it through: a line of plain table talk is held.
export const ENTER = {
  start: { ooc: "Good evening, DM. We are all here and ready to start the session when you are." },
  close: { ooc: "DM, that is a good place to stop. Let us end the session here for tonight." },
};

// A table where nobody has said a word for this many minutes: the first player speaks up, a few times a part at most. The
// first evening on the PC (2026-12-26) sat for 25 minutes after the DM's opening, every head waiting for another.
const QUIET = { minutes: 3, times: 3, parts: ["start", "scene", "fight", "close"], act: { ooc: "DM, we are all here and listening. What do you need from us now?" } };

const LISTEN = { say: "I stop and listen hard for anything moving close by. DM, what do I roll?" };

// s: { part, turns (the DM's replies in this part), since (its replies since the last nudge), minutes, idle (the DM is not writing),
//      quiet (minutes since anyone was heard), nudged: [names], agreed (session zero is written down: until then the DM opens no
//      ready check, and one started for it leads back to session zero), begun (agreed, and a session-start check closed), tests (tests rolled outside a fight, all evening), fight: null | "on" | "over", rows, told, recap, log }
// -> { to? (the next part), act? (the first player does this), ready? (the ready check is started for the DM), nudge?, note? }
// A step to the next part that carries a note was let go: the part's own end did not come.
export function next(s) {
  const n = ofPart(s);
  if (Object.keys(n).length || !s.idle || !(s.quiet >= QUIET.minutes) || !QUIET.parts.includes(s.part) || s.nudged.filter((x) => x === "quiet").length >= QUIET.times) return n;
  return { nudge: "quiet", act: QUIET.act, note: `${s.part}: nobody spoke for ${QUIET.minutes} minutes, so a player asked how to go on` };
}
function ofPart(s) {
  const did = (n) => s.nudged.includes(n);
  const nudge = (name, act, note) => (did(name) ? {} : { nudge: name, act, note });
  switch (s.part) {
    case "start":
      if (s.begun) return { to: "scene" };
      if (s.turns >= 32 || s.minutes >= 45) return { to: "scene", note: `start: ${s.agreed ? "no session-start ready check closed" : "session zero was not finished"}` };
      if (s.agreed && (s.turns >= 16 || s.minutes >= 25) && !did("ready")) return { nudge: "ready", ready: true, note: "start: the ready check was started for the DM" };
      if (s.turns >= 8 && !did("ready")) return nudge("short", { ooc: "DM, we have little time tonight. Please write down sensible defaults for whatever we have not answered, and let us start playing." }, "start: asked to keep session zero short");
      return {};
    case "scene":
      if (s.fight) return { to: "fight" };
      if (s.tests && s.turns >= 6) return { to: "fight" };
      if (s.turns >= 16 || s.minutes >= 40) return { to: "fight", note: s.tests ? undefined : "scene: no test was rolled" };
      if (s.turns >= 8 && !s.tests) return nudge("test", LISTEN, "scene: asked for a test");
      return {};
    case "fight":
      if (s.fight === "over") {                                            // begun before anyone rolled a test: one is asked for now
        if (s.tests || (did("test") && s.since >= 3) || s.minutes >= 60) return { to: "close" };
        return nudge("test", LISTEN, "fight: asked for a test after it");
      }
      if (s.fight === "on") {
        if (s.turns >= 45 || s.minutes >= 50) return { to: "close", note: "fight: still on when the evening moved to its close" };
        if (s.turns >= 34 || s.minutes >= 35) return nudge("end", { ooc: "DM, we are short of time. Can this fight come to an end now? Let them break off or give up." }, "fight: asked for its end");
        return {};
      }
      if (!did("attack")) return nudge("attack", { say: "I draw my weapon and go for the nearest of them." }, "fight: begun by a player's attack");
      // three players at once draw eleven replies in three minutes: too few to let the DM bring a foe up (second evening)
      if (s.turns >= 28 || s.minutes >= 25) return { to: "close", note: "fight: none began" };
      if (did("foe") && (s.since >= 8 || s.minutes >= 14)) return nudge("foe now", { ooc: "DM, please start that fight now: a foe comes at us, wherever we are." }, "fight: asked for a foe again");
      if (s.turns >= 5) return nudge("foe", { ooc: "DM, we would like one short fight before we stop tonight. Can something attack us now?" }, "fight: asked for a foe");
      return {};
    case "close":
      if (s.rows && s.idle) return { to: "award" };
      if (s.turns >= 7 || s.minutes >= 20) return { to: "records", note: "close: no XP was proposed" };
      if (s.turns >= 4) return nudge("answered", { ooc: "DM, we have all answered. Is there anything else before we go?" }, "close: asked whether anything is left");
      return {};
    case "award":
      if (s.told) return { to: "records" };
      return s.minutes >= 6 ? { to: "records", note: "award: the DM did not tell the table" } : {};
    case "records":
      if (s.recap && s.log && s.idle) return { to: "done" };
      if (s.minutes >= 15) return { to: "done", note: "records: not all of them were written" };
      if (s.minutes >= 4 && s.idle) return nudge("paperwork", { ooc: "Good night, DM. We are leaving now; the paperwork is yours." }, "records: said good night");
      return {};
    default:
      return {};
  }
}

// Why the play stops now, or null. silent: minutes since a line went to the DM and nothing came back.
// mute: turns in a row in which no player's head gave an answer (Claude Code logged out, the usage limit).
export function stopNow({ turns, minutes, silent, errors, strangers, windows, mute = 0 }) {
  if (strangers.length) return `someone else came into the game: ${strangers.join(", ")}`;
  if (turns >= CAP.turns) return `${CAP.turns} DM replies`;
  if (minutes >= CAP.minutes) return `${CAP.minutes} minutes`;
  if (silent >= CAP.silent) return `no answer from the DM for ${CAP.silent} minutes`;
  if (errors >= CAP.errors) return `${errors} error replies from the DM`;
  if (windows < 2) return "fewer than two player windows answer";
  if (mute >= CAP.mute) return "the players' heads do not answer";
  return null;
}
