// Malus Narrator: one login's own queue of the DM's voice (issue #25, Build 1, brief project-files/briefs/dm-in-chat.md,
// "Voice per listener"). Each DM chat message names its clips (story.js); every login plays them here, on this
// computer only: replies in order, each to its end, and nothing is cut off by a newer reply. A clip not rendered yet is
// waited for (up to 30 s), then skipped. Hush stops and drops the whole queue; Skip drops it up to the newest reply (and does nothing while the newest is the one being read);
// when the next reply to be read was posted more than 30 s ago and a newer one waits, the queue jumps to the newest by
// itself, after the clip that is playing. While the browser's sound waits for a click the queue is held, and on the
// click what is more than 20 s old is dropped, not played late.
// Pure: play, ready, now and sleep come from chat-story.js (Foundry) or the test (tools/test/voice-queue.test.mjs).

// play(src) -> {done: Promise (the clip ended or was stopped), stop()}; ready(src) -> Promise<boolean> (it is rendered)
export function voiceQueue({ play, ready, now = Date.now, sleep, waitMs = 30000, behindMs = 30000, pollMs = 500 }) {
  let queue = [];                 // messages to read: {id, reply, t, clips: [src]}
  const seen = new Set();
  let held = false, running = false, playing = null, gen = 0, lastReply = null;

  const newest = () => queue[queue.length - 1]?.reply;
  const cut = () => { gen++; const p = playing; playing = null; try { p?.stop(); } catch {} };

  // at the start of the next reply: more than behindMs old, with a newer reply waiting, means jump to the newest
  function jumpIfBehind() {
    const head = queue[0];
    if (!head || head.reply === lastReply || newest() === head.reply || now() - head.t <= behindMs) return;
    const to = newest();
    queue = queue.filter((m) => m.reply === to);
  }

  async function waitReady(src, g) {
    for (let waited = 0; ; waited += pollMs) {
      if (g !== gen) return false;
      try { if (await ready(src)) return true; } catch {}
      if (waited >= waitMs) return false;
      await sleep(pollMs);
    }
  }

  async function run() {
    if (running) return;
    running = true;
    try {
      while (!held && queue.length) {
        jumpIfBehind();
        const m = queue.shift();
        lastReply = m.reply;
        for (let i = 0; i < m.clips.length; i++) {
          const g = gen;
          if (held) { queue.unshift({ ...m, clips: m.clips.slice(i) }); break; }
          if (!(await waitReady(m.clips[i], g))) { if (g !== gen) break; continue; }
          if (g !== gen) break;
          const h = play(m.clips[i]);
          playing = { src: m.clips[i], stop: h.stop };
          await h.done;
          if (playing?.src === m.clips[i]) playing = null;
          if (g !== gen) break;
        }
      }
    } finally { running = false; }
  }

  return {
    add(m) {
      if (!m?.clips?.length || seen.has(m.id)) return;
      seen.add(m.id);
      if (seen.size > 500) seen.delete(seen.values().next().value);
      queue.push(m);
      run();
    },
    hush() { queue = []; cut(); },
    skip() {                      // nothing newer than the reply being read: nothing to skip to, so nothing is cut
      const to = newest();
      if (!to || to === lastReply) return;
      queue = queue.filter((m) => m.reply === to); cut(); run();
    },
    again(m) { if (!m?.clips?.length) return; queue.unshift(m); lastReply = m.reply; cut(); run(); },
    hold(on, dropOlderMs = 20000) {
      held = !!on;
      if (!held) { queue = queue.filter((m) => now() - m.t <= dropOlderMs); run(); }
    },
    status: () => ({ playing: playing?.src ?? null, waiting: queue.length, held }),
  };
}
