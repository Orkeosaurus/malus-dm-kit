// The Coach's picture (driven vehicles #131). Forgotten Adventures' free set has a closed carriage only as two pieces, an
// open body and its leather roof, and a token wears one picture: this lays the roof on the body, draws the two out to a
// coach's 2 by 3 squares and saves them as one file in Foundry's Data, for the token of vehicle-drive.js PICTURES.
// On the PC, from the clone's top folder, once, after fa-fetch-dungeon.py has the carriages, with the hidden Claude login
// in the game (node dm-kit/panel/claude-login.mjs). Again only writes the same file again:
//   node dm-kit/foundry/coach-picture.mjs
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
// measured on the PC, 2026-12-25: a body of 410 by 519 pixels in a picture of 600 by 600, made 1.185 times as long
const COACH = {
  from: "assets/fa-free/!Core_Settlements/Vehicles/Carriages/", body: "Carriage_Taxi_Wood_Dark_Metal_Gray_A1_3x3", roof: "Carriage_Taxi_Roof_Leather_Black_A1_2x2",
  roofAt: [100, 6], size: [600, 711], dir: "assets/malus-made", file: "Coach_Wood_Dark_Roof_Black.webp",
};

// in the hidden login's page
async function join({ from, body, roof, roofAt, size, dir, file }) {
  const load = async (name) => { const im = new Image(); im.src = foundry.utils.getRoute(`${from}${name}.webp`); await im.decode(); return im; };
  const [b, r] = await Promise.all([load(body), load(roof)]), c = document.createElement("canvas"), g = c.getContext("2d");
  [c.width, c.height] = size;
  g.imageSmoothingQuality = "high";
  g.scale(size[0] / b.naturalWidth, size[1] / b.naturalHeight);
  g.drawImage(b, 0, 0);
  g.drawImage(r, ...roofAt);
  const blob = await new Promise((done) => c.toBlob(done, "image/webp", 0.95)), FP = foundry.applications.apps.FilePicker.implementation;
  try { await FP.createDirectory("data", dir, {}); } catch { /* there already */ }
  const up = await FP.upload("data", dir, new File([blob], file, { type: "image/webp" }), {}, { notify: false });
  return up?.path ? `${up.path}, ${c.width}x${c.height}, ${Math.round(blob.size / 1024)} KB` : null;
}

const { page, why } = await findGamePage();
if (!page) { console.log(`FAIL ${why}`); process.exit(1); }
const made = await evaluate(page, `(${join})(${JSON.stringify(COACH)})`, 60000).catch((e) => { console.log(`FAIL ${e.message}`); return null; });
console.log(made ? `PASS the Coach's picture is made: ${made}` : "FAIL no picture was saved");
process.exit(made ? 0 : 1);
