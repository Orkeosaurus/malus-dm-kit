// Malus Narrator: the worker behind clock.js (issue #52). It keeps the times for the page's jobs, because a hidden
// window's own timers are held back to about once a minute and a worker's are not. The page sends
// {op: "set", id, ms, every} and {op: "clear", id}; at each time this posts the job's id back.
// Tests: tools/test/clock.test.mjs, tools/test/hidden-window.browser.mjs.
const jobs = new Map();
onmessage = (e) => {
  const m = e?.data;
  if (m?.op === "set") {
    const ping = () => { if (!m.every) jobs.delete(m.id); postMessage(m.id); };
    jobs.set(m.id, m.every ? setInterval(ping, m.ms) : setTimeout(ping, m.ms));
  } else if (m?.op === "clear") {
    const h = jobs.get(m.id);
    if (h !== undefined) { clearTimeout(h); clearInterval(h); jobs.delete(m.id); }
  }
};
