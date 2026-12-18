// Writes assets/icon.png (512×512, the Raycast Store size) with no dependencies.
// The mark (docs/BRAND.md): a coal tile with three ember rows that grow like a streaming answer.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const W = 512, H = 512, SS = 4; // 4×4 supersampling for smooth edges
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const COAL = hex("#16120F"), EMBER = hex("#FF5A1F"), FLAME = hex("#FF8A3D"), SPARK = hex("#FFC24B");

const roundRect = (x, y, x0, y0, x1, y1, r) => {
  const dx = Math.max(x0 + r - x, 0, x - (x1 - r));
  const dy = Math.max(y0 + r - y, 0, y - (y1 - r));
  return x >= x0 && x <= x1 && y >= y0 && y <= y1 && dx * dx + dy * dy <= r * r;
};
// Rows: [top, width, colour]. The last row is shorter: the answer is still arriving.
const ROWS = [[150, 272, EMBER], [232, 212, FLAME], [314, 132, SPARK]];
const ROW_H = 50, LEFT = 120;

function shade(x, y) {
  if (!roundRect(x, y, 16, 16, 496, 496, 112)) return null;
  for (const [top, w, c] of ROWS) if (roundRect(x, y, LEFT, top, LEFT + w, top + ROW_H, ROW_H / 2)) return c;
  // A small cursor block after the last row.
  if (roundRect(x, y, LEFT + 132 + 22, 314, LEFT + 132 + 22 + 28, 314 + ROW_H, 6)) return SPARK.map((v) => Math.round(v * 0.55 + COAL[0] * 0.45));
  return COAL;
}

const px = Buffer.alloc(W * H * 4);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < SS; sy++)
      for (let sx = 0; sx < SS; sx++) {
        const c = shade(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS);
        if (c) (r += c[0]), (g += c[1]), (b += c[2]), (a += 1);
      }
    const i = (y * W + x) * 4;
    if (a) {
      px[i] = Math.round(r / a);
      px[i + 1] = Math.round(g / a);
      px[i + 2] = Math.round(b / a);
    }
    px[i + 3] = Math.round((a / (SS * SS)) * 255);
  }

const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const v of buf) c = table[(c ^ v) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
const raw = Buffer.alloc((W * 4 + 1) * H);
for (let y = 0; y < H; y++) px.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4);
mkdirSync("assets", { recursive: true });
writeFileSync("assets/icon.png", Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
console.log("wrote assets/icon.png");
