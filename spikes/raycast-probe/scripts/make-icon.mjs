// Writes assets/icon.png (512x512) with no dependencies: a placeholder mark for the probe only.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const W = 512, H = 512;
const px = Buffer.alloc(W * H * 4);
const set = (x, y, [r, g, b, a]) => { const i = (y * W + x) * 4; px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = a; };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const r = 96, dx = Math.max(Math.abs(x - 256) - (256 - r - 16), 0), dy = Math.max(Math.abs(y - 256) - (256 - r - 16), 0);
  const inside = dx * dx + dy * dy <= r * r;
  set(x, y, inside ? [24, 24, 27, 255] : [0, 0, 0, 0]);
}
// three "streaming rows" in an ember orange, growing in width
[[150, 300], [230, 240], [310, 170]].forEach(([y, w]) => {
  for (let yy = y; yy < y + 44; yy++) for (let xx = 120; xx < 120 + w; xx++) set(xx, yy, [255, 106, 43, 255]);
});

const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = table[(c ^ v) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
const raw = Buffer.alloc((W * 4 + 1) * H);
for (let y = 0; y < H; y++) px.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4);
mkdirSync("assets", { recursive: true });
writeFileSync("assets/icon.png", Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
console.log("wrote assets/icon.png");
