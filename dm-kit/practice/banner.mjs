// The fight banner (combat.js #malus-combat) as a stand-in sees it. A practice player was told nothing of whose turn it is,
// so a fight could stand on a turn nobody took (the campaign rehearsal, 2026-12-26: 26 minutes). windows.mjs reads the
// banner in each stand-in's window with FIGHT and tells it as a player's screen does.

// run in the window: the banner's words, or null with no fight on it
export const FIGHT = `(() => {
  const el = document.querySelector("#malus-combat");
  if (!el || el.hidden) return null;
  const t = (s) => el.querySelector(s)?.textContent.trim() ?? "";
  return { round: t(".mc-round"), now: t(".mc-now"), mine: el.classList.contains("mc-mine") };
})()`;

// the line for a turn that has just come to this window's own character (the screen flashes it), or null. was: the
// banner at the last look
export function turnCame(was, is) {
  if (!is?.mine || (was?.mine && was.round === is.round && was.now === is.now)) return null;
  return `BANNER (it flashes on your screen): ${is.round}, ${is.now}`;
}

// what the banner says now, for the stand-in's prompt ("" with no fight)
export function bannerNote(is) {
  if (!is) return "";
  return ` The fight banner at the top of your screen: ${is.round}, ${is.now}.`
    + (is.mine ? " The fight waits for you; the banner has an End my turn button ({\"end\": true})." : "");
}
