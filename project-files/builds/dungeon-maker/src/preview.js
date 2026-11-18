// Preview harness: runs the real engine and painter in headless Chromium, with code-made textures
// (the cloud has none of the art on the PC). Writes one PNG per request: the picture, and a copy
// with walls (red), doors (yellow), lights (orange) and spots (cyan) drawn on top.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const engine = fs.readFileSync(path.join(__dirname, 'scene-maker-dungeon.js'), 'utf8');
const themes = JSON.parse(fs.readFileSync(path.join(__dirname, 'scene-maker-themes.json'), 'utf8'));
const reqs = JSON.parse(process.argv[2] || '[]');
const out = process.argv[3] || 'out';
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  p.on('console', m => console.log('page:', m.text()));
  p.on('pageerror', e => console.log('PAGE ERROR', e.message));
  const ART = process.env.ART_ROOT;   // a folder standing in for Foundry's Data (fa: paths are under it)
  await p.route('http://art.local/**', async rt => {
    const rel = decodeURIComponent(new URL(rt.request().url()).pathname.slice(1));
    const f = ART && path.join(ART, rel);
    if (f && fs.existsSync(f)) return rt.fulfill({ status: 200, body: fs.readFileSync(f), contentType: f.endsWith('.jpg') ? 'image/jpeg' : 'image/webp' });
    return rt.fulfill({ status: 404, body: '' });
  });
  await p.goto('http://art.local/index.html').catch(() => {});
  await p.setContent('<html><body></body></html>');
  await p.addScriptTag({ content: engine });
  for (const q of reqs) {
    const res = await p.evaluate(async ([themes, q]) => {
      const D = globalThis.SceneMakerDungeon;
      const t0 = performance.now();
      const m = D.make(themes, q);
      if (m.error) return { error: m.error };
      const t1 = performance.now();
      const cache = {}, files = {}, missing = new Set();
      const names = [...D.textureNames(m.theme), ...(D.artNames ? D.artNames(m) : [])];
      for (const name of names) for (const s of D.textureSource(themes, name) ?? []) {
        if (!s.file || s.file in files) continue;
        try { const img = new Image(); img.src = 'http://art.local/' + s.file.split('/').map(encodeURIComponent).join('/'); await img.decode(); files[s.file] = img; } catch (e) { files[s.file] = null; missing.add(s.file); }
      }
      const tex = name => {
        for (const s of D.textureSource(themes, name) ?? []) {
          if (s.file) { if (files[s.file]) return { img: files[s.file], scale: s.scale ?? 0.5 }; continue; }
          if (s.code) { cache[s.code] ??= D.codeTexture(s.code, s.spec, D.hash(s.code)); return { img: cache[s.code], scale: 1 }; }
        }
        return null;
      };
      if (missing.size) console.log('missing art: ' + [...missing].slice(0, 6).join(', '));
      const c = D.paint(m, tex);
      const t2 = performance.now();
      const blob = q.nowebp ? { size: 0 } : await c.convertToBlob({ type: 'image/webp', quality: 0.86 });
      const t3 = performance.now();
      const toData = async bl => { const buf = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); return btoa(s); };
      // overlay copy
      const o = D.makeCanvas(c.width, c.height), g = o.getContext('2d');
      g.drawImage(c, 0, 0); g.setTransform(m.k, 0, 0, m.k, 0, 0);
      g.lineWidth = 6; g.strokeStyle = '#ff2a2a';
      for (const w of m.walls) { g.beginPath(); g.moveTo(w.c[0], w.c[1]); g.lineTo(w.c[2], w.c[3]); g.stroke(); }
      g.lineWidth = 14; g.strokeStyle = '#ffe600';
      for (const w of m.doors) { g.beginPath(); g.moveTo(w.c[0], w.c[1]); g.lineTo(w.c[2], w.c[3]); g.stroke(); }
      g.fillStyle = 'rgba(255,140,0,0.9)'; for (const l of m.lights) { g.beginPath(); g.arc(l.x, l.y, 22, 0, 7); g.fill(); }
      g.fillStyle = '#00e5ff'; g.font = 'bold 60px sans-serif';
      for (const s of m.spots) { g.beginPath(); g.arc(s.at[0], s.at[1], 16, 0, 7); g.fill(); g.fillText(s.name, s.at[0] + 24, s.at[1] + 20); }
      g.fillStyle = '#00ff66'; g.beginPath(); g.arc(m.way.at[0], m.way.at[1], 26, 0, 7); g.fill(); g.fillText('WAY IN', m.way.at[0] + 30, m.way.at[1] + 20);
      const small = D.makeCanvas(Math.round(c.width / 2.5), Math.round(c.height / 2.5)); small.getContext('2d').drawImage(o, 0, 0, small.width, small.height);
      const ov = await small.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
      const pic = D.makeCanvas(Math.round(c.width / 2), Math.round(c.height / 2)); pic.getContext('2d').drawImage(c, 0, 0, pic.width, pic.height);
      const pj = await pic.convertToBlob({ type: 'image/jpeg', quality: 0.88 });
      m.secs = (t1 - t0) / 1000;
      return { text: D.describe(m, m.theme, q), webpBytes: blob.size, ms: { layout: Math.round(t1 - t0), paint: Math.round(t2 - t1), webp: Math.round(t3 - t2) },
        overlay: await toData(ov), pic: await toData(pj), walls: m.walls.length, doors: m.doors.length };
    }, [themes, q]);
    const slug = q.place.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (res.error) { console.log(q.place, 'ERROR', res.error); continue; }
    fs.writeFileSync(path.join(out, `${slug}-check.jpg`), Buffer.from(res.overlay, 'base64'));
    fs.writeFileSync(path.join(out, `${slug}.jpg`), Buffer.from(res.pic, 'base64'));
    console.log(`== ${q.place}: webp ${(res.webpBytes / 1024).toFixed(0)} KB, ms ${JSON.stringify(res.ms)}\n${res.text}`);
  }
  await b.close();
})();
