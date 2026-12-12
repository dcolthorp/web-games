// All the pixel art. Everything is drawn with little rectangles on a tiny
// canvas (320 x 180) that gets blown up big, so it's chunky and pixely.

import { T, TILES } from "./data";
import { TS, hash, rng } from "./world";

export type G = CanvasRenderingContext2D;

export function px(g: G, x: number, y: number, w: number, h: number, c: string): void {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

export function circle(g: G, cx: number, cy: number, r: number, c: string): void {
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) px(g, cx + i, cy + j, 1, 1, c);
}

/** Draws a picture made of letters, one letter per pixel (. is see-through). */
export function sprite(g: G, rows: string[], pal: Record<string, string>, x: number, y: number, flip = false): void {
  const w = rows[0]?.length ?? 0;
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[i]!;
      if (ch === ".") continue;
      const c = pal[ch];
      if (!c) continue;
      g.fillStyle = c;
      g.fillRect(Math.round(x + (flip ? w - 1 - i : i)), Math.round(y + j), 1, 1);
    }
  });
}

export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number): number => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// ---- Tiles ----

const VARIANTS = 4;
const tileArt = new Map<string, HTMLCanvasElement>();

function makeTile(t: number, v: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = TS;
  c.height = TS;
  const g = c.getContext("2d")!;
  const info = TILES[t]!;
  const [main, dark, light] = info.colors;
  const r = rng(t * 977 + v * 131 + 7);
  px(g, 0, 0, TS, TS, main);
  for (let i = 0; i < 9; i++) px(g, Math.floor(r() * TS), Math.floor(r() * TS), 1, 1, dark);
  for (let i = 0; i < 6; i++) px(g, Math.floor(r() * TS), Math.floor(r() * TS), 1, 1, light);
  if (t === T.STONE || t === T.DEEP || t === T.BEDROCK) {
    // Cracks between rocks.
    const y = 2 + Math.floor(r() * 6);
    for (let x = 0; x < TS; x++) if (r() < 0.6) px(g, x, y + (x % 4 === 0 ? 1 : 0), 1, 1, dark);
  }
  if (t === T.GRASS) {
    px(g, 0, 0, TS, 3, "#4cc76a");
    px(g, 0, 0, TS, 1, "#7de08e");
    for (let x = 0; x < TS; x++) if (r() < 0.5) px(g, x, 3, 1, 1, "#3aa457");
  }
  if (t === T.SCORCHED) {
    for (let i = 0; i < 4; i++) px(g, Math.floor(r() * TS), Math.floor(r() * 4), 1, 1, "#ff5a1f");
  }
  if (t === T.RUBBLE) {
    for (let i = 0; i < 4; i++) {
      const x = Math.floor(r() * 7);
      const y = Math.floor(r() * 7);
      px(g, x, y, 3, 3, light);
      px(g, x + 2, y + 2, 1, 1, dark);
    }
  }
  if (info.ore) {
    for (let i = 0; i < 3; i++) {
      const x = 1 + Math.floor(r() * 7);
      const y = 1 + Math.floor(r() * 7);
      px(g, x, y, 2, 2, info.ore);
      px(g, x, y, 1, 1, "#ffffff");
      px(g, x + 1, y + 1, 1, 1, shade(info.ore, 0.6));
    }
    if (t === T.FOSSIL) {
      // A little bone.
      px(g, 2, 4, 6, 2, info.ore);
      px(g, 1, 3, 2, 4, info.ore);
      px(g, 7, 3, 2, 4, info.ore);
    }
  }
  if (t === T.LAVA) {
    for (let i = 0; i < 4; i++) px(g, Math.floor(r() * 8), Math.floor(r() * 8), 2, 2, "#ffd23f");
  }
  return c;
}

/** The dark wall behind a tile you dug out. */
function makeWall(layer: number, v: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = TS;
  c.height = TS;
  const g = c.getContext("2d")!;
  const base = layer === 0 ? "#3a2614" : layer === 1 ? "#2c2e36" : "#1c1a26";
  const line = layer === 0 ? "#2c1c0f" : layer === 1 ? "#21232a" : "#14121c";
  const r = rng(layer * 31 + v * 17 + 3);
  px(g, 0, 0, TS, TS, base);
  // Bricky lines, so it looks like a wall back there.
  px(g, 0, 4, TS, 1, line);
  px(g, 0, 9, TS, 1, line);
  px(g, v % 2 ? 3 : 7, 0, 1, 4, line);
  px(g, v % 2 ? 8 : 2, 5, 1, 4, line);
  for (let i = 0; i < 5; i++) px(g, Math.floor(r() * TS), Math.floor(r() * TS), 1, 1, shade(base, 1.25));
  return c;
}

export function tileCanvas(t: number, x: number, y: number, now: number): HTMLCanvasElement {
  let v = Math.floor(hash(x, y) * VARIANTS);
  if (t === T.LAVA) v = (v + Math.floor(now / 400)) % VARIANTS;
  const key = `${t}:${v}`;
  let c = tileArt.get(key);
  if (!c) tileArt.set(key, (c = makeTile(t, v)));
  return c;
}

export function wallCanvas(x: number, y: number): HTMLCanvasElement {
  const layer = y < 12 ? 0 : y < 58 ? 1 : 2;
  const v = Math.floor(hash(x, y) * VARIANTS);
  const key = `wall${layer}:${v}`;
  let c = tileArt.get(key);
  if (!c) tileArt.set(key, (c = makeWall(layer, v)));
  return c;
}

/** Little cracks over a tile while you dig it (k is 0 to 1). */
export function drawCracks(g: G, x: number, y: number, k: number): void {
  const marks: [number, number][] = [
    [4, 4], [5, 5], [3, 5], [6, 3], [2, 6], [7, 6], [5, 2], [1, 3], [8, 2], [3, 8], [6, 7], [8, 8], [1, 8], [4, 1],
  ];
  const n = Math.floor(k * marks.length);
  for (let i = 0; i < n; i++) px(g, x + marks[i]![0], y + marks[i]![1], 1, 1, "rgba(0,0,0,0.75)");
}

export function drawLadder(g: G, x: number, y: number): void {
  px(g, x + 2, y, 1, TS, "#c08a4a");
  px(g, x + 7, y, 1, TS, "#c08a4a");
  px(g, x + 2, y + 2, 6, 1, "#e0aa62");
  px(g, x + 2, y + 7, 6, 1, "#e0aa62");
}

// ---- The digger (that's you) ----

const ME_PAL: Record<string, string> = {
  Y: "#ffd23f",
  y: "#c99a17",
  L: "#fffbe0",
  S: "#f0b98a",
  G: "#3fd0ff",
  g: "#1c6f8a",
  O: "#ff7a1a",
  o: "#d0520a",
  B: "#2f5fbf",
  K: "#3a2a20",
  M: "#9aa3ad",
  m: "#6b7480",
};
const ME_TOP = ["..YYY..", ".YYYYYL", ".GgSGg.", "..SSS..", ".OoOoO.", "SOOOOOS", ".BBBBB."];
const ME_LEGS = [
  [".BB.BB.", ".KK.KK."],
  [".BB..B.", "KK...KK"],
  ["..BBB..", "..KKK.."],
];

/** You! frame: 0 standing, 1-2 walking, 3 climbing, 4 digging. Drawn with (x, y) at the top-left. */
export function drawMe(g: G, x: number, y: number, facing: number, frame: number, now: number, tool: number): void {
  const flip = facing < 0;
  const legs = frame === 3 ? (Math.floor(now / 160) % 2 ? ME_LEGS[1]! : ME_LEGS[2]!) : ME_LEGS[frame === 1 ? 1 : frame === 2 ? 2 : 0]!;
  sprite(g, [...ME_TOP, ...legs], ME_PAL, x, y, flip);
  if (frame === 4) {
    // Swinging your digging thing.
    const up = Math.floor(now / 90) % 2 === 0;
    const hx = flip ? x - 2 : x + 7;
    const toolColor = tool >= 20 ? "#ff3fd0" : tool >= 8 ? "#7df9ff" : tool >= 4 ? "#ff7a1a" : "#9aa3ad";
    if (up) {
      px(g, hx, y + 2, 2, 1, toolColor);
      px(g, flip ? hx + 1 : hx, y + 3, 1, 3, "#8a5a2b");
    } else {
      px(g, hx, y + 5, 2, 1, "#8a5a2b");
      px(g, flip ? hx - 1 : hx + 1, y + 4, 2, 3, toolColor);
    }
    if (tool >= 20 && up) px(g, flip ? hx - 3 : hx + 2, y + 2, 3, 1, "#ff9df0");
  }
}

// ---- Townspeople ----
// Chunky little 5 x 8 people. Every one is different.

export interface Person {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  style: number; // 0 short hair, 1 long hair, 2 cap, 3 bald, 4 bun
  hat: string;
}

const SKINS = ["#ffdbb5", "#f0b98a", "#d4935e", "#a8683c", "#7a4a2a", "#4e2f1c"];
const HAIRS = ["#1b1b1b", "#4a2c17", "#8a5a2b", "#e8c26a", "#c4431e", "#d9d9d9", "#7b3fd1", "#ff6fa8"];
const SHIRTS = ["#e8383d", "#3b82f6", "#4cc76a", "#ffd23f", "#c084fc", "#ff8a3d", "#2fbfa8", "#ffffff", "#ff6fa8"];
const PANTS = ["#2f3a5a", "#4a4a4a", "#6b4a2b", "#1f5f4f", "#5a2f5a"];

export function randomPerson(r: () => number): Person {
  const pick = <X>(a: X[]): X => a[Math.floor(r() * a.length)]!;
  return { skin: pick(SKINS), hair: pick(HAIRS), shirt: pick(SHIRTS), pants: pick(PANTS), style: Math.floor(r() * 5), hat: pick(SHIRTS) };
}

export function drawPerson(g: G, p: Person, x: number, y: number, step: number, flip = false, sleeping = false): void {
  const pal: Record<string, string> = { H: p.hair, S: p.skin, E: "#1b1b1b", C: p.shirt, c: shade(p.shirt, 0.75), P: p.pants, F: "#2a1d14", A: p.hat };
  if (sleeping) {
    // Lying down, fast asleep.
    sprite(g, ["HSSCCCPPF", "HSSCCCPPF"], pal, x - 2, y + 6, flip);
    return;
  }
  const head =
    p.style === 0 ? [".HHH.", ".SES.", ".SSS."]
    : p.style === 1 ? [".HHH.", "HSESH", "HSSSH"]
    : p.style === 2 ? ["AAAA.", ".SES.", ".SSS."]
    : p.style === 3 ? [".SSS.", ".SES.", ".SSS."]
    : ["..H..", ".HHH.", ".SES."];
  const legs = step % 2 === 0 ? [".P.P.", ".F.F."] : ["P...P", "F...F"];
  sprite(g, [...head, ".CCC.", "ScCcS", ".PPP.", ...legs].slice(0, 9), pal, x, y - 1, flip);
}

// ---- Things in the bunker ----

export function drawItem(g: G, id: string, x: number, y: number, now: number): void {
  const blink = Math.floor(now / 300) % 2 === 0;
  switch (id) {
    case "lamp":
      px(g, x + 4, y, 2, 3, "#3a3a44");
      px(g, x + 2, y + 3, 6, 3, "#ffb347");
      px(g, x + 3, y + 6, 4, 2, "#fff4a8");
      break;
    case "plant":
      px(g, x + 3, y + 6, 5, 4, "#c4431e");
      px(g, x + 2, y + 6, 7, 1, "#e0603a");
      px(g, x + 5, y + 2, 1, 4, "#3aa457");
      px(g, x + 2, y + 1, 3, 3, "#4cc76a");
      px(g, x + 6, y + 0, 3, 3, "#4cc76a");
      px(g, x + 4, y + 4, 4, 2, "#7de08e");
      break;
    case "bunk":
      px(g, x + 1, y + 1, 1, 19, "#8a5a2b");
      px(g, x + 18, y + 1, 1, 19, "#8a5a2b");
      for (const by of [5, 15]) {
        px(g, x + 1, y + by, 18, 3, "#8a5a2b");
        px(g, x + 2, y + by - 2, 16, 2, "#5b8fe8");
        px(g, x + 2, y + by - 3, 4, 2, "#ffffff");
      }
      break;
    case "rug":
      px(g, x + 1, y + 8, 18, 2, "#e85a9a");
      for (let i = 2; i < 18; i += 3) px(g, x + i, y + 8, 1, 2, "#ffd23f");
      px(g, x + 0, y + 9, 20, 1, "#b0306a");
      break;
    case "beanbag":
      px(g, x + 1, y + 5, 8, 5, "#7b3fd1");
      px(g, x + 2, y + 4, 6, 1, "#9a6bef");
      px(g, x + 3, y + 6, 3, 2, "#9a6bef");
      break;
    case "shelf":
      px(g, x + 1, y, 8, 20, "#6b4420");
      for (const sy of [2, 8, 14]) {
        px(g, x + 2, y + sy, 6, 5, "#3a2412");
        ["#e8383d", "#3b82f6", "#ffd23f", "#4cc76a", "#c084fc"].forEach((c, i) => px(g, x + 2 + i, y + sy + (i % 2), 1, 5 - (i % 2), c));
      }
      break;
    case "painting":
      px(g, x + 1, y + 1, 8, 7, "#c99a17");
      px(g, x + 2, y + 2, 6, 5, "#5ab0ff");
      px(g, x + 2, y + 5, 6, 2, "#4cc76a");
      px(g, x + 6, y + 3, 1, 1, "#ffd23f");
      break;
    case "couch":
      px(g, x + 1, y + 3, 28, 4, "#e8383d");
      px(g, x + 1, y + 6, 28, 3, "#c22d33");
      px(g, x, y + 4, 3, 5, "#a8242a");
      px(g, x + 27, y + 4, 3, 5, "#a8242a");
      px(g, x + 9, y + 3, 1, 4, "#a8242a");
      px(g, x + 19, y + 3, 1, 4, "#a8242a");
      px(g, x + 2, y + 9, 2, 1, "#3a2412");
      px(g, x + 26, y + 9, 2, 1, "#3a2412");
      break;
    case "fireplace": {
      px(g, x, y + 2, 20, 18, "#8a8f98");
      px(g, x, y + 2, 20, 2, "#a5aab3");
      for (let i = 0; i < 4; i++) px(g, x + (i % 2) * 10, y + 6 + i * 4, 10, 1, "#6f7480");
      px(g, x + 4, y + 9, 12, 11, "#1b1414");
      const f = Math.floor(now / 120) % 3;
      px(g, x + 6, y + 14 - f, 3, 5 + f, "#ff7a1a");
      px(g, x + 10, y + 13 + f, 4, 6 - f, "#ff5a1f");
      px(g, x + 8, y + 16 - f, 3, 3 + f, "#ffd23f");
      break;
    }
    case "tv":
      px(g, x + 1, y + 1, 18, 9, "#1b1b22");
      px(g, x + 2, y + 2, 16, 7, Math.floor(now / 700) % 3 === 0 ? "#5ab0ff" : Math.floor(now / 700) % 3 === 1 ? "#ff6fa8" : "#7de08e");
      px(g, x + 5, y + 4, 2, 2, "#ffffff");
      px(g, x + 12, y + 5, 3, 2, "#ffd23f");
      break;
    case "cat": {
      const tail = Math.floor(now / 500) % 2;
      px(g, x + 1, y + 6, 7, 4, "#ff9f43");
      px(g, x + 6, y + 4, 3, 3, "#ff9f43");
      px(g, x + 6, y + 3, 1, 1, "#ff9f43");
      px(g, x + 8, y + 3, 1, 1, "#ff9f43");
      px(g, x + 7, y + 5, 1, 1, "#1b1b1b");
      px(g, x, y + 5 + tail, 1, 3, "#d0701a");
      px(g, x + 2, y + 7, 3, 1, "#d0701a");
      if (blink) px(g, x + 8, y + 1, 2, 1, "#ffffff");
      break;
    }
    case "hottub":
      px(g, x, y + 3, 30, 7, "#e6e6ee");
      px(g, x + 2, y + 3, 26, 3, "#3fd0ff");
      for (let i = 0; i < 5; i++) px(g, x + 4 + i * 5, y + 1 + ((Math.floor(now / 200) + i) % 3), 1, 1, "#ffffff");
      break;
    case "disco": {
      px(g, x + 5, y, 1, 3, "#9aa3ad");
      const cs = ["#ffffff", "#7df9ff", "#ff6fa8", "#ffd23f"];
      for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if ((i - 2) ** 2 + (j - 2) ** 2 <= 5) px(g, x + 3 + i, y + 3 + j, 1, 1, cs[(i + j + Math.floor(now / 150)) % 4]!);
      break;
    }
    case "arcade":
      px(g, x + 1, y + 1, 8, 19, "#7b3fd1");
      px(g, x + 2, y + 3, 6, 5, "#111");
      px(g, x + 3 + (Math.floor(now / 200) % 4), y + 5, 1, 1, "#7de08e");
      px(g, x + 3, y + 10, 1, 2, "#e8383d");
      px(g, x + 6, y + 10, 2, 1, "#ffd23f");
      px(g, x + 1, y, 8, 1, "#ff6fa8");
      break;
    case "fossildisplay": {
      const b = "#f1e6c8";
      px(g, x + 2, y + 19, 26, 1, "#6b4420");
      px(g, x + 6, y + 9, 14, 3, b);
      px(g, x + 18, y + 4, 2, 6, b);
      px(g, x + 18, y + 2, 7, 4, b);
      px(g, x + 23, y + 5, 1, 1, "#1b1b1b");
      px(g, x + 2, y + 10, 5, 1, b);
      for (const lx of [8, 15]) px(g, x + lx, y + 12, 2, 7, b);
      for (let i = 0; i < 5; i++) px(g, x + 8 + i * 3, y + 12, 1, 3, b);
      break;
    }
    case "cans":
      px(g, x + 1, y, 8, 20, "#8a8f98");
      for (const sy of [1, 7, 13]) for (let i = 0; i < 3; i++) {
        px(g, x + 2 + i * 2, y + sy + 1, 2, 4, ["#e8383d", "#ffd23f", "#4cc76a"][i]!);
        px(g, x + 2 + i * 2, y + sy + 1, 2, 1, "#d9d9d9");
      }
      break;
    case "mushrooms":
      px(g, x, y + 7, 20, 3, "#4a2c17");
      for (let i = 0; i < 4; i++) {
        const mx = x + 2 + i * 5;
        const h = 2 + ((i + Math.floor(now / 900)) % 3);
        px(g, mx + 1, y + 7 - h, 1, h, "#f1e6c8");
        px(g, mx, y + 6 - h, 3, 2, i % 2 ? "#e8383d" : "#c4a27a");
        if (i % 2) px(g, mx + 1, y + 6 - h, 1, 1, "#ffffff");
      }
      break;
    case "fishtank": {
      px(g, x, y + 4, 20, 16, "#3a3a44");
      px(g, x + 1, y + 5, 18, 12, "#1f7fbf");
      px(g, x + 1, y + 5, 18, 1, "#7df9ff");
      for (let i = 0; i < 3; i++) {
        const fx = x + 2 + ((Math.floor(now / 80) + i * 23) % 15);
        px(g, fx, y + 8 + i * 3, 3, 2, ["#ff9f43", "#ffd23f", "#ff6fa8"][i]!);
      }
      px(g, x + 3, y + 14, 1, 3, "#4cc76a");
      px(g, x + 15, y + 13, 1, 4, "#4cc76a");
      break;
    }
    case "greenhouse":
      px(g, x, y + 2, 30, 1, "#c084fc");
      px(g, x + 2, y + 3, 26, 2, "rgba(192,132,252,0.45)");
      px(g, x, y + 16, 30, 4, "#4a2c17");
      for (let i = 0; i < 7; i++) {
        px(g, x + 2 + i * 4, y + 9 + (i % 2), 1, 7 - (i % 2), "#3aa457");
        px(g, x + 1 + i * 4, y + 8 + (i % 2), 3, 2, i % 3 === 0 ? "#e8383d" : "#4cc76a");
      }
      break;
    case "pizza": {
      px(g, x, y + 3, 20, 17, "#b0613f");
      px(g, x + 2, y + 2, 16, 2, "#c97a55");
      px(g, x + 4, y + 9, 12, 7, "#1b1414");
      const glow = Math.floor(now / 200) % 2 ? "#ff7a1a" : "#ff5a1f";
      px(g, x + 5, y + 13, 10, 3, glow);
      px(g, x + 6, y + 11, 8, 2, "#ffd23f");
      px(g, x + 7, y + 11, 1, 1, "#e8383d");
      px(g, x + 11, y + 12, 1, 1, "#e8383d");
      break;
    }
    case "duplicator":
      px(g, x + 1, y + 2, 18, 18, "#9aa3ad");
      px(g, x + 3, y + 4, 6, 8, "#1b1b22");
      px(g, x + 11, y + 4, 6, 8, "#1b1b22");
      px(g, x + 5, y + 7, 2, 2, "#ff9f43");
      if (blink) px(g, x + 13, y + 7, 2, 2, "#ff9f43");
      px(g, x + 9, y + 5, 2, 1, "#7df9ff");
      px(g, x + 3, y + 15, 14, 2, blink ? "#7df9ff" : "#3fd0ff");
      break;
    case "infinityfridge":
      px(g, x + 1, y, 18, 20, "#e6e6ee");
      px(g, x + 1, y + 8, 18, 1, "#9aa3ad");
      px(g, x + 15, y + 3, 1, 3, "#9aa3ad");
      px(g, x + 15, y + 11, 1, 5, "#9aa3ad");
      for (let i = 0; i < 4; i++) px(g, x + 4 + i * 3, y + 3 + ((i + Math.floor(now / 150)) % 3), 1, 1, ["#ff6fa8", "#7df9ff", "#ffd23f", "#c084fc"][i]!);
      px(g, x + 5, y + 13, 6, 2, "#7b3fd1");
      px(g, x + 6, y + 12, 1, 1, "#7b3fd1");
      px(g, x + 9, y + 15, 1, 1, "#7b3fd1");
      break;
    case "oildrill": {
      // A nodding pump jack.
      const tilt = Math.sin(now / 350) * 3;
      px(g, x + 1, y + 18, 18, 2, "#3a3a44");
      px(g, x + 8, y + 7, 3, 11, "#6f7480");
      px(g, x + 2, y + 6 + tilt, 16, 2, "#e8383d");
      px(g, x + 1, y + 5 + tilt, 4, 5, "#e8383d");
      px(g, x + 2, y + 10 + tilt, 1, 8 - tilt, "#1b1b22");
      px(g, x + 14, y + 12, 5, 6, "#3a3a44");
      circle(g, x + 16, y + 11, 2, "#6f7480");
      px(g, x + 13, y + 15, 1, 1, "#ffd23f");
      break;
    }
    case "bigoil": {
      // A tall derrick with a little oil tank.
      px(g, x + 9, y, 2, 2, "#ffd23f");
      for (let i = 0; i < 26; i += 2) {
        const half = 1 + Math.floor(i / 3);
        px(g, x + 10 - half, y + 2 + i, 1, 2, "#9aa3ad");
        px(g, x + 9 + half, y + 2 + i, 1, 2, "#9aa3ad");
        if (i % 6 === 0) px(g, x + 10 - half, y + 2 + i, half * 2, 1, "#6f7480");
      }
      px(g, x + 1, y + 26, 18, 4, "#3a3a44");
      px(g, x + 9, y + 10 + (Math.floor(now / 250) % 3) * 4, 2, 4, "#1b1b22");
      px(g, x + 2, y + 22, 5, 4, "#1b1b22");
      px(g, x + 3, y + 23, 3, 1, "#7b3fd1");
      break;
    }
    case "megaoil": {
      // Big rig with glowing tanks.
      px(g, x + 1, y + 26, 28, 4, "#3a3a44");
      for (const tx of [2, 20]) {
        px(g, x + tx, y + 12, 8, 14, "#e6e6ee");
        px(g, x + tx + 1, y + 14 + (Math.floor(now / 300) % 3), 6, 10, "#1b1b22");
        px(g, x + tx + 1, y + 12, 6, 1, "#ffd23f");
      }
      for (let i = 0; i < 22; i += 2) {
        px(g, x + 12, y + 4 + i, 1, 2, "#ff7a1a");
        px(g, x + 17, y + 4 + i, 1, 2, "#ff7a1a");
        if (i % 4 === 0) px(g, x + 12, y + 4 + i, 6, 1, "#c4431e");
      }
      px(g, x + 13, y + 1, 4, 3, Math.floor(now / 200) % 2 ? "#7df9ff" : "#ff6fa8");
      break;
    }
    case "beam":
      px(g, x + 3, y, 4, TS, "#8a5a2b");
      px(g, x + 3, y, 1, TS, "#b57a45");
      px(g, x + 1, y, 8, 2, "#6b4420");
      break;
  }
}

// ---- Up on top ----

export function drawHouse(g: G, x: number, y: number, w: number, h: number, wall: string, roof: string, burnt: boolean, seed: number): void {
  // (x, y) is the bottom-left corner on the grass.
  if (burnt) {
    px(g, x + 2, y - 8, w - 4, 8, "#2a1712");
    px(g, x + 4, y - 14, 4, 6, "#1b0e0a");
    px(g, x + w - 10, y - 11, 5, 3, "#1b0e0a");
    px(g, x + 6, y - 9, 2, 1, "#ff5a1f");
    return;
  }
  px(g, x, y - h, w, h, wall);
  px(g, x, y - h, w, 1, shade(wall, 1.15));
  // Roof
  for (let i = 0; i < 7; i++) px(g, x - 2 + i, y - h - 1 - i, w + 4 - i * 2, 1, roof);
  px(g, x - 2, y - h - 1, w + 4, 1, shade(roof, 0.7));
  // Door and windows
  px(g, x + Math.floor(w / 2) - 2, y - 8, 5, 8, "#5a3520");
  px(g, x + Math.floor(w / 2) + 1, y - 4, 1, 1, "#ffd23f");
  const lit = (i: number): string => (hash(seed, i) < 0.6 ? "#fff4a8" : "#5ab0ff");
  px(g, x + 3, y - h + 4, 5, 5, lit(1));
  px(g, x + w - 8, y - h + 4, 5, 5, lit(2));
  px(g, x + 5, y - h + 4, 1, 5, wall);
  px(g, x + w - 6, y - h + 4, 1, 5, wall);
}

export function drawTruck(g: G, x: number, y: number, burnt: boolean): void {
  if (burnt) {
    px(g, x + 2, y - 7, 34, 5, "#2a1712");
    px(g, x + 6, y - 3, 6, 3, "#111");
    px(g, x + 26, y - 3, 6, 3, "#111");
    return;
  }
  px(g, x, y - 18, 26, 14, "#e6e6ee");
  px(g, x + 2, y - 16, 22, 4, "#3b82f6");
  g.fillStyle = "#ffffff";
  g.font = "5px monospace";
  px(g, x + 26, y - 13, 11, 9, "#3b82f6");
  px(g, x + 29, y - 12, 6, 4, "#bfe6ff");
  px(g, x, y - 5, 37, 2, "#3a3a44");
  for (const wx of [5, 29]) {
    px(g, x + wx, y - 4, 5, 4, "#1b1b22");
    px(g, x + wx + 2, y - 2, 1, 1, "#9aa3ad");
  }
  // A coin on the side.
  px(g, x + 9, y - 11, 6, 5, "#ffd23f");
  px(g, x + 11, y - 10, 2, 3, "#c99a17");
}

export function drawGrocery(g: G, x: number, y: number, burnt: boolean): void {
  if (burnt) {
    px(g, x, y - 9, 40, 9, "#2a1712");
    px(g, x + 8, y - 15, 3, 6, "#1b0e0a");
    return;
  }
  px(g, x, y - 26, 40, 26, "#ffe4f2");
  for (let i = 0; i < 10; i++) px(g, x - 1 + i * 4.2, y - 28, 4, 4, i % 2 ? "#ffffff" : "#4cc76a");
  px(g, x + 8, y - 22, 24, 6, "#4cc76a");
  // Cans and fruit painted on the sign.
  for (let i = 0; i < 5; i++) px(g, x + 10 + i * 4, y - 20, 2, 3, ["#e8383d", "#ffd23f", "#ff9f43", "#ffffff", "#e8383d"][i]!);
  px(g, x + 4, y - 14, 12, 9, "#bfe6ff");
  px(g, x + 6, y - 12, 2, 2, "#e8383d");
  px(g, x + 10, y - 11, 2, 2, "#ffd23f");
  px(g, x + 24, y - 14, 8, 14, "#5a3520");
  px(g, x + 25, y - 13, 6, 6, "#bfe6ff");
}

export function drawPad(g: G, x: number, y: number): void {
  px(g, x, y - 3, 34, 3, "#6f7480");
  px(g, x, y - 3, 34, 1, "#9aa3ad");
  for (let i = 0; i < 34; i += 6) px(g, x + i, y - 2, 3, 1, "#ffd23f");
}

export function drawRocket(g: G, x: number, y: number, flame: boolean, now: number): void {
  // (x, y) is the middle of the bottom.
  px(g, x - 4, y - 40, 9, 34, "#e6e6ee");
  px(g, x - 4, y - 40, 2, 34, "#ffffff");
  for (let i = 0; i < 5; i++) px(g, x - 3 + i, y - 44 - (i === 2 ? 4 : i % 2 ? 2 : 0), 1, 5 + (i === 2 ? 4 : i % 2 ? 2 : 0), "#e8383d");
  px(g, x - 2, y - 32, 5, 5, "#3fd0ff");
  px(g, x - 1, y - 31, 2, 2, "#bfe6ff");
  px(g, x - 8, y - 14, 4, 8, "#e8383d");
  px(g, x + 5, y - 14, 4, 8, "#e8383d");
  px(g, x - 3, y - 6, 7, 2, "#3a3a44");
  if (flame) {
    const f = Math.floor(now / 60) % 3;
    px(g, x - 3, y - 4, 7, 4 + f, "#ff7a1a");
    px(g, x - 2, y - 4, 5, 7 + f, "#ffd23f");
    px(g, x - 1, y, 3, 6 + f * 2, "#ffffff");
  }
}

/** The giant meteor, in the sky. r is how big it looks. */
export function drawMeteor(g: G, cx: number, cy: number, r: number, now: number): void {
  const b = Math.max(1, Math.round(r / 9)); // chunky pixels
  // Fire trail (up and to the right, where it came from).
  const tr = rng(Math.floor(now / 90));
  for (let i = 0; i < 26; i++) {
    const d = tr() * r * 2.4;
    const s = Math.max(b, Math.round((r * (1 - d / (r * 2.6))) / 2));
    const ox = cx + d * 0.8 + (tr() - 0.5) * r * 0.9;
    const oy = cy - d * 0.7 + (tr() - 0.5) * r * 0.9;
    px(g, Math.round(ox / b) * b, Math.round(oy / b) * b, s, s, tr() < 0.5 ? "#ff7a1a" : tr() < 0.5 ? "#ffd23f" : "#ff3d1f");
  }
  for (let j = -r; j <= r; j += b) {
    for (let i = -r; i <= r; i += b) {
      const d = Math.hypot(i, j);
      if (d > r) continue;
      const n = hash(Math.round(i / b), Math.round(j / b));
      // Glowing hot on the front (bottom-left), rocky on the back.
      const hot = (-i + j) / (r * 1.4);
      let c = n < 0.3 ? "#4a3a36" : n < 0.7 ? "#5e4a42" : "#6e5a50";
      if (hash(Math.round(i / b / 3), Math.round(j / b / 3)) < 0.18) c = "#3a2c28";
      if (d > r - b * 1.5) c = hot > 0.2 ? "#ffb347" : "#3a2c28";
      else if (hot > 0.5) c = n < 0.5 ? "#ff7a1a" : "#ffb347";
      else if (hot > 0.3 && n < 0.5) c = "#c2451c";
      px(g, cx + i, cy + j, b, b, c);
    }
  }
}
