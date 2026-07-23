// Tileset + prop renderer authored to match the supplied pixel-art asset
// sheets: cool stone-brick walls with arched wooden doors and barred
// windows, warm wooden crates / barrels / fences, dirt-cobble floors with
// moss flecks, animated torches and campfires, and glowing crystal clusters.
// Tiles are rasterised once per palette into offscreen canvases and then
// stamped with createPattern so rooms stay cheap at 60 FPS.

export type FeatureKind =
  | "torch" | "door" | "bars" | "crate" | "crateStack" | "barrel" | "barrelRow"
  | "fenceH" | "fencePost" | "statue" | "vine" | "crystal" | "campfire"
  | "bridge" | "river" | "hazardFry" | "hazardDrip" | "hazardPulse" | "mushroom" | "flower";

export interface Feature { kind: FeatureKind; x: number; y: number; seed: number; }

export interface Palette {
  key: string;
  brick: string; brickHi: string; brickSh: string; mortar: string;
  floor: string; floorAlt: string; floorLine: string; moss: string;
  wood: string; woodHi: string; woodSh: string;
  accent: string; glow: string; ambient: string;
  floorStyle: "dirt" | "flag" | "tile" | "mosaic" | "grease";
}

export const PALETTES: Record<string, Palette> = {
  tutorial: { key: "tutorial", brick: "#6f7d6a", brickHi: "#9aa888", brickSh: "#3f4a39", mortar: "#2c3527", floor: "#c2773f", floorAlt: "#a85f30", floorLine: "#7a3f22", moss: "#7bbf4c", wood: "#9a5a30", woodHi: "#c47b41", woodSh: "#5e3419", accent: "#b7e88a", glow: "#ffe39a", ambient: "rgba(150,210,120,.10)", floorStyle: "dirt" },
  d0: { key: "d0", brick: "#5d6b54", brickHi: "#86966f", brickSh: "#333d2c", mortar: "#222a1d", floor: "#b9703a", floorAlt: "#9c5a2d", floorLine: "#6e3a1f", moss: "#6fb246", wood: "#8a5028", woodHi: "#b56e38", woodSh: "#532f15", accent: "#9bd35f", glow: "#ffd98a", ambient: "rgba(120,190,90,.10)", floorStyle: "dirt" },
  d1: { key: "d1", brick: "#7a7363", brickHi: "#a59c86", brickSh: "#443f33", mortar: "#2c2820", floor: "#6d6657", floorAlt: "#585244", floorLine: "#3a352b", moss: "#7f8b54", wood: "#7a5a36", woodHi: "#a07a48", woodSh: "#473318", accent: "#d8c07a", glow: "#ffe2a0", ambient: "rgba(200,180,110,.07)", floorStyle: "flag" },
  d2: { key: "d2", brick: "#3f6a6c", brickHi: "#6fa3a2", brickSh: "#213e40", mortar: "#14282a", floor: "#1d4a52", floorAlt: "#163a42", floorLine: "#0d2429", moss: "#5ed1ae", wood: "#5a4632", woodHi: "#7d6244", woodSh: "#322517", accent: "#7ff6d0", glow: "#9af0ff", ambient: "rgba(80,210,190,.10)", floorStyle: "tile" },
  d3: { key: "d3", brick: "#6a5176", brickHi: "#9a7ba6", brickSh: "#3a2c43", mortar: "#241a2c", floor: "#43344e", floorAlt: "#352840", floorLine: "#211829", moss: "#cc8ed7", wood: "#6a4a55", woodHi: "#8d6675", woodSh: "#3c2830", accent: "#f2a8e8", glow: "#ffc6f2", ambient: "rgba(210,130,210,.10)", floorStyle: "mosaic" },
  d4: { key: "d4", brick: "#5a3340", brickHi: "#8a5060", brickSh: "#2e1820", mortar: "#1c0e14", floor: "#2c1f28", floorAlt: "#221620", floorLine: "#140b10", moss: "#d74b57", wood: "#5a3320", woodHi: "#7d4a2e", woodSh: "#2e1810", accent: "#ff7566", glow: "#ff9a5a", ambient: "rgba(230,70,70,.10)", floorStyle: "grease" },
};

export function paletteFor(dungeon: number, tutorial: boolean): Palette {
  if (tutorial) return PALETTES.tutorial;
  return PALETTES[`d${dungeon}`] ?? PALETTES.d0;
}

const floorCache = new Map<string, HTMLCanvasElement>();
const wallCache = new Map<string, HTMLCanvasElement>();

function makeFloor(pal: Palette): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = 64; c.height = 64;
  const g = c.getContext("2d")!; g.imageSmoothingEnabled = false;
  g.fillStyle = pal.floor; g.fillRect(0, 0, 64, 64);
  // Irregular cobble / flag cells.
  const cells = [[4, 4, 18, 14], [26, 3, 16, 16], [46, 5, 15, 13], [3, 22, 14, 16], [21, 22, 20, 14], [45, 21, 16, 17], [5, 42, 17, 16], [26, 40, 15, 18], [45, 42, 16, 15]];
  for (const [x, y, w, h] of cells) {
    g.fillStyle = pal.floorAlt; g.fillRect(x, y, w, h);
    g.fillStyle = pal.floorLine; g.fillRect(x, y + h - 1, w, 1); g.fillRect(x + w - 1, y, 1, h);
    g.fillStyle = pal.floor; g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, h);
  }
  if (pal.floorStyle === "flag") { g.fillStyle = pal.floorLine; g.fillRect(10, 12, 9, 1); g.fillRect(38, 30, 1, 8); g.fillRect(20, 48, 7, 1); }
  if (pal.floorStyle === "tile") { g.fillStyle = pal.moss; for (let i = 0; i < 64; i += 16) { g.fillRect(i + 6, 2, 1, 1); g.fillRect(i + 2, 34, 1, 1); } g.globalAlpha = 0.18; g.fillStyle = "#bff3ff"; g.fillRect(0, 30, 64, 1); g.fillRect(0, 62, 64, 1); g.globalAlpha = 1; }
  if (pal.floorStyle === "mosaic") { g.fillStyle = pal.moss; g.globalAlpha = 0.5; for (let i = 0; i < 8; i += 1) g.fillRect((i * 17) % 60, (i * 23) % 60, 2, 2); g.globalAlpha = 1; }
  if (pal.floorStyle === "grease") { g.fillStyle = "#3a2a18"; g.globalAlpha = 0.4; g.fillRect(8, 10, 14, 8); g.fillRect(36, 38, 18, 10); g.globalAlpha = 0.25; g.fillStyle = "#e0b24a"; g.fillRect(10, 12, 6, 2); g.fillRect(40, 40, 8, 2); g.globalAlpha = 1; }
  // Moss / grass flecks scattered across every floor for life.
  g.fillStyle = pal.moss;
  const flecks = [[6, 8], [30, 5], [52, 10], [12, 28], [40, 26], [58, 30], [8, 50], [34, 54], [50, 48], [22, 14], [44, 58]];
  for (const [x, y] of flecks) { g.fillRect(x, y, 2, 1); g.fillRect(x + 1, y + 1, 1, 1); }
  return c;
}

function makeWall(pal: Palette): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = 16; c.height = 16;
  const g = c.getContext("2d")!; g.imageSmoothingEnabled = false;
  g.fillStyle = pal.mortar; g.fillRect(0, 0, 16, 16);
  const rows = [[0, 0, 7], [0, 8, 7], [8, 0, 7], [8, 8, 7], [-4, 4, 7], [4, 4, 7], [12, 4, 7]];
  for (const [x, y] of rows) {
    g.fillStyle = pal.brick; g.fillRect(x, y, 7, 3);
    g.fillStyle = pal.brickHi; g.fillRect(x, y, 7, 1);
    g.fillStyle = pal.brickSh; g.fillRect(x, y + 2, 7, 1);
  }
  return c;
}

function pattern(ctx: CanvasRenderingContext2D, tile: HTMLCanvasElement) {
  const p = ctx.createPattern(tile, "repeat")!; return p;
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

// ---- Props, drawn with rect art so torches / campfires can animate. ----

export function drawCrate(ctx: CanvasRenderingContext2D, x: number, y: number, pal: Palette, big = false) {
  const s = big ? 14 : 11;
  px(ctx, x - s / 2, y - s, s, s, pal.woodSh);
  px(ctx, x - s / 2 + 1, y - s + 1, s - 2, s - 2, pal.wood);
  px(ctx, x - s / 2 + 1, y - s + 1, s - 2, 1, pal.woodHi);
  px(ctx, x - s / 2 + 1, y - 2, s - 2, 1, pal.woodSh);
  px(ctx, x - 1, y - s + 2, 1, s - 3, pal.woodSh); px(ctx, x - s / 2 + 2, y - s / 2 - 1, s - 4, 1, pal.woodSh);
}

export function drawBarrel(ctx: CanvasRenderingContext2D, x: number, y: number, pal: Palette) {
  px(ctx, x - 5, y - 12, 10, 12, pal.woodSh);
  px(ctx, x - 4, y - 13, 8, 13, pal.wood);
  px(ctx, x - 3, y - 12, 1, 11, pal.woodHi); px(ctx, x, y - 12, 1, 11, pal.woodSh); px(ctx, x + 2, y - 12, 1, 11, pal.woodHi);
  px(ctx, x - 5, y - 10, 10, 2, "#9aa0a6"); px(ctx, x - 5, y - 4, 10, 2, "#9aa0a6");
  px(ctx, x - 4, y - 13, 8, 1, pal.woodSh);
}

export function drawFenceH(ctx: CanvasRenderingContext2D, x: number, y: number, pal: Palette, len = 3) {
  for (let i = 0; i < len; i += 1) {
    const fx = x + i * 12;
    px(ctx, fx, y - 9, 11, 3, pal.wood); px(ctx, fx, y - 9, 11, 1, pal.woodHi); px(ctx, fx, y - 7, 11, 1, pal.woodSh);
    px(ctx, fx, y - 4, 11, 3, pal.wood); px(ctx, fx, y - 4, 11, 1, pal.woodHi); px(ctx, fx, y - 2, 11, 1, pal.woodSh);
    px(ctx, fx + 1, y - 11, 2, 12, pal.woodSh); px(ctx, fx + 1, y - 11, 1, 12, pal.wood);
  }
}

export function drawStatue(ctx: CanvasRenderingContext2D, x: number, y: number, pal: Palette) {
  px(ctx, x - 6, y - 2, 12, 4, pal.brickSh);
  px(ctx, x - 4, y - 16, 8, 14, pal.brick); px(ctx, x - 4, y - 16, 8, 1, pal.brickHi); px(ctx, x + 2, y - 15, 2, 13, pal.brickSh);
  px(ctx, x - 5, y - 22, 10, 7, pal.brick); px(ctx, x - 5, y - 22, 10, 1, pal.brickHi);
  px(ctx, x - 2, y - 19, 1, 1, pal.mortar); px(ctx, x + 2, y - 19, 1, 1, pal.mortar);
}

export function drawVine(ctx: CanvasRenderingContext2D, x: number, y: number, pal: Palette, time: number) {
  const sway = Math.sin(time * 1.5 + x) * 1;
  px(ctx, x + sway, y, 2, 18, "#2f6a3a");
  for (let i = 0; i < 4; i += 1) { const ly = y + 3 + i * 4; const lx = (i % 2 ? 2 : -3) + sway; px(ctx, x + lx, ly, 3, 2, pal.moss); }
}

export function drawCrystal(ctx: CanvasRenderingContext2D, x: number, y: number, pal: Palette, time: number) {
  const pulse = 0.5 + Math.sin(time * 3 + x) * 0.3;
  ctx.globalAlpha = 0.25 + pulse * 0.25; px(ctx, x - 9, y - 16, 18, 20, pal.glow); ctx.globalAlpha = 1;
  px(ctx, x - 3, y - 14, 6, 14, pal.accent); px(ctx, x - 6, y - 9, 4, 9, pal.accent); px(ctx, x + 3, y - 11, 4, 11, pal.accent);
  px(ctx, x - 2, y - 12, 1, 8, "#ffffff"); px(ctx, x + 4, y - 9, 1, 6, "#ffffff");
}

export function drawMushroom(ctx: CanvasRenderingContext2D, x: number, y: number) {
  px(ctx, x - 1, y - 3, 2, 4, "#efe4c4"); px(ctx, x - 3, y - 6, 6, 3, "#d9453f"); px(ctx, x - 2, y - 5, 1, 1, "#fff"); px(ctx, x + 1, y - 5, 1, 1, "#fff");
}

export function drawFlower(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  px(ctx, x, y - 4, 1, 4, "#3f8f3f"); px(ctx, x - 1, y - 6, 3, 3, color); px(ctx, x, y - 5, 1, 1, "#ffe98a");
}

export function drawTorch(ctx: CanvasRenderingContext2D, x: number, y: number, pal: Palette, time: number) {
  // Wall bracket + animated flame (matches the torch sprite sheet's flicker).
  px(ctx, x - 1, y, 2, 5, "#3a2a1c"); px(ctx, x - 3, y + 4, 6, 2, "#2a1d12");
  const f = 3 + Math.floor((Math.sin(time * 22 + x) + Math.sin(time * 13 + x * 0.7)) * 1 + 1);
  px(ctx, x - 2, y - f, 4, f, "#ff9a3a"); px(ctx, x - 1, y - f - 1, 2, f, "#ffd35a"); px(ctx, x, y - f + 1, 1, f - 2, pal.glow);
}

export function drawCampfire(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
  px(ctx, x - 7, y - 1, 14, 3, "#3a2414"); px(ctx, x - 6, y - 3, 4, 2, "#5a3a1e"); px(ctx, x + 2, y - 3, 4, 2, "#5a3a1e");
  const f = 6 + Math.floor(Math.sin(time * 16 + x) * 2 + 2);
  px(ctx, x - 4, y - 3 - f, 8, f, "#ff7a2a"); px(ctx, x - 2, y - 2 - f, 4, f, "#ffb24a"); px(ctx, x - 1, y - 1 - f, 2, f - 1, "#fff0a0");
  ctx.globalAlpha = 0.4; px(ctx, x - 10, y - 2, 20, 4, "#ff9a3a"); ctx.globalAlpha = 1;
}

export function drawBridge(ctx: CanvasRenderingContext2D, x: number, y: number, pal: Palette) {
  px(ctx, x, y - 2, 26, 6, pal.woodSh); px(ctx, x + 1, y - 1, 24, 4, pal.wood);
  for (let i = 0; i < 4; i += 1) px(ctx, x + 2 + i * 6, y - 1, 1, 4, pal.woodSh);
  px(ctx, x, y - 3, 26, 1, pal.woodHi);
}

export function drawRiver(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, time: number, pal: Palette) {
  px(ctx, x, y, w, 8, "#1c4f6e"); px(ctx, x, y, w, 1, "#2f7298"); px(ctx, x, y + 7, w, 1, "#0f3346");
  ctx.globalAlpha = 0.55; px(ctx, x + ((time * 18) % 16), y + 2, 6, 1, pal.glow); px(ctx, x + ((time * 14 + 40) % w), y + 5, 5, 1, pal.glow); ctx.globalAlpha = 1;
}

export function drawHazard(ctx: CanvasRenderingContext2D, kind: FeatureKind, x: number, y: number, time: number, pal: Palette) {
  const phase = (Math.sin(time * 4 + x) + 1) / 2;
  if (kind === "hazardFry") {
    px(ctx, x - 12, y - 3, 24, 8, "#3a2414"); px(ctx, x - 11, y - 2, 22, 6, "#5a3a1e");
    ctx.globalAlpha = 0.4 + phase * 0.4; px(ctx, x - 10, y - 1, 20, 4, "#ff7a2a"); ctx.globalAlpha = 1;
    px(ctx, x - 8, y - 6, 2, 4, "#ffd44b"); px(ctx, x - 2, y - 7, 2, 5, "#ffd44b"); px(ctx, x + 5, y - 6, 2, 4, "#ffd44b");
  } else if (kind === "hazardDrip") {
    ctx.globalAlpha = 0.35 + phase * 0.3; px(ctx, x - 8, y - 2, 16, 6, "#2f7298"); ctx.globalAlpha = 1;
    const dy = (time * 30 + x) % 14; px(ctx, x, y - 12 + dy, 1, 3, pal.glow);
  } else {
    const r = 6 + phase * 10; ctx.globalAlpha = (1 - phase) * 0.5; ctx.strokeStyle = pal.accent; ctx.lineWidth = 1; ctx.strokeRect(x - r, y - r / 2, r * 2, r); ctx.globalAlpha = 1;
    px(ctx, x - 2, y - 4, 4, 6, pal.accent);
  }
}

// ---- Wall features: arched doors and barred windows in stone. ----

function drawDoor(ctx: CanvasRenderingContext2D, x: number, y: number, pal: Palette) {
  px(ctx, x - 8, y - 14, 16, 16, pal.mortar);
  px(ctx, x - 6, y - 12, 12, 14, "#120a0c");
  px(ctx, x - 6, y - 12, 12, 4, pal.brick); // arch top
  px(ctx, x - 5, y - 8, 10, 10, pal.wood);
  px(ctx, x - 5, y - 8, 1, 10, pal.woodHi); px(ctx, x - 1, y - 8, 1, 10, pal.woodSh); px(ctx, x + 3, y - 8, 1, 10, pal.woodSh);
  px(ctx, x + 2, y - 3, 2, 2, "#d8b24a"); // handle
}

function drawBars(ctx: CanvasRenderingContext2D, x: number, y: number, pal: Palette) {
  px(ctx, x - 7, y - 11, 14, 12, "#0b1418");
  px(ctx, x - 7, y - 11, 14, 2, pal.brick); px(ctx, x - 7, y - 1, 14, 2, pal.brick);
  for (let i = 0; i < 4; i += 1) px(ctx, x - 5 + i * 3, y - 9, 1, 8, "#9aa0a6");
  ctx.globalAlpha = 0.5; px(ctx, x - 6, y - 8, 4, 3, pal.glow); ctx.globalAlpha = 1;
}

// ---- Room composition ----

function mulberry(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let v = Math.imul(seed ^ (seed >>> 15), 1 | seed); v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v; return ((v ^ (v >>> 14)) >>> 0) / 4294967296; };
}

const ROOM = { left: 28, right: 452, top: 35, bottom: 244 };
const LANE_TOP = 70, LANE_BOT = 200; // keep a clear central corridor for combat

function inLane(y: number) { return y > LANE_TOP && y < LANE_BOT; }

export function makeRoomFeatures(dungeon: number, tutorial: boolean, room: number, seed: number, roomType: string): Feature[] {
  const rng = mulberry(seed * 31 + room * 977 + (tutorial ? 9991 : dungeon * 53) + roomType.length * 7);
  const out: Feature[] = [];
  // Wall torches along top + bottom borders.
  for (let x = 60; x < 440; x += 64 + Math.floor(rng() * 24)) { out.push({ kind: "torch", x, y: 30, seed: rng() }); out.push({ kind: "torch", x: x + 18, y: 246, seed: rng() }); }
  // Wall doors + barred windows on the top border.
  for (let x = 110; x < 420; x += 130 + Math.floor(rng() * 60)) out.push({ kind: rng() < 0.5 ? "door" : "bars", x, y: 32, seed: rng() });

  const pick = <T,>(arr: T[]) => arr[Math.floor(rng() * arr.length)];
  const topY = () => 50 + Math.floor(rng() * 16);
  const botY = () => 210 + Math.floor(rng() * 22);
  const midAvoid = (x: number) => x > 60 && x < 430;

  // A river + bridge landmark in some rooms (never the boss room).
  if (!tutorial && roomType !== "Boss room" && roomType !== "Shop" && rng() < 0.4) {
    const ry = rng() < 0.5 ? 56 : 214;
    out.push({ kind: "river", x: ROOM.left + 8, y: ry, seed: rng() });
    out.push({ kind: "bridge", x: 180 + Math.floor(rng() * 120), y: ry + 3, seed: rng() });
  }

  // Handcrafted-feeling landmark clusters, two to four per room.
  const clusters = 2 + Math.floor(rng() * 3);
  for (let c = 0; c < clusters; c += 1) {
    const top = rng() < 0.5;
    const y = top ? topY() : botY();
    const x = 60 + Math.floor(rng() * 340);
    if (inLane(y)) continue;
    const template = Math.floor(rng() * 7);
    if (template === 0) { out.push({ kind: "crateStack", x, y, seed: rng() }); out.push({ kind: "crate", x: x + 16, y: y + 2, seed: rng() }); }
    else if (template === 1) { out.push({ kind: "barrelRow", x, y, seed: rng() }); }
    else if (template === 2) { out.push({ kind: "fenceH", x, y, seed: rng() }); if (rng() < 0.5) out.push({ kind: "fencePost", x: x + 38, y, seed: rng() }); }
    else if (template === 3) { out.push({ kind: "statue", x, y: y + 4, seed: rng() }); if (rng() < 0.6) out.push({ kind: "statue", x: x + 26, y: y + 4, seed: rng() }); }
    else if (template === 4) { out.push({ kind: "vine", x, y: top ? 36 : 220, seed: rng() }); out.push({ kind: "vine", x: x + 14, y: top ? 36 : 220, seed: rng() }); out.push({ kind: "vine", x: x + 28, y: top ? 36 : 220, seed: rng() }); }
    else if (template === 5) { out.push({ kind: "campfire", x, y, seed: rng() }); out.push({ kind: "crate", x: x - 16, y: y + 2, seed: rng() }); out.push({ kind: "barrel", x: x + 16, y: y + 2, seed: rng() }); }
    else {
      if (tutorial || dungeon === 0) { for (let i = 0; i < 3; i += 1) out.push({ kind: pick(["flower", "mushroom", "flower"] as FeatureKind[]), x: x + i * 8, y: y + (i % 2) * 3, seed: rng() }); }
      else if (dungeon === 3) out.push({ kind: "crystal", x, y: y + 2, seed: rng() });
      else out.push({ kind: "crate", x, y, seed: rng() });
    }
  }

  // Dungeon signature ambient props sprinkled in safe spots.
  const ambientCount = 4 + Math.floor(rng() * 4);
  for (let i = 0; i < ambientCount; i += 1) {
    const x = 44 + Math.floor(rng() * 392); const y = rng() < 0.5 ? topY() : botY();
    if (inLane(y)) continue;
    if (tutorial || dungeon === 0) out.push({ kind: pick(["flower", "mushroom", "flower", "mushroom"] as FeatureKind[]), x, y, seed: rng() });
    else if (dungeon === 1) out.push({ kind: pick(["vine", "statue"] as FeatureKind[]), x, y: y + 2, seed: rng() });
    else if (dungeon === 2) out.push({ kind: "vine", x, y: y - 6, seed: rng() });
    else if (dungeon === 3) out.push({ kind: rng() < 0.5 ? "crystal" : "vine", x, y, seed: rng() });
    else out.push({ kind: pick(["crate", "barrel"] as FeatureKind[]), x, y, seed: rng() });
  }

  // Environmental hazards (telegraphed), never in tutorial / shop / boss lane center.
  if (!tutorial && roomType !== "Shop" && roomType !== "Healing room") {
    const hazardKind: FeatureKind | null = dungeon === 4 ? "hazardFry" : dungeon === 2 ? "hazardDrip" : dungeon === 3 ? "hazardPulse" : null;
    if (hazardKind) {
      const count = roomType === "Boss room" ? 2 : 1 + Math.floor(rng() * 2);
      for (let i = 0; i < count; i += 1) {
        const x = 120 + Math.floor(rng() * 220); const y = 96 + Math.floor(rng() * 80);
        if (midAvoid(x)) out.push({ kind: hazardKind, x, y, seed: rng() });
      }
    }
  }
  void pick; return out;
}

export function hazardDamageAt(features: Feature[], x: number, y: number, time: number): number {
  for (const f of features) {
    if (f.kind === "hazardFry" && Math.abs(x - f.x) < 12 && Math.abs(y - f.y) < 5) return 14;
    if (f.kind === "hazardDrip" && Math.abs(x - f.x) < 8 && Math.abs(y - f.y) < 4) return 8;
    if (f.kind === "hazardPulse") { const phase = (Math.sin(time * 4 + f.x) + 1) / 2; if (phase > 0.7 && Math.abs(x - f.x) < 14 && Math.abs(y - f.y) < 8) return 10; }
  }
  return 0;
}

export function drawFloor(ctx: CanvasRenderingContext2D, pal: Palette) {
  let tile = floorCache.get(pal.key); if (!tile) { tile = makeFloor(pal); floorCache.set(pal.key, tile); }
  ctx.save(); ctx.beginPath(); ctx.rect(ROOM.left, ROOM.top, ROOM.right - ROOM.left, ROOM.bottom - ROOM.top); ctx.clip();
  ctx.fillStyle = pattern(ctx, tile); ctx.translate(ROOM.left, ROOM.top); ctx.fillRect(0, 0, ROOM.right - ROOM.left, ROOM.bottom - ROOM.top); ctx.restore();
}

export function drawWalls(ctx: CanvasRenderingContext2D, pal: Palette, features: Feature[]) {
  let tile = wallCache.get(pal.key); if (!tile) { tile = makeWall(pal); wallCache.set(pal.key, tile); }
  // Outer stone frame.
  ctx.fillStyle = pattern(ctx, tile); ctx.fillRect(14, 20, 452, 239);
  // Crenellation highlight + deep mortar shadow at the room lip.
  px(ctx, 14, 20, 452, 2, pal.brickHi); px(ctx, 14, 257, 452, 2, "#000");
  px(ctx, ROOM.left - 2, ROOM.top - 2, ROOM.right - ROOM.left + 4, 2, "#000");
  px(ctx, ROOM.left - 2, ROOM.bottom, ROOM.right - ROOM.left + 4, 2, pal.brickHi);
  px(ctx, ROOM.left - 2, ROOM.top, 2, ROOM.bottom - ROOM.top, "#000");
  px(ctx, ROOM.right, ROOM.top, 2, ROOM.bottom - ROOM.top, pal.brickHi);
  // Wall features (doors / windows / torches) on top of the frame.
  for (const f of features) {
    if (f.kind === "door") drawDoor(ctx, f.x, f.y, pal);
    else if (f.kind === "bars") drawBars(ctx, f.x, f.y, pal);
    else if (f.kind === "torch") drawTorch(ctx, f.x, f.y, pal, performance.now() / 1000);
  }
}

export function drawLandmarks(ctx: CanvasRenderingContext2D, pal: Palette, features: Feature[], time: number) {
  // Draw in y-order so closer props overlap correctly.
  const ordered = [...features].sort((a, b) => a.y - b.y);
  for (const f of ordered) {
    switch (f.kind) {
      case "river": drawRiver(ctx, f.x, f.y, ROOM.right - ROOM.left - 16, time, pal); break;
      case "bridge": drawBridge(ctx, f.x, f.y, pal); break;
      case "crate": drawCrate(ctx, f.x, f.y, pal, false); break;
      case "crateStack": drawCrate(ctx, f.x, f.y, pal, true); drawCrate(ctx, f.x - 6, f.y + 2, pal, false); drawCrate(ctx, f.x + 2, f.y - 10, pal, false); break;
      case "barrel": drawBarrel(ctx, f.x, f.y, pal); break;
      case "barrelRow": drawBarrel(ctx, f.x, f.y, pal); drawBarrel(ctx, f.x + 11, f.y + 1, pal); drawBarrel(ctx, f.x + 22, f.y, pal); break;
      case "fenceH": drawFenceH(ctx, f.x, f.y, pal, 3); break;
      case "fencePost": px(ctx, f.x, f.y - 11, 2, 12, pal.woodSh); px(ctx, f.x, f.y - 11, 1, 12, pal.wood); break;
      case "statue": drawStatue(ctx, f.x, f.y, pal); break;
      case "vine": drawVine(ctx, f.x, f.y, pal, time); break;
      case "crystal": drawCrystal(ctx, f.x, f.y, pal, time); break;
      case "campfire": drawCampfire(ctx, f.x, f.y, time); break;
      case "mushroom": drawMushroom(ctx, f.x, f.y); break;
      case "flower": drawFlower(ctx, f.x, f.y, ["#ff8fb0", "#ffd35a", "#b58bff", "#ffffff"][Math.floor(f.seed * 40) % 4]); break;
      case "hazardFry": case "hazardDrip": case "hazardPulse": drawHazard(ctx, f.kind, f.x, f.y, time, pal); break;
      default: break;
    }
  }
}

export interface DoorState { dir: "n" | "s" | "e" | "w"; open: boolean; }
const DOOR_POS = { n: { x: 240, y: 24 }, s: { x: 240, y: 246 }, e: { x: 450, y: 139 }, w: { x: 30, y: 139 } } as const;

/** Cut a gap in the wall frame and draw a locked gate or a glowing arch. */
export function drawDoors(ctx: CanvasRenderingContext2D, pal: Palette, doors: DoorState[], time: number) {
  for (const d of doors) {
    const p = DOOR_POS[d.dir];
    const horiz = d.dir === "n" || d.dir === "s";
    const gw = horiz ? 26 : 12, gh = horiz ? 14 : 30;
    // cut the wall so the passage reads
    px(ctx, p.x - gw / 2, p.y - gh / 2, gw, gh, "#05080a");
    px(ctx, p.x - gw / 2 + 1, p.y - gh / 2 + 1, gw - 2, gh - 2, pal.floor);
    if (d.open) {
      const pulse = 0.6 + Math.sin(time * 5 + p.x) * 0.25;
      ctx.globalAlpha = pulse;
      px(ctx, p.x - gw / 2, p.y - gh / 2, gw, gh, pal.glow);
      ctx.globalAlpha = 1;
      px(ctx, p.x - gw / 2, p.y - gh / 2, gw, 2, pal.brickHi);
      px(ctx, p.x - gw / 2, p.y + gh / 2 - 2, gw, 2, pal.brickHi);
      if (!horiz) { px(ctx, p.x - gw / 2, p.y - gh / 2, 2, gh, pal.brickHi); px(ctx, p.x + gw / 2 - 2, p.y - gh / 2, 2, gh, pal.brickHi); }
      // a soft light spill on the floor side
      ctx.globalAlpha = 0.18; const gg = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 22);
      gg.addColorStop(0, pal.glow); gg.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = gg; ctx.fillRect(p.x - 22, p.y - 22, 44, 44); ctx.globalAlpha = 1;
    } else {
      // locked iron gate
      px(ctx, p.x - gw / 2, p.y - gh / 2, gw, 2, pal.brickSh); px(ctx, p.x - gw / 2, p.y + gh / 2 - 2, gw, 2, pal.brickSh);
      ctx.fillStyle = "#7d838a";
      if (horiz) for (let i = 0; i < 5; i += 1) px(ctx, p.x - 10 + i * 5, p.y - gh / 2 + 2, 1, gh - 4, "#9aa0a6");
      else for (let i = 0; i < 5; i += 1) px(ctx, p.x - gw / 2 + 2, p.y - 12 + i * 5, gw - 4, 1, "#9aa0a6");
      px(ctx, p.x - 2, p.y - 2, 4, 4, "#d8b24a"); // lock
    }
  }
}

export function drawLighting(ctx: CanvasRenderingContext2D, pal: Palette, features: Feature[], px2: number, py2: number, time: number, reduced: boolean) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const flick = reduced ? 1 : 0.85 + Math.sin(time * 18) * 0.08 + Math.sin(time * 7.3) * 0.06;
  for (const f of features) {
    if (f.kind === "torch" || f.kind === "campfire") {
      const r = f.kind === "campfire" ? 46 : 34;
      const g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, r * flick);
      g.addColorStop(0, "rgba(255,196,110,.55)"); g.addColorStop(0.5, "rgba(255,150,70,.18)"); g.addColorStop(1, "rgba(255,150,70,0)");
      ctx.fillStyle = g; ctx.fillRect(f.x - r, f.y - r, r * 2, r * 2);
    } else if (f.kind === "crystal") {
      const r = 30 + Math.sin(time * 3 + f.x) * 4;
      const g = ctx.createRadialGradient(f.x, f.y - 6, 2, f.x, f.y - 6, r);
      g.addColorStop(0, "rgba(220,150,255,.4)"); g.addColorStop(1, "rgba(220,150,255,0)");
      ctx.fillStyle = g; ctx.fillRect(f.x - r, f.y - 6 - r, r * 2, r * 2);
    }
  }
  // Player carries a small warm light so they read in dark biomes.
  const pr = 38;
  const pg = ctx.createRadialGradient(px2, py2, 3, px2, py2, pr);
  pg.addColorStop(0, "rgba(255,236,180,.32)"); pg.addColorStop(1, "rgba(255,236,180,0)");
  ctx.fillStyle = pg; ctx.fillRect(px2 - pr, py2 - pr, pr * 2, pr * 2);
  ctx.restore();
  // Cool ambient wash + vignette give each biome a distinct atmosphere.
  ctx.save(); ctx.fillStyle = pal.ambient; ctx.fillRect(0, 0, 480, 270); ctx.restore();
}
