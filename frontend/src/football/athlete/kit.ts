import * as THREE from "three";
import { FACE_V0, FACE_V1, SHIRT_V, type Region } from "./body";
import { BOOT_COLOURS, HAIR_COLOURS, SKIN_TONES } from "./palette";
export { BOOT_COLOURS, HAIR_COLOURS, SKIN_TONES };

/**
 * One kit description shared by 3D and 2D (research prototype).
 *
 * The server already picks contrasting kits (CIEDE2000, backend/app/domain/kits.py). This
 * spec is what a renderer needs from that choice: colours, pattern and the shirt number.
 * 3D: a 256 px shirt texture per player (pattern + numbers) and vertex colours for the
 * rest. 2D: the same `regionPalette` recolours one mask-baked sprite atlas (sprites lab),
 * so there is never an atlas per team.
 */
export type Pattern = "plain" | "hoops" | "stripes" | "sash" | "halves";
export type KitSpec = { primary: string; secondary: string; pattern: Pattern; shorts: string; socks: string; number: number; numberColor: string };
export type Cosmetic = { skin: string; hair: string; hairStyle: number; boots: string; build: number };


export const KIT_HOME: KitSpec = { primary: "#d81f26", secondary: "#111111", pattern: "stripes", shorts: "#111111", socks: "#111111", number: 10, numberColor: "#ffffff" };
export const KIT_AWAY: KitSpec = { primary: "#f2f2f2", secondary: "#1d3f8f", pattern: "sash", shorts: "#1d3f8f", socks: "#f2f2f2", number: 9, numberColor: "#1d3f8f" };
export const KIT_KEEPER: KitSpec = { primary: "#2ecc71", secondary: "#0b5d2a", pattern: "halves", shorts: "#0b5d2a", socks: "#2ecc71", number: 1, numberColor: "#0b3d1c" };

/** Deterministic cosmetic look from an id hash (never from name or nationality). */
export function cosmeticFor(hash: number): Cosmetic {
  return {
    skin: SKIN_TONES[hash % SKIN_TONES.length],
    hair: HAIR_COLOURS[(hash >>> 3) % HAIR_COLOURS.length],
    hairStyle: (hash >>> 7) % 5,
    boots: BOOT_COLOURS[(hash >>> 11) % BOOT_COLOURS.length],
    build: ((hash >>> 13) % 100) / 100,
  };
}

export function regionPalette(kit: KitSpec, look: Cosmetic, keeper: boolean): Record<Region, string> {
  return {
    skin: look.skin, shirt: "#ffffff", trim: kit.secondary, shorts: kit.shorts, shortsTrim: kit.secondary,
    socks: kit.socks, sockTrim: kit.secondary, boots: look.boots, sole: look.boots === "#f4f4f4" ? "#202020" : "#e8e8e8",
    hair: look.hair, eye: "#17110d", brow: look.hair, lips: shadeHex(look.skin, -0.25), gloves: keeper ? "#f4f4f4" : look.skin,
  };
}

export function shadeHex(hex: string, amount: number): string {
  const c = new THREE.Color(hex);
  if (amount < 0) c.multiplyScalar(1 + amount); else c.lerp(new THREE.Color(1, 1, 1), amount);
  return `#${c.getHexString()}`;
}

/**
 * Shirt texture: u wraps the torso (back centre = 0.5), v from waist (0) to collar (0.93).
 * The top strip (v > 0.95) is white: every non-shirt vertex samples it and keeps its vertex colour.
 */
export function shirtCanvas(kit: KitSpec, size = 256, look?: Cosmetic): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const H = size, Wd = size;
  // canvas y grows downwards; texture v grows upwards (flipY)
  g.fillStyle = kit.primary; g.fillRect(0, 0, Wd, H);
  g.fillStyle = kit.secondary;
  // shirt coordinates: sv in [0, 1] covers the torso (texture v in [0, SHIRT_V])
  const vy = (sv: number) => H * (1 - sv * SHIRT_V / 0.93);
  switch (kit.pattern) {
    case "hoops": for (let i = 0; i < 7; i += 2) g.fillRect(0, vy((i + 1) / 7.5 * 0.93), Wd, H * SHIRT_V / 7.5); break;
    case "stripes": { const n = 12; for (let i = 0; i < n; i += 2) g.fillRect((i + 0.5) * Wd / n, 0, Wd / n, H); break; }
    case "halves": g.fillRect(Wd * 0.25, 0, Wd * 0.5, H); break;   // u 0.25..0.75 = the back half; front is primary
    case "sash": {
      // a diagonal band across the front (front is around u = 0 / 1)
      g.save(); g.beginPath();
      for (const off of [0, Wd]) {
        g.moveTo(off - Wd * 0.2, vy(0.0)); g.lineTo(off - Wd * 0.06, vy(0.0)); g.lineTo(off + Wd * 0.2, vy(0.93)); g.lineTo(off + Wd * 0.06, vy(0.93)); g.closePath();
      }
      g.fill(); g.restore(); break;
    }
    default: break;
  }
  // subtle fabric shading: side seams darker, mesh texture noise
  const grad = g.createLinearGradient(0, 0, Wd, 0);
  grad.addColorStop(0, "rgba(0,0,0,0)"); grad.addColorStop(0.25, "rgba(0,0,0,0.10)"); grad.addColorStop(0.5, "rgba(0,0,0,0)"); grad.addColorStop(0.75, "rgba(0,0,0,0.10)"); grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad; g.fillRect(0, 0, Wd, H);
  for (let y = 0; y < H; y += 2) { g.fillStyle = y % 4 === 0 ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.025)"; g.fillRect(0, y, Wd, 1); }
  // side panels and shoulder seams (a modern cut): darker side bands, lighter shoulder yoke
  for (const u of [0.25, 0.75]) { const band = g.createLinearGradient(Wd * (u - 0.06), 0, Wd * (u + 0.06), 0); band.addColorStop(0, "rgba(0,0,0,0)"); band.addColorStop(0.5, "rgba(0,0,0,0.12)"); band.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = band; g.fillRect(Wd * (u - 0.06), vy(0.9), Wd * 0.12, H); }
  // back number (big) and front number (small, on the left chest)
  const numberFont = (px: number) => `800 ${px}px "Arial Narrow", "Roboto Condensed", Arial, sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = numberFont(H * 0.3);
  g.lineWidth = H * 0.012; g.strokeStyle = kit.primary === kit.numberColor ? kit.secondary : shadeHex(kit.numberColor, kit.numberColor === "#ffffff" ? -0.6 : 0.6);
  // The shirt's UV runs right-to-left over the body (seen from outside), so both numbers are
  // drawn mirrored to read correctly on the 3D model (V8 fix: "10" used to read "01").
  g.save(); g.translate(Wd * 0.5, 0); g.scale(-0.78, 1);
  g.strokeText(String(kit.number), 0, vy(0.6));
  g.fillStyle = kit.numberColor; g.fillText(String(kit.number), 0, vy(0.6));
  g.restore();
  g.font = numberFont(H * 0.075); g.fillStyle = kit.numberColor;
  g.save(); g.translate(Wd * 0.92, 0); g.scale(-1, 1); g.fillText(String(kit.number), 0, vy(0.74)); g.restore();
  // crest (fictional shield in the club's colours, never a real badge) on the right chest
  const cx = Wd * 0.085, cy = vy(0.74), cw = H * 0.026, ch = H * 0.032;
  g.beginPath();
  g.moveTo(cx - cw, cy - ch); g.lineTo(cx + cw, cy - ch); g.lineTo(cx + cw, cy + ch * 0.1);
  g.quadraticCurveTo(cx + cw, cy + ch * 0.8, cx, cy + ch); g.quadraticCurveTo(cx - cw, cy + ch * 0.8, cx - cw, cy + ch * 0.1); g.closePath();
  g.fillStyle = kit.secondary; g.fill();
  g.lineWidth = Math.max(1.5, H * 0.004); g.strokeStyle = kit.numberColor; g.stroke();
  g.fillStyle = kit.primary; g.fillRect(cx - cw * 0.55, cy - ch * 0.15, cw * 1.1, ch * 0.3);
  // chest sponsor (fictitious wordmark), centred on the front seam (u = 0 / 1), mirrored like the numbers
  const sponsorInk = kit.primary === kit.numberColor ? kit.secondary : kit.numberColor;
  g.font = `800 ${Math.round(H * 0.06)}px "Arial Narrow", "Roboto Condensed", Arial, sans-serif`;
  g.fillStyle = sponsorInk;
  for (const off of [0, Wd]) { g.save(); g.translate(off, 0); g.scale(-0.62, 1); g.fillText("RESENHA", 0, vy(0.56)); g.restore(); }
  // white band (non-shirt vertices + face patch background)
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, Wd, H * (1 - SHIRT_V) - 1);
  paintFace(g, Wd, H, look);
  return c;
}

/**
 * Face painted as a multiply layer over the skin vertex colour (white = skin unchanged):
 * eye shapes, brows, lip line, nose and cheek shading. Not a likeness of anyone.
 */
function paintFace(g: CanvasRenderingContext2D, W: number, H: number, look?: Cosmetic) {
  const x0 = 0, x1 = W * 0.25, y0 = H * (1 - FACE_V1), y1 = H * (1 - FACE_V0);
  const fx = (f: number) => x0 + (f + 1) / 2 * (x1 - x0);
  const fy = (f: number) => y1 - (f + 1) / 2 * (y1 - y0);
  const sx = (x1 - x0) / 2, sy = (y1 - y0) / 2;
  const brow = look ? shadeHex(look.hair, -0.2) : "#2a1a10";
  g.save();
  g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
  // soft shading: eye sockets, under the nose, cheeks
  const blob = (cx: number, cy: number, rx: number, ry: number, colour: string) => {
    const gr = g.createRadialGradient(fx(cx), fy(cy), 0, fx(cx), fy(cy), Math.max(rx * sx, ry * sy));
    gr.addColorStop(0, colour); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.save(); g.translate(fx(cx), fy(cy)); g.scale(1, (ry * sy) / Math.max(rx * sx, ry * sy)); g.translate(-fx(cx), -fy(cy));
    g.fillStyle = gr; g.beginPath(); g.arc(fx(cx), fy(cy), Math.max(rx * sx, ry * sy), 0, Math.PI * 2); g.fill(); g.restore();
  };
  for (const s of [-1, 1]) blob(s * 0.43, 0.22, 0.26, 0.16, "rgba(150,110,90,0.55)");
  blob(0, -0.12, 0.12, 0.08, "rgba(140,100,80,0.45)");
  // eyes: almond with a dark iris and a light sclera hint
  for (const s of [-1, 1]) {
    g.fillStyle = "#f1ece6";
    g.beginPath(); g.ellipse(fx(s * 0.43), fy(0.22), 0.17 * sx, 0.07 * sy, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#2b1d14";
    g.beginPath(); g.arc(fx(s * 0.41), fy(0.22), 0.075 * sx, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(40,25,18,0.85)"; g.lineWidth = Math.max(1, sy * 0.04);
    g.beginPath(); g.ellipse(fx(s * 0.43), fy(0.22), 0.17 * sx, 0.07 * sy, 0, Math.PI, Math.PI * 2); g.stroke();
    // brows
    g.strokeStyle = brow; g.lineWidth = Math.max(1.5, sy * 0.07); g.lineCap = "round";
    g.beginPath(); g.moveTo(fx(s * 0.22), fy(0.4)); g.quadraticCurveTo(fx(s * 0.45), fy(0.47), fx(s * 0.66), fy(0.38)); g.stroke();
  }
  // nose line and nostrils
  g.strokeStyle = "rgba(120,80,60,0.35)"; g.lineWidth = Math.max(1, sy * 0.03);
  g.beginPath(); g.moveTo(fx(0.06), fy(0.12)); g.lineTo(fx(0.08), fy(-0.08)); g.stroke();
  g.fillStyle = "rgba(90,55,40,0.55)";
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(fx(s * 0.07), fy(-0.13), 0.04 * sx, 0.025 * sy, 0, 0, Math.PI * 2); g.fill(); }
  // mouth: lip tone and the lip line
  g.fillStyle = "rgba(170,95,85,0.55)";
  g.beginPath(); g.ellipse(fx(0), fy(-0.46), 0.2 * sx, 0.07 * sy, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "rgba(70,35,30,0.8)"; g.lineWidth = Math.max(1, sy * 0.035);
  g.beginPath(); g.moveTo(fx(-0.19), fy(-0.45)); g.quadraticCurveTo(fx(0), fy(-0.48), fx(0.19), fy(-0.45)); g.stroke();
  g.restore();
}

/**
 * Surface maps shared by every athlete (same UV layout as the kit texture):
 *  - normal: a fine knit weave on the shirt area, flat on the face patch and the white strip;
 *  - roughness (green): fabric 0.9 on the shirt, 0.55 on the face (skin), 0.62 on the strip that
 *    every other vertex samples (skin, shorts, socks, boots read a little more satin than the shirt).
 */
let surfaceCache: { normal: THREE.CanvasTexture; roughness: THREE.CanvasTexture } | null = null;
export function athleteSurfaceMaps(size = 512): { normal: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  if (surfaceCache) return surfaceCache;
  const shirtTop = Math.round(size * (1 - SHIRT_V));          // canvas row where the shirt area starts
  const normal = document.createElement("canvas"); normal.width = normal.height = size;
  const ng = normal.getContext("2d")!;
  const img = ng.createImageData(size, size);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const i = (y * size + x) * 4;
    let nx = 0, ny = 0;
    if (y >= shirtTop) {
      // knit: alternating small diagonal ribs (2 px), plus a faint vertical rib
      const rib = ((x + (y >> 1)) % 4 < 2 ? 1 : -1) * 0.22;
      nx = rib; ny = ((y % 3) - 1) * 0.12;
    }
    const nz = 1, l = Math.hypot(nx, ny, nz);
    img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ng.putImageData(img, 0, 0);
  const rough = document.createElement("canvas"); rough.width = rough.height = size;
  const rg = rough.getContext("2d")!;
  rg.fillStyle = "rgb(0,158,0)"; rg.fillRect(0, 0, size, size);                     // 0.62: strip (skin, shorts, socks, boots)
  rg.fillStyle = "rgb(0,230,0)"; rg.fillRect(0, shirtTop, size, size - shirtTop);    // 0.9: shirt fabric
  rg.fillStyle = "rgb(0,140,0)";                                                     // 0.55: face patch
  rg.fillRect(0, size * (1 - FACE_V1), size * 0.25, size * (FACE_V1 - FACE_V0));
  const n = new THREE.CanvasTexture(normal); n.wrapS = THREE.RepeatWrapping; n.anisotropy = 4;
  const r = new THREE.CanvasTexture(rough); r.wrapS = THREE.RepeatWrapping;
  surfaceCache = { normal: n, roughness: r };
  return surfaceCache;
}

export function shirtTexture(kit: KitSpec, look?: Cosmetic, size = 512): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(shirtCanvas(kit, size, look));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
