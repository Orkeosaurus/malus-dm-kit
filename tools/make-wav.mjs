// Makes one plain sound file out of .wav recordings (background sounds #174, Build 3), for a file that is right but far
// too quiet as its author made it, or that is only one drop of water where the game needs a well dripping. Used by
// fetch-sounds.mjs for a file of sound-beds.json with "make":
//   make: { from: the sha256 of the DOWNLOAD (the zip, for a pack),
//           parts: [[member, at, gain], ...]   which file of the zip (null: the download itself), from which second on,
//                                              times how much; parts that overlap are added up
//           seconds }                          how long the whole is; without it, to the end of the last part
// Out comes one channel, 16 bits, at the recordings' own rate. The same parts always give the same bytes, so the
// data's sha256 is the made file's own and is checked like any other's.

// a PCM .wav held in memory -> { rate, samples: one channel, -1 to 1 }
export function readWav(buf) {
  if (buf.toString("latin1", 0, 4) !== "RIFF" || buf.toString("latin1", 8, 12) !== "WAVE") throw new Error("not a .wav file");
  let fmt = null, data = null;
  for (let at = 12; at + 8 <= buf.length;) {
    const id = buf.toString("latin1", at, at + 4), size = buf.readUInt32LE(at + 4), body = buf.subarray(at + 8, at + 8 + size);
    if (id === "fmt ") fmt = { kind: body.readUInt16LE(0), channels: body.readUInt16LE(2), rate: body.readUInt32LE(4), bits: body.readUInt16LE(14), sub: size >= 26 ? body.readUInt16LE(24) : null };
    if (id === "data") data = body;
    at += 8 + size + (size % 2);
  }
  if (!fmt || !data) throw new Error("a broken .wav file");
  const pcm = fmt.kind === 1 || (fmt.kind === 0xfffe && fmt.sub === 1), bytes = fmt.bits / 8;
  if (!pcm || ![1, 2, 3, 4].includes(bytes)) throw new Error(`a .wav this tool does not read (kind ${fmt.kind}, ${fmt.bits} bits)`);
  const full = 2 ** (fmt.bits - 1), one = (at) => (bytes === 1 ? data.readUInt8(at) - 128 : data.readIntLE(at, bytes)) / full;
  const samples = new Float64Array(Math.floor(data.length / (bytes * fmt.channels)));
  for (let i = 0; i < samples.length; i++) {
    let sum = 0;
    for (let c = 0; c < fmt.channels; c++) sum += one((i * fmt.channels + c) * bytes);
    samples[i] = sum / fmt.channels;
  }
  return { rate: fmt.rate, samples };
}

// one channel of samples -> the bytes of a 16 bit .wav; what is over full loudness is cut off there
export function writeWav({ rate, samples }) {
  const out = Buffer.alloc(44 + samples.length * 2);
  out.write("RIFF", 0, "latin1"); out.writeUInt32LE(out.length - 8, 4); out.write("WAVEfmt ", 8, "latin1");
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36, "latin1");
  out.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(s * 32768))), 44 + i * 2));
  return out;
}

// read(member) -> that recording's bytes
export function makeWav({ parts, seconds }, read) {
  const got = parts.map(([member, at, gain]) => ({ ...readWav(read(member)), at, gain }));
  const rate = got[0].rate;
  if (got.some((p) => p.rate !== rate)) throw new Error("the parts have different sample rates");
  const start = (p) => Math.round(p.at * rate);
  const samples = new Float64Array(seconds ? Math.round(seconds * rate) : Math.max(...got.map((p) => start(p) + p.samples.length)));
  for (const p of got) for (let i = 0, o = start(p); i < p.samples.length && o < samples.length; i++, o++) samples[o] += p.samples[i] * p.gain;
  return writeWav({ rate, samples });
}
