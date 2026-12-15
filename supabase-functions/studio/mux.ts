// Free voiceover joiner: puts an MP3 voice track under an MP4 video without re-encoding anything.
// It keeps the video's own picture data untouched, drops the video's old sound, and adds the MP3 as the new sound.
// Pure TypeScript/JavaScript, no outside service. Works in Deno (Supabase) and Node (for testing).

type Box = { type: string; start: number; size: number; hdr: number };

const u32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const u64 = (b: Uint8Array, o: number) => u32(b, o) * 4294967296 + u32(b, o + 4);
const str4 = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);

function readBoxes(b: Uint8Array, from: number, to: number): Box[] {
  const out: Box[] = [];
  let o = from;
  while (o + 8 <= to) {
    let size = u32(b, o);
    const type = str4(b, o + 4);
    let hdr = 8;
    if (size === 1) { size = u64(b, o + 8); hdr = 16; }
    else if (size === 0) size = to - o;
    if (size < hdr || o + size > to) break;
    out.push({ type, start: o, size, hdr });
    o += size;
  }
  return out;
}
const kids = (b: Uint8Array, box: Box, skip = 0) => readBoxes(b, box.start + box.hdr + skip, box.start + box.size);
const find = (list: Box[], t: string) => list.find((x) => x.type === t);

// ---------- small writer ----------
class W {
  parts: number[] = [];
  u8(v: number) { this.parts.push(v & 255); return this; }
  u16(v: number) { return this.u8(v >> 8).u8(v); }
  u24(v: number) { return this.u8(v >> 16).u8(v >> 8).u8(v); }
  u32(v: number) { return this.u8(v >>> 24).u8(v >>> 16).u8(v >>> 8).u8(v); }
  s(t: string) { for (const c of t) this.u8(c.charCodeAt(0)); return this; }
  bytes(a: ArrayLike<number>) { for (let i = 0; i < a.length; i++) this.parts.push(a[i]); return this; }
  done() { return Uint8Array.from(this.parts); }
}
function box(type: string, ...payload: Uint8Array[]) {
  const len = 8 + payload.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(len);
  out.set(new W().u32(len).s(type).done(), 0);
  let o = 8;
  for (const p of payload) { out.set(p, o); o += p.length; }
  return out;
}
const full = (type: string, version: number, flags: number, body: Uint8Array) => box(type, new W().u8(version).u24(flags).done(), body);
const cat = (...a: Uint8Array[]) => { const n = a.reduce((s, x) => s + x.length, 0); const o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

// ---------- MP3 frames ----------
const BR1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BR2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const SR = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] } as Record<number, number[]>;

export function mp3Frames(b: Uint8Array) {
  let o = 0;
  if (b.length > 10 && str4(b, 0).startsWith("ID3")) o = 10 + ((b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | (b[9] & 127));
  const frames: { off: number; len: number }[] = [];
  let rate = 0, spf = 1152, channels = 2, maxKbps = 0;
  while (o + 4 <= b.length) {
    if (b[o] !== 0xff || (b[o + 1] & 0xe0) !== 0xe0) { o++; continue; }
    const ver = (b[o + 1] >> 3) & 3, layer = (b[o + 1] >> 1) & 3, bri = b[o + 2] >> 4, sri = (b[o + 2] >> 2) & 3, pad = (b[o + 2] >> 1) & 1;
    if (ver === 1 || layer !== 1 || bri === 0 || bri === 15 || sri === 3) { o++; continue; } // Layer III only
    const kbps = (ver === 3 ? BR1 : BR2)[bri], sr = SR[ver][sri];
    const len = ver === 3 ? Math.floor(144000 * kbps / sr) + pad : Math.floor(72000 * kbps / sr) + pad;
    if (len < 4 || o + len > b.length) break;
    if (!rate) { rate = sr; spf = ver === 3 ? 1152 : 576; channels = ((b[o + 3] >> 6) & 3) === 3 ? 1 : 2; }
    maxKbps = Math.max(maxKbps, kbps);
    frames.push({ off: o, len });
    o += len;
  }
  if (!frames.length) throw new Error("The voice file isn't an MP3");
  return { frames, rate, spf, channels, maxKbps };
}

// ---------- the joiner ----------
export function joinVoice(video: Uint8Array, mp3: Uint8Array): Uint8Array {
  const top = readBoxes(video, 0, video.length);
  const ftyp = find(top, "ftyp"), moov = find(top, "moov");
  const mdats = top.filter((x) => x.type === "mdat");
  if (!moov || !mdats.length) throw new Error("Video file layout not supported");
  if (find(top, "moof")) throw new Error("Fragmented video not supported");

  const moovKids = kids(video, moov);
  const mvhd = find(moovKids, "mvhd")!;
  const mvVer = video[mvhd.start + 8];
  const movieScale = u32(video, mvhd.start + (mvVer ? 28 : 20));

  // Keep only the video track(s)
  const traks = moovKids.filter((x) => x.type === "trak");
  const isVideo = (t: Box) => {
    const mdia = find(kids(video, t), "mdia"); if (!mdia) return false;
    const hdlr = find(kids(video, mdia), "hdlr"); return !!hdlr && str4(video, hdlr.start + 16) === "vide";
  };
  const vtraks = traks.filter(isVideo);
  if (!vtraks.length) throw new Error("No picture track in the video");

  // Video length (seconds) from mvhd
  const movieDur = mvVer ? u64(video, mvhd.start + 32) : u32(video, mvhd.start + 24);
  const videoSecs = movieDur / movieScale;

  // Audio sample table (cut voice that runs past the video's end)
  const a = mp3Frames(mp3);
  const maxFrames = Math.max(1, Math.floor(videoSecs * a.rate / a.spf));
  const frames = a.frames.slice(0, maxFrames);
  const audioData = cat(...frames.map((f) => mp3.subarray(f.off, f.off + f.len)));
  const audioDur = frames.length * a.spf; // in audio timescale (= sample rate)

  // Copy all of the old media data as-is; the video's chunk offsets just shift.
  const mediaFrom = Math.min(...mdats.map((m) => m.start));
  const mediaTo = Math.max(...mdats.map((m) => m.start + m.size));
  const oldMedia = video.subarray(mediaFrom, mediaTo);

  const build = (moovLen: number) => {
    const ftypBytes = ftyp ? video.subarray(ftyp.start, ftyp.start + ftyp.size) : new Uint8Array(0);
    const newMediaStart = ftypBytes.length + moovLen;
    const delta = newMediaStart - mediaFrom;
    const audioChunkOff = newMediaStart + oldMedia.length + 8; // after a new mdat header
    // video traks with patched offsets
    const vt = vtraks.map((t) => patchOffsets(video.slice(t.start, t.start + t.size), delta));
    const at = audioTrak(frames.map((f) => f.len), a, audioChunkOff, audioDur, Math.round(audioDur / a.rate * movieScale), nextId(video, vtraks));
    // other moov children (udta, meta, iods) kept; old traks dropped
    const others = moovKids.filter((x) => x.type !== "trak" && x.type !== "mvhd").map((x) => video.subarray(x.start, x.start + x.size));
    const mvhdBytes = video.slice(mvhd.start, mvhd.start + mvhd.size);
    // next_track_ID is the last 4 bytes of mvhd
    const nid = nextId(video, vtraks) + 1;
    mvhdBytes.set(new W().u32(nid).done(), mvhdBytes.length - 4);
    const moovBytes = box("moov", mvhdBytes, ...vt, at, ...others);
    return { ftypBytes, moovBytes };
  };
  // Two passes: the moov size decides where the media lands.
  let { moovBytes } = build(0);
  const second = build(moovBytes.length);
  if (second.moovBytes.length !== moovBytes.length) throw new Error("Layout changed while joining");
  const audioMdat = box("mdat", audioData);
  return cat(second.ftypBytes, second.moovBytes, oldMedia, audioMdat);
}

function nextId(v: Uint8Array, vtraks: Box[]) {
  let max = 1;
  for (const t of vtraks) {
    const tkhd = find(kids(v, t), "tkhd")!;
    const ver = v[tkhd.start + 8];
    max = Math.max(max, u32(v, tkhd.start + (ver ? 28 : 20)));
  }
  return max + 1;
}

// Walk a trak box and add `delta` to every stco/co64 chunk offset.
function patchOffsets(t: Uint8Array, delta: number): Uint8Array {
  const walk = (from: number, to: number) => {
    for (const bx of readBoxes(t, from, to)) {
      if (["trak", "mdia", "minf", "stbl", "edts"].includes(bx.type)) walk(bx.start + bx.hdr, bx.start + bx.size);
      else if (bx.type === "stco") {
        const n = u32(t, bx.start + 12);
        for (let i = 0; i < n; i++) {
          const p = bx.start + 16 + i * 4;
          const v = u32(t, p) + delta;
          if (v > 0xffffffff) throw new Error("Video too large");
          t.set(new W().u32(v).done(), p);
        }
      } else if (bx.type === "co64") {
        const n = u32(t, bx.start + 12);
        for (let i = 0; i < n; i++) {
          const p = bx.start + 16 + i * 8;
          const v = u64(t, p) + delta;
          t.set(new W().u32(Math.floor(v / 4294967296)).u32(v >>> 0).done(), p);
        }
      }
    }
  };
  walk(0, t.length);
  return t;
}

function audioTrak(sizes: number[], a: { rate: number; spf: number; channels: number; maxKbps: number }, chunkOff: number, mediaDur: number, movieDur: number, id: number) {
  const tkhd = full("tkhd", 0, 3, new W().u32(0).u32(0).u32(id).u32(0).u32(movieDur).u32(0).u32(0)
    .u16(0).u16(0).u16(0x0100).u16(0)
    .u32(0x00010000).u32(0).u32(0).u32(0).u32(0x00010000).u32(0).u32(0).u32(0).u32(0x40000000)
    .u32(0).u32(0).done());
  const mdhd = full("mdhd", 0, 0, new W().u32(0).u32(0).u32(a.rate).u32(mediaDur).u16(0x55c4).u16(0).done());
  const hdlr = full("hdlr", 0, 0, new W().u32(0).s("soun").u32(0).u32(0).u32(0).s("SoundHandler").u8(0).done());
  const smhd = full("smhd", 0, 0, new W().u16(0).u16(0).done());
  const dref = full("dref", 0, 0, new W().u32(1).bytes(full("url ", 0, 1, new Uint8Array(0))).done());
  const dinf = box("dinf", dref);
  // MP3 inside MP4: objectTypeIndication 0x6B
  const bitrate = a.maxKbps * 1000;
  const dcd = new W().u8(0x6b).u8(0x15).u24(0).u32(bitrate).u32(bitrate).done();
  const esDesc = new W().u16(0).u8(0)
    .u8(0x04).u8(dcd.length).bytes(dcd)
    .u8(0x06).u8(1).u8(0x02).done();
  const esds = full("esds", 0, 0, new W().u8(0x03).u8(esDesc.length).bytes(esDesc).done());
  const mp4a = box("mp4a", new W().u32(0).u16(0).u16(1).u32(0).u32(0).u16(a.channels).u16(16).u16(0).u16(0).u32(a.rate * 65536).done(), esds);
  const stsd = full("stsd", 0, 0, cat(new W().u32(1).done(), mp4a));
  const stts = full("stts", 0, 0, new W().u32(1).u32(sizes.length).u32(a.spf).done());
  const stsc = full("stsc", 0, 0, new W().u32(1).u32(1).u32(sizes.length).u32(1).done());
  const szw = new W().u32(0).u32(sizes.length); for (const s of sizes) szw.u32(s);
  const stsz = full("stsz", 0, 0, szw.done());
  const stco = full("stco", 0, 0, new W().u32(1).u32(chunkOff).done());
  const stbl = box("stbl", stsd, stts, stsc, stsz, stco);
  const minf = box("minf", smhd, dinf, stbl);
  const mdia = box("mdia", mdhd, hdlr, minf);
  return box("trak", tkhd, mdia);
}

