// END OF THE WORLD (Oscar's secret Games 7 game, 2026-11-28).
//
// A giant meteor hits in ONE HOUR (a real hour: watch the clock in the top
// right). Dig an underground bunker under the town that's big enough for
// everybody in the world, full of food, and as cozy as possible. Little
// meteors, earthquakes and lava get worse as the clock runs down. Build an
// escape rocket if you can. When the clock hits zero, everybody runs into
// your bunker and you watch the world end.
//
// Unlocked by yay! + Drawing Switch (see shared/endOfTheWorld.ts).

import {
  BASE_PER_TILE,
  GROCERY,
  ITEM,
  ITEMS,
  RES,
  RES_COLOR,
  RES_NAME,
  ROCKET_COST,
  RUN_MS,
  SELL,
  T,
  TILES,
  UPGRADE,
  UPGRADES,
  WORLD_PEOPLE,
  big,
  costText,
  isSolid,
  type Cost,
  type ItemDef,
  type Res,
} from "./data";
import {
  drawCracks,
  drawGrocery,
  drawHouse,
  drawItem,
  drawLadder,
  drawMe,
  drawMeteor,
  drawPad,
  drawPerson,
  drawRocket,
  drawTruck,
  px,
  randomPerson,
  tileCanvas,
  wallCanvas,
  type G,
  type Person,
} from "./art";
import { H, HATCH_X, TS, W, World, hash, rng } from "./world";

const VW = 320;
const VH = 180;
const SAVE_KEY = "eotw-save";
const TUT_KEY = "eotw-tutorial-done";
const BEST_KEY = "eotw-best-stars";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const g = canvas.getContext("2d")!;
g.imageSmoothingEnabled = false;
const $ = <E extends HTMLElement>(id: string): E => document.getElementById(id) as E;

// ---- The run ----

interface Placed {
  id: string;
  x: number;
  y: number;
}

interface Result {
  saved: number;
  capacity: number;
  meals: number;
  cozy: number;
  rocket: boolean;
  stars: number;
}

interface SaveData {
  v: 1;
  seed: number;
  tiles: string;
  ladders: string;
  items: Placed[];
  inv: Record<Res, number>;
  coins: number;
  ups: string[];
  meals: number;
  left: number;
  x: number;
  y: number;
  rocket: boolean;
  burnt: boolean;
  result: Result | null;
}

const world = new World();
let seed = 1;
let items: Placed[] = [];
let inv: Record<Res, number> = emptyInv();
let coins = 0;
let ups = new Set<string>();
let meals = 0;
let left = RUN_MS; // milliseconds until the meteor
let rocketBuilt = false;
let burnt = false; // the meteor already hit
let result: Result | null = null;

function emptyInv(): Record<Res, number> {
  return { dirt: 0, stone: 0, coal: 0, iron: 0, gold: 0, crystal: 0, fossil: 0 };
}

// ---- You ----

const PW = 7;
const PH = 9;
const me = { x: HATCH_X * TS + 1, y: -PH, vx: 0, vy: 0, facing: 1, onGround: false, onLadder: false, stunned: 0, walkT: 0, digging: false };

// ---- Modes ----

type Mode = "play" | "ending" | "look" | "results";
let mode: Mode = "play";
let paused = false;
let inMenu = true; // the main menu is up (the clock doesn't run)
let building: ItemDef | "remove" | "dirt" | null = null;

// ---- Input ----

const keys = new Set<string>();
const mouse = { x: 0, y: 0, down: false, right: false, inside: false };
const held = (...k: string[]): boolean => k.some((x) => keys.has(x));
const LEFT = (): boolean => held("a", "arrowleft");
const RIGHT = (): boolean => held("d", "arrowright");
const UP = (): boolean => held("w", "arrowup", " ");
const DOWN = (): boolean => held("s", "arrowdown");

// ---- Upgrades ----

const power = (): number => Math.max(1, ...[...ups].map((u) => UPGRADE.get(u)?.power ?? 1));
const perTile = (): number => [...ups].reduce((m, u) => m * (UPGRADE.get(u)?.space ?? 1), BASE_PER_TILE);
const foodMult = (): number => [...ups].reduce((m, u) => m * (UPGRADE.get(u)?.food ?? 1), 1);
const toolName = (): string => (ups.has("laser") ? "Laser Digger" : ups.has("megadrill") ? "Mega Drill" : ups.has("drill") ? "Power Drill" : ups.has("pickaxe") ? "Pickaxe" : "Shovel");

// ---- Stats ----

let dug = 0;
const capacity = (): number => dug * perTile();
/** Oil drills: coins a second. The deeper they are, the more oil they find (10 rows deeper = +40%). */
const oilDepthBonus = (y: number): number => 1 + y * 0.04;
const incomeRate = (): number => items.reduce((s, p) => s + (ITEM.get(p.id)?.income ?? 0) * oilDepthBonus(p.y), 0);
let coinBits = 0; // parts of a coin, until they add up to a whole one
const foodRate = (): number => items.reduce((s, p) => s + (ITEM.get(p.id)?.food ?? 0), 0) * foodMult();
function cozyScore(): number {
  let s = 0;
  const kinds = new Set<string>();
  for (const p of items) {
    const d = ITEM.get(p.id);
    if (!d || d.cozy <= 0) continue;
    s += d.cozy;
    kinds.add(d.id);
  }
  return s + kinds.size * 3;
}
function cozyWord(c: number): string {
  if (c >= 1000) return "COZIEST EVER";
  if (c >= 500) return "SUPER COZY";
  if (c >= 250) return "Cozy";
  if (c >= 120) return "Comfy";
  if (c >= 50) return "Okay";
  if (c >= 15) return "Kinda cave-y";
  return "Cold dark hole";
}

// ---- The town ----

interface House {
  x: number;
  w: number;
  h: number;
  wall: string;
  roof: string;
}
const HOUSES: House[] = [
  { x: 14, w: 48, h: 28, wall: "#ffe08a", roof: "#c4431e" },
  { x: 80, w: 44, h: 32, wall: "#bfe6ff", roof: "#3b5fbf" },
  { x: 142, w: 50, h: 26, wall: "#ffd0e6", roof: "#7b3fd1" },
  { x: 540, w: 46, h: 30, wall: "#d4f5c8", roof: "#2f8f4f" },
  { x: 604, w: 50, h: 34, wall: "#f5e6d0", roof: "#8a5a2b" },
  { x: 664, w: 40, h: 26, wall: "#ffc9a8", roof: "#c22d33" },
];
const GROCERY_X = 220;
const TRUCK_X = 388;
const PAD_X = 450;
const ROCKET_X = PAD_X + 17;

/** Buildings can't fly: the ground under them (the grass row) can't be dug. */
const BUILDING_SPANS: [number, number, string][] = [
  ...HOUSES.map((h): [number, number, string] => [h.x, h.w, "house"]),
  [GROCERY_X, 40, "Grocery Store"],
  [TRUCK_X, 37, "Supply Truck"],
  [PAD_X, 34, "rocket pad"],
];
function buildingOn(tx: number, ty: number): string | null {
  if (ty !== 0) return null;
  for (const [x, w, name] of BUILDING_SPANS) if (tx >= Math.floor(x / TS) && tx <= Math.floor((x + w - 1) / TS)) return name;
  return null;
}
/** Fills back in any holes under buildings (from before they were protected). */
function groundUnderBuildings(): void {
  for (let tx = 0; tx < W; tx++) if (buildingOn(tx, 0) && world.get(tx, 0) === T.AIR) world.set(tx, 0, burnt ? T.SCORCHED : T.GRASS);
}

interface Walker {
  p: Person;
  x: number;
  dir: number;
  speed: number;
  pause: number;
}
const townR = rng(99);
const walkers: Walker[] = Array.from({ length: 16 }, () => ({
  p: randomPerson(townR),
  x: 10 + townR() * (W * TS - 20),
  dir: townR() < 0.5 ? -1 : 1,
  speed: 8 + townR() * 14,
  pause: 0,
}));

// ---- Things flying around ----

interface Rock {
  x: number;
  y: number;
  vx: number;
  vy: number;
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  c: string;
  grav: number;
}
let rocks: Rock[] = [];
let bits: Bit[] = [];
const cooling = new Map<number, number>(); // lava that flowed somewhere, and when it turns to stone

let shake = 0;
let flash = 0;
let flashColor = "#ffffff";
let nextRock = 0;
let nextQuake = 0;
let quakeAt = -1; // when the rubble falls
let lavaTick = 0;
const said = new Set<string>(); // warnings we've already shown

const cam = { x: HATCH_X * TS - VW / 2, y: -120 };

// ---- Sound ----

let audio: AudioContext | null = null;
let soundOn = localStorage.getItem("eotw-sound") !== "off";
function beep(freq: number, dur: number, type: OscillatorType = "square", vol = 0.05, slide = 0): void {
  if (!soundOn) return;
  try {
    audio ??= new AudioContext();
    const o = audio.createOscillator();
    const v = audio.createGain();
    o.type = type;
    o.frequency.value = freq;
    if (slide) o.frequency.linearRampToValueAtTime(Math.max(20, freq + slide), audio.currentTime + dur);
    v.gain.value = vol;
    v.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(v).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + dur);
  } catch {
    // No sound, that's fine.
  }
}
const sfx = {
  dig: () => beep(140 + Math.random() * 80, 0.06, "square", 0.03),
  pop: () => beep(520, 0.08, "square", 0.04, 300),
  coin: () => (beep(880, 0.08, "square", 0.04), window.setTimeout(() => beep(1320, 0.12, "square", 0.04), 70)),
  build: () => [392, 523, 659].forEach((f, i) => window.setTimeout(() => beep(f, 0.09, "triangle", 0.06), i * 60)),
  nope: () => beep(110, 0.15, "sawtooth", 0.04),
  boom: () => beep(90, 0.5, "sawtooth", 0.08, -70),
  rumble: () => beep(45, 1.6, "sawtooth", 0.07, -10),
  alarm: () => [0, 1, 2, 3].forEach((i) => window.setTimeout(() => beep(i % 2 ? 660 : 880, 0.25, "square", 0.05), i * 280)),
  ouch: () => beep(300, 0.25, "sawtooth", 0.06, -200),
};

// ---- Saving ----

function save(): void {
  const w = world.save();
  const data: SaveData = { v: 1, seed, tiles: w.tiles, ladders: w.ladders, items, inv, coins, ups: [...ups], meals, left, x: me.x, y: me.y, rocket: rocketBuilt, burnt, result };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Out of room. Oh well.
  }
}

function load(): boolean {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null") as SaveData | null;
    if (!d || d.v !== 1 || !world.load(d)) return false;
    seed = d.seed;
    items = d.items ?? [];
    inv = { ...emptyInv(), ...d.inv };
    coins = d.coins ?? 0;
    ups = new Set(d.ups ?? []);
    meals = d.meals ?? 0;
    left = d.left ?? RUN_MS;
    me.x = d.x;
    me.y = d.y;
    rocketBuilt = !!d.rocket;
    burnt = !!d.burnt;
    result = d.result ?? null;
    return true;
  } catch {
    return false;
  }
}

function newRun(): void {
  seed = Math.floor(Math.random() * 1e9) + 1;
  world.generate(seed);
  items = [];
  inv = { ...emptyInv(), dirt: 12, coal: 3 };
  coins = 20;
  ups = new Set();
  meals = 0;
  left = RUN_MS;
  rocketBuilt = false;
  burnt = false;
  result = null;
  me.x = HATCH_X * TS + 1;
  me.y = -PH;
  me.vx = me.vy = 0;
  rocks = [];
  bits = [];
  cooling.clear();
  said.clear();
  nextRock = 0;
  nextQuake = 0;
  quakeAt = -1;
  mode = "play";
  building = null;
  recount();
  save();
}

// ---- Tiles and bumping into things ----

const tileAt = (wx: number, wy: number): number => world.get(Math.floor(wx / TS), Math.floor(wy / TS));
function hits(x: number, y: number): boolean {
  const x0 = Math.floor(x / TS);
  const x1 = Math.floor((x + PW - 0.01) / TS);
  const y0 = Math.floor(y / TS);
  const y1 = Math.floor((y + PH - 0.01) / TS);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (isSolid(world.get(tx, ty))) return true;
  return false;
}
function touchesLava(): boolean {
  for (const [ox, oy] of [[1, 1], [PW - 1, 1], [1, PH - 1], [PW - 1, PH - 1]] as const) if (tileAt(me.x + ox, me.y + oy) === T.LAVA) return true;
  return false;
}

function recount(): void {
  dug = world.dugTiles();
}

function itemAt(tx: number, ty: number): Placed | undefined {
  return items.find((p) => {
    const d = ITEM.get(p.id)!;
    return tx >= p.x && tx < p.x + d.w && ty >= p.y && ty < p.y + d.h;
  });
}

// ---- Digging ----

let digTarget: { x: number; y: number } | null = null;
let digT = 0;
let digDown = false;
let tooHardAt = 0;

function digNeed(t: number): number {
  return Math.max(0.07, (TILES[t]!.hard * 0.3) / power());
}

function canDig(t: number): boolean {
  const info = TILES[t];
  return !!info && isSolid(t) && info.power <= power();
}

function finishDig(tx: number, ty: number): void {
  const t = world.get(tx, ty);
  const info = TILES[t]!;
  world.set(tx, ty, T.AIR);
  if (info.drop) inv[info.drop]++;
  for (let i = 0; i < 7; i++) {
    bits.push({
      x: tx * TS + 5,
      y: ty * TS + 5,
      vx: (Math.random() - 0.5) * 70,
      vy: -Math.random() * 60,
      life: 0.6,
      max: 0.6,
      c: i % 2 && info.ore ? info.ore : i % 3 ? info.colors[0] : info.colors[2],
      grav: 200,
    });
  }
  if (info.ore) sfx.pop();
  else sfx.dig();
  if (digDown) {
    // Digging down leaves a ladder behind you, so you can always climb back up.
    const cx = Math.floor((me.x + PW / 2) / TS);
    const fy = Math.floor((me.y + PH - 1) / TS);
    world.setLadder(cx, fy, true);
    world.setLadder(tx, ty, true);
  }
  recount();
  tut.event("dig", ty);
}

function updateDig(dt: number): void {
  me.digging = false;
  if (me.stunned > 0 || mode !== "play") return (digTarget = null), undefined;
  const cx = Math.floor((me.x + PW / 2) / TS);
  const feet = Math.floor((me.y + PH - 1) / TS);
  const head = Math.floor(me.y / TS);
  const standing = me.onGround || me.onLadder;
  let target: { x: number; y: number } | null = null;
  let down = false;

  if (mouse.down && !building && mouse.inside) {
    const tx = Math.floor((mouse.x + cam.x) / TS);
    const ty = Math.floor((mouse.y + cam.y) / TS);
    const d = Math.hypot(tx * TS + 5 - (me.x + PW / 2), ty * TS + 5 - (me.y + PH / 2));
    if (d <= 24 && isSolid(world.get(tx, ty))) target = { x: tx, y: ty };
  }
  if (!target && standing && DOWN() && isSolid(world.get(cx, Math.floor((me.y + PH) / TS))) && hits(me.x, me.y + 1)) {
    target = { x: cx, y: Math.floor((me.y + PH) / TS) };
    down = true;
  }
  if (!target && standing && LEFT() !== RIGHT()) {
    const dir = RIGHT() ? 1 : -1;
    if (hits(me.x + dir, me.y)) {
      const sx = dir > 0 ? Math.floor((me.x + PW) / TS) : Math.floor((me.x - 1) / TS);
      if (isSolid(world.get(sx, feet))) target = { x: sx, y: feet };
      else if (isSolid(world.get(sx, head))) target = { x: sx, y: head };
    }
  }
  if (!target && standing && UP() && hits(me.x, me.y - 1)) {
    const ty = Math.floor((me.y - 1) / TS);
    if (isSolid(world.get(cx, ty))) target = { x: cx, y: ty };
  }
  if (!target) {
    digTarget = null;
    digT = 0;
    return;
  }
  const t = world.get(target.x, target.y);
  const holding = buildingOn(target.x, target.y);
  if (holding) {
    digTarget = null;
    if (performance.now() - tooHardAt > 1500) {
      tooHardAt = performance.now();
      showPrompt(`That ground is holding up the ${holding}! Buildings can't fly.`, 1800);
      sfx.nope();
    }
    return;
  }
  if (!canDig(t)) {
    digTarget = null;
    if (performance.now() - tooHardAt > 1500 && t !== T.BEDROCK) {
      tooHardAt = performance.now();
      const need = TILES[t]!.power;
      const tool = UPGRADES.find((u) => (u.power ?? 0) >= need);
      showPrompt(tool ? `Too hard! You need the ${tool.name} (Bunker Book → Upgrades)` : "Can't dig that!", 1600);
      sfx.nope();
    }
    return;
  }
  if (!digTarget || digTarget.x !== target.x || digTarget.y !== target.y) {
    digTarget = target;
    digT = 0;
  }
  digDown = down;
  me.digging = true;
  digT += dt;
  if (digT >= digNeed(t)) {
    finishDig(target.x, target.y);
    digTarget = null;
    digT = 0;
  }
}

// ---- Moving ----

function moveMe(dt: number): void {
  const boots = ups.has("boots");
  const cxT = Math.floor((me.x + PW / 2) / TS);
  me.onLadder = world.ladder(cxT, Math.floor((me.y + PH - 2) / TS)) || world.ladder(cxT, Math.floor((me.y + 2) / TS));
  me.onGround = hits(me.x, me.y + 1);
  const stunned = me.stunned > 0;
  const dir = stunned || mode !== "play" ? 0 : (RIGHT() ? 1 : 0) - (LEFT() ? 1 : 0);
  if (dir) me.facing = dir;
  me.vx = dir * (boots ? 64 : 52);
  if (stunned) me.vx = 0;

  if (me.onLadder && !stunned) {
    const climb = boots ? 85 : 48;
    me.vy = UP() ? -climb : DOWN() ? climb : 0;
    if (UP() && me.vy < 0) tut.event("climb", 0);
  } else {
    me.vy = Math.min(320, me.vy + 560 * dt);
    if (!stunned && UP() && me.onGround && !hits(me.x, me.y - 1)) me.vy = boots ? -235 : -168;
  }

  // Move a pixel at a time so you never go through a wall.
  let dx = me.vx * dt;
  while (Math.abs(dx) > 0.0001) {
    const step = Math.sign(dx) * Math.min(1, Math.abs(dx));
    if (hits(me.x + step, me.y)) {
      // Little step-up onto ledges? No: keep it simple, walls are walls.
      break;
    }
    me.x += step;
    dx -= step;
  }
  let dy = me.vy * dt;
  while (Math.abs(dy) > 0.0001) {
    const step = Math.sign(dy) * Math.min(1, Math.abs(dy));
    if (hits(me.x, me.y + step)) {
      me.vy = 0;
      break;
    }
    me.y += step;
    dy -= step;
  }
  me.x = Math.max(TS, Math.min(W * TS - TS - PW, me.x));
  if (dir) me.walkT += dt;
  if (Math.abs(me.vx) > 0) tut.event("walk", 0);

  if (touchesLava()) {
    sfx.ouch();
    flash = 0.6;
    flashColor = "#ff3d1f";
    me.x = HATCH_X * TS + 1;
    me.y = -PH;
    me.vy = 0;
    me.stunned = 0.8;
    banner("🔥 OUCH! LAVA! 🔥<br>You ran back up to the hatch.", 2200);
  }
}

// ---- Building ----

function canAfford(c: Cost): boolean {
  if ((c.coins ?? 0) > coins) return false;
  return RES.every((r) => (c[r] ?? 0) <= inv[r]);
}
function pay(c: Cost): void {
  coins -= c.coins ?? 0;
  for (const r of RES) inv[r] -= c[r] ?? 0;
}

function placeSpot(d: ItemDef): { x: number; y: number; ok: boolean; why: string } {
  const mtx = Math.floor((mouse.x + cam.x) / TS);
  const mty = Math.floor((mouse.y + cam.y) / TS);
  const x = mtx - Math.floor((d.w - 1) / 2);
  const y = d.mount === "floor" ? mty - d.h + 1 : mty;
  let why = "";
  for (let j = 0; j < d.h && !why; j++) {
    for (let i = 0; i < d.w && !why; i++) {
      if (y + j < 1) why = "Build underground!";
      else if (world.get(x + i, y + j) !== T.AIR) why = "Dig out room first";
      else if (itemAt(x + i, y + j)) why = "Something's already there";
    }
  }
  if (!why && d.mount === "floor") for (let i = 0; i < d.w; i++) if (!isSolid(world.get(x + i, y + d.h))) why = "Needs a floor under it";
  if (!why && d.mount === "ceiling") for (let i = 0; i < d.w; i++) if (!isSolid(world.get(x + i, y - 1))) why = "Hangs from a ceiling";
  if (!why && !canAfford(d.cost)) why = `Need ${costText(d.cost)}`;
  return { x, y, ok: !why, why };
}

/** Where your dirt would go, and whether it can. */
function dirtSpot(): { x: number; y: number; why: string } {
  const x = Math.floor((mouse.x + cam.x) / TS);
  const y = Math.floor((mouse.y + cam.y) / TS);
  let why = "";
  const near = Math.hypot(x * TS + 5 - (me.x + PW / 2), y * TS + 5 - (me.y + PH / 2)) <= 30;
  if (y < 0 || x < 1 || x > W - 2 || y > H - 2) why = "Can't put dirt there";
  else if (world.get(x, y) !== T.AIR) why = "";
  else if (!near) why = "Too far away";
  else if (itemAt(x, y)) why = "Something's in the way";
  else if (me.x < x * TS + TS && me.x + PW > x * TS && me.y < y * TS + TS && me.y + PH > y * TS) why = "You're standing there!";
  else if (inv.dirt <= 0) why = "You're out of dirt";
  return { x, y, why };
}

let lastDirt = -1;
function placeDirt(fromClick: boolean): void {
  const s = dirtSpot();
  if (world.get(s.x, s.y) !== T.AIR) return;
  if (s.why) {
    if (fromClick) {
      sfx.nope();
      showPrompt(s.why, 1200);
    }
    return;
  }
  const key = s.y * W + s.x;
  if (!fromClick && key === lastDirt) return;
  lastDirt = key;
  inv.dirt--;
  world.set(s.x, s.y, s.y === 0 ? (burnt ? T.SCORCHED : T.GRASS) : T.DIRT);
  for (let i = 0; i < 5; i++) bits.push({ x: s.x * TS + 5, y: s.y * TS + 5, vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 40, life: 0.4, max: 0.4, c: "#a5703c", grav: 200 });
  beep(180, 0.05, "square", 0.04, -60);
  recount();
}

function tryPlace(): void {
  if (!building) return;
  if (building === "dirt") return placeDirt(true);
  if (building === "remove") {
    const tx = Math.floor((mouse.x + cam.x) / TS);
    const ty = Math.floor((mouse.y + cam.y) / TS);
    const p = itemAt(tx, ty);
    if (!p) return;
    const d = ITEM.get(p.id)!;
    items = items.filter((x) => x !== p);
    // You get half your stuff back.
    coins += Math.floor((d.cost.coins ?? 0) / 2);
    for (const r of RES) inv[r] += Math.floor((d.cost[r] ?? 0) / 2);
    sfx.pop();
    return;
  }
  const d = building;
  const s = placeSpot(d);
  if (!s.ok) {
    sfx.nope();
    showPrompt(s.why, 1400);
    return;
  }
  pay(d.cost);
  items.push({ id: d.id, x: s.x, y: s.y });
  if (d.meals) meals += d.meals * foodMult();
  sfx.build();
  for (let i = 0; i < 12; i++) bits.push({ x: (s.x + d.w / 2) * TS, y: (s.y + d.h / 2) * TS, vx: (Math.random() - 0.5) * 80, vy: -Math.random() * 70, life: 0.7, max: 0.7, c: ["#ffd23f", "#ffffff", "#ff6fa8"][i % 3]!, grav: 120 });
  tut.event("build", 0);
  save();
}

// ---- Disasters ----

const minutesIn = (): number => (RUN_MS - left) / 60000;
const lerp = (a: number, b: number, k: number): number => a + (b - a) * Math.max(0, Math.min(1, k));

function updateDisasters(dt: number, now: number): void {
  const m = minutesIn();
  // Little meteors start falling after 8 minutes, faster and faster.
  if (m >= 8) {
    if (!said.has("rocks")) {
      said.add("rocks");
      banner("☄️ Little meteors are starting to fall!<br>It's safer underground.", 4000);
    }
    nextRock -= dt;
    if (nextRock <= 0) {
      nextRock = lerp(14, 1.1, (m - 8) / 50) * (0.6 + Math.random() * 0.8);
      const x = 20 + Math.random() * (W * TS - 40);
      rocks.push({ x: x + 80, y: -260, vx: -30 - Math.random() * 30, vy: 150 + Math.random() * 60 });
    }
  }
  // Earthquakes start after 18 minutes.
  if (m >= 18) {
    if (nextQuake === 0) nextQuake = 20;
    nextQuake -= dt;
    if (nextQuake <= 0) {
      nextQuake = lerp(170, 40, (m - 18) / 40) * (0.7 + Math.random() * 0.6);
      shake = 2.6;
      quakeAt = 1;
      sfx.rumble();
      banner("⚠️ EARTHQUAKE! ⚠️<br><small>Support Beams keep rubble from falling</small>", 2600);
    }
  }
  if (quakeAt > 0) {
    quakeAt -= dt;
    if (quakeAt <= 0) dropRubble(3 + Math.floor(m / 6));
  }
  // Rocks falling.
  for (const r of rocks) {
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    if (Math.random() < 0.6) bits.push({ x: r.x + 2, y: r.y - 2, vx: 10, vy: -20, life: 0.4, max: 0.4, c: Math.random() < 0.5 ? "#ff7a1a" : "#ffd23f", grav: 0 });
    if (isSolid(tileAt(r.x, r.y + 3)) || r.y > H * TS) rockHits(r);
  }
  rocks = rocks.filter((r) => r.vy !== 0);
  // Lava creeps into holes, then cools into stone.
  lavaTick -= dt;
  if (lavaTick <= 0) {
    lavaTick = 0.7;
    flowLava(now);
  }
}

function rockHits(r: Rock): void {
  r.vy = 0;
  const tx = Math.floor(r.x / TS);
  const ty = Math.floor((r.y + 3) / TS);
  for (let i = -1; i <= 1; i++) if (world.get(tx + i, ty) === T.GRASS) world.set(tx + i, ty, T.SCORCHED);
  // Landed inside your bunker? It smashes what's there and leaves rubble.
  const iy = ty - 1;
  if (iy >= 1 && world.get(tx, iy) === T.AIR) {
    const p = itemAt(tx, iy);
    if (p) {
      items = items.filter((x) => x !== p);
      banner(`☄️ A meteor fell in and smashed your ${ITEM.get(p.id)!.name}!`, 2500);
    }
    world.set(tx, iy, T.RUBBLE);
    recount();
  }
  for (let i = 0; i < 16; i++) bits.push({ x: r.x, y: r.y, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 100, life: 0.8, max: 0.8, c: ["#ff7a1a", "#ffd23f", "#5a4a42"][i % 3]!, grav: 220 });
  const d = Math.hypot(r.x - (me.x + PW / 2), r.y - (me.y + PH / 2));
  if (d < 26 && mode === "play") {
    me.stunned = 1.2;
    me.vy = -120;
    flash = 0.4;
    flashColor = "#ff7a1a";
    sfx.ouch();
    showPrompt("BONK! A meteor got you!", 1500);
  }
  if (Math.abs(r.x - (cam.x + VW / 2)) < VW) {
    shake = Math.max(shake, 0.35);
    sfx.boom();
  }
}

function dropRubble(n: number): void {
  const beams = items.filter((p) => ITEM.get(p.id)?.beam);
  const meTX = Math.floor((me.x + PW / 2) / TS);
  const meTY = Math.floor((me.y + PH / 2) / TS);
  let done = 0;
  for (let tries = 0; tries < 600 && done < n; tries++) {
    const x = 1 + Math.floor(Math.random() * (W - 2));
    const y = 3 + Math.floor(Math.random() * (H - 4));
    if (world.get(x, y) !== T.AIR || x === HATCH_X || itemAt(x, y)) continue;
    if (Math.abs(x - meTX) <= 1 && Math.abs(y - meTY) <= 1) continue;
    if (beams.some((b) => Math.abs(b.x - x) <= 4 && Math.abs(b.y - y) <= 4)) continue;
    world.set(x, y, T.RUBBLE);
    done++;
  }
  if (done) {
    recount();
    showPrompt(`The quake dropped ${done} rubble into your bunker!`, 2200);
  }
}

function flowLava(now: number): void {
  const spread: number[] = [];
  for (let y = 60; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (world.get(x, y) !== T.LAVA) continue;
      const below = world.get(x, y + 1);
      if (below === T.AIR && !itemAt(x, y + 1) && Math.random() < 0.35) spread.push((y + 1) * W + x);
      else if (isSolid(below)) for (const dx of [-1, 1]) if (world.get(x + dx, y) === T.AIR && !itemAt(x + dx, y) && Math.random() < 0.08) spread.push(y * W + x + dx);
    }
  }
  for (const i of spread) {
    world.set(i % W, Math.floor(i / W), T.LAVA);
    cooling.set(i, now + 7000);
  }
  for (const [i, at] of cooling) {
    if (now < at) continue;
    cooling.delete(i);
    if (world.get(i % W, Math.floor(i / W)) === T.LAVA) world.set(i % W, Math.floor(i / W), T.STONE);
  }
  if (spread.length) recount();
}

// ---- Messages ----

let bannerTimer = 0;
function banner(html: string, ms: number): void {
  const b = $("banner");
  b.innerHTML = html;
  b.hidden = false;
  window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => (b.hidden = true), ms);
}
let promptUntil = 0;
let promptText = "";
function showPrompt(text: string, ms: number): void {
  promptText = text;
  promptUntil = performance.now() + ms;
}

// ---- Places on the surface ----

type Spot = "truck" | "grocery" | "rocket";
function nearSpot(): Spot | null {
  if (me.y + PH > 1 || mode !== "play") return null;
  const cx = me.x + PW / 2;
  if (cx > TRUCK_X - 4 && cx < TRUCK_X + 40) return "truck";
  if (cx > GROCERY_X - 4 && cx < GROCERY_X + 44) return "grocery";
  if (cx > PAD_X - 4 && cx < PAD_X + 38) return "rocket";
  return null;
}

// ---- Panels ----

const panel = $("panel");
const panelBody = $("panel-body");
const panelTabs = $("panel-tabs");
let bookTab: "cozy" | "food" | "money" | "other" | "upgrades" = "cozy";

function openPanel(title: string): void {
  $("panel-title").textContent = title;
  panelTabs.replaceChildren();
  panelBody.replaceChildren();
  panelBody.className = "panel-body";
  panel.hidden = false;
}
function closePanel(): void {
  panel.hidden = true;
}

function costHtml(c: Cost): string {
  return `<span class="cost${canAfford(c) ? "" : " short"}">${costText(c)}</span>`;
}

function itemIcon(id: string, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  const s = Math.max(w, h) * TS;
  c.width = s;
  c.height = s;
  const ig = c.getContext("2d")!;
  drawItem(ig, id, (s - w * TS) / 2, (s - h * TS) / 2, performance.now());
  return c;
}

function openBook(tab = bookTab): void {
  bookTab = tab;
  openPanel("📖 BUNKER BOOK");
  const tabs: [typeof bookTab, string][] = [
    ["cozy", "🛋 Cozy"],
    ["food", "🍲 Food"],
    ["money", "🛢 Oil"],
    ["other", "🧱 Other"],
    ["upgrades", "⬆ Upgrades"],
  ];
  for (const [id, label] of tabs) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.setAttribute("aria-selected", String(id === tab));
    b.addEventListener("click", () => openBook(id));
    panelTabs.append(b);
  }
  if (tab === "upgrades") {
    for (const u of UPGRADES) {
      const owned = ups.has(u.id);
      const locked = !!u.needs && !ups.has(u.needs);
      const card = document.createElement("div");
      card.className = `card${owned ? " owned" : ""}`;
      const icon = document.createElement("canvas");
      icon.width = 10;
      icon.height = 10;
      const ig = icon.getContext("2d")!;
      px(ig, 2, 2, 6, 6, u.power ? "#9aa3ad" : u.space ? "#4cc76a" : u.food ? "#ff9f43" : "#7df9ff");
      px(ig, 3, 3, 2, 2, "#ffffff");
      const text = document.createElement("div");
      text.innerHTML = `<b>${u.name}</b>${u.blurb}<br>${owned ? "✅ Got it!" : locked ? `🔒 Get the ${UPGRADE.get(u.needs!)!.name} first` : costHtml(u.cost)}`;
      card.append(icon, text);
      if (!owned && !locked) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = "Buy";
        b.disabled = !canAfford(u.cost);
        b.addEventListener("click", () => {
          if (!canAfford(u.cost)) return;
          pay(u.cost);
          ups.add(u.id);
          sfx.build();
          banner(`⬆ ${u.name}!`, 1600);
          save();
          openBook("upgrades");
        });
        card.append(b);
      }
      panelBody.append(card);
    }
    return;
  }
  const tools: ItemDef[] = ITEMS.filter((i) => i.tab === tab);
  for (const d of tools) {
    const card = document.createElement("div");
    card.className = "card";
    const text = document.createElement("div");
    const have = items.filter((p) => p.id === d.id).length;
    text.innerHTML = `<b>${d.name}${have ? ` (${have})` : ""}</b>${d.blurb}<br>${costHtml(d.cost)}`;
    if (d.income && tab === "money" && d.id === "oildrill") {
      const tip = document.createElement("p");
      tip.className = "note";
      tip.style.gridColumn = "1 / -1";
      tip.textContent = `Your oil makes ${big(incomeRate())} coins a second right now.`;
      card.append(tip);
    }
    card.append(itemIcon(d.id, d.w, d.h), text);
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = "Build";
    b.disabled = !canAfford(d.cost);
    b.addEventListener("click", () => startBuilding(d));
    card.append(b);
    panelBody.append(card);
  }
  if (tab === "other") {
    const card = document.createElement("div");
    card.className = "card";
    const icon = document.createElement("canvas");
    icon.width = 10;
    icon.height = 10;
    const ig = icon.getContext("2d")!;
    px(ig, 2, 1, 2, 8, "#8a5a2b");
    px(ig, 4, 6, 4, 3, "#ffd23f");
    const text = document.createElement("div");
    text.innerHTML = "<b>Pick Up</b>Take something back out. You get half its cost back.";
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = "Pick things up";
    b.addEventListener("click", () => startBuilding("remove"));
    card.append(icon, text, b);
    panelBody.append(card);
    // Put your dirt back.
    const dcard = document.createElement("div");
    dcard.className = "card";
    const dtext = document.createElement("div");
    dtext.innerHTML = `<b>Place Dirt</b>Put dirt back to fill holes. Hold the mouse to place lots. (Shortcut: P) You have ${inv.dirt} dirt.`;
    const dicon = document.createElement("canvas");
    dicon.width = TS;
    dicon.height = TS;
    dicon.getContext("2d")!.drawImage(tileCanvas(T.DIRT, 0, 0, 0), 0, 0);
    const db = document.createElement("button");
    db.type = "button";
    db.textContent = "Place dirt";
    db.disabled = inv.dirt <= 0;
    db.addEventListener("click", () => startBuilding("dirt"));
    dcard.append(dicon, dtext, db);
    panelBody.append(dcard);
  }
}

function startBuilding(d: ItemDef | "remove" | "dirt"): void {
  building = d;
  closePanel();
  $("build-bar").hidden = false;
  $("build-name").textContent = d === "remove" ? "🧹 Pick things up" : d === "dirt" ? "🟫 Place dirt (P to stop)" : `🔨 ${d.name} · ${costText(d.cost)}`;
}
function stopBuilding(): void {
  building = null;
  $("build-bar").hidden = true;
}

function openTruck(): void {
  openPanel("🚚 SUPPLY TRUCK");
  panelBody.className = "panel-body list";
  const note = document.createElement("p");
  note.className = "note";
  note.textContent = "\"I'll buy anything shiny before the big rock hits!\" (Dirt is for building, so keep it.)";
  panelBody.append(note);
  let total = 0;
  for (const r of RES) {
    if (r === "dirt") continue;
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `<span><i style="display:inline-block;width:8px;height:8px;background:${RES_COLOR[r]};border:1px solid #000"></i> ${RES_NAME[r]} × ${inv[r]}</span><span>${(inv[r] * SELL[r]).toLocaleString("en-US")} coins</span>`;
    total += inv[r] * SELL[r];
    panelBody.append(row);
  }
  const b = document.createElement("button");
  b.type = "button";
  b.style.marginTop = "12px";
  b.textContent = `💰 Sell it all for ${total.toLocaleString("en-US")} coins`;
  b.disabled = total === 0;
  b.addEventListener("click", () => {
    for (const r of RES) if (r !== "dirt") inv[r] = 0;
    coins += total;
    sfx.coin();
    tut.event("sell", 0);
    save();
    openTruck();
  });
  panelBody.append(b);
}

function openGrocery(): void {
  openPanel("🛒 GROCERY STORE");
  panelBody.className = "panel-body list";
  const note = document.createElement("p");
  note.className = "note";
  note.textContent = `"Everything must go!" ${big(GROCERY.meals)} meals for ${GROCERY.coins} coins.`;
  panelBody.append(note);
  for (const n of [1, 10, 100]) {
    const c = GROCERY.coins * n;
    const b = document.createElement("button");
    b.type = "button";
    b.style.margin = "4px";
    b.textContent = `Buy ${big(GROCERY.meals * n)} meals · ${c.toLocaleString("en-US")} coins`;
    b.disabled = coins < c;
    b.addEventListener("click", () => {
      if (coins < c) return;
      coins -= c;
      meals += GROCERY.meals * n;
      sfx.coin();
      save();
      openGrocery();
    });
    panelBody.append(b);
  }
}

function openRocket(): void {
  openPanel("🚀 ESCAPE ROCKET");
  panelBody.className = "panel-body list";
  const note = document.createElement("p");
  note.className = "note";
  if (rocketBuilt) {
    note.textContent = "Your rocket is ready! When the meteor comes, it blasts off with 1,000 astronauts on board.";
    panelBody.append(note);
    return;
  }
  note.innerHTML = `Build a rocket so a crew of astronauts can escape to space when the meteor comes.<br><br>${costHtml(ROCKET_COST)}`;
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = "🔧 Build the rocket";
  b.disabled = !canAfford(ROCKET_COST);
  b.addEventListener("click", () => {
    if (!canAfford(ROCKET_COST)) return;
    pay(ROCKET_COST);
    rocketBuilt = true;
    sfx.build();
    banner("🚀 The escape rocket is ready!", 2500);
    save();
    openRocket();
  });
  panelBody.append(note, b);
}

$("panel-close").addEventListener("click", closePanel);
panel.addEventListener("click", (e) => {
  if (e.target === panel) closePanel();
});

// ---- Tutorial (your first ever run) ----

interface Step {
  text: string;
  wait?: string; // the thing you have to do
  need?: number;
}
const STEPS: Step[] = [
  { text: "☄️ A GIANT METEOR is going to hit in ONE HOUR. Watch the clock in the top right corner!" },
  { text: "You have to dig a bunker under the town that's big enough for EVERYBODY in the world (8 billion people!), with lots of food, and make it super cozy." },
  { text: "Walk with A and D (or the arrow keys).", wait: "walk" },
  { text: "Go down the ladder into your starter room, then hold S to dig down. Digging down leaves a ladder behind you!", wait: "dig", need: 0 },
  { text: "Hold A or D against the dirt to dig sideways. Every tile you dig out makes room for more people. Dig 6 tiles!", wait: "digcount", need: 6 },
  { text: "Climb ladders with W. Press L to put a ladder anywhere you're standing. Press P to put dirt back!", wait: "climb" },
  { text: "Press B to open your Bunker Book. Build a Mushroom Farm on the floor of your bunker for food!", wait: "build" },
  { text: "Coal, iron, gold and crystals sell for coins at the Supply Truck up top. Walk to it and press E. Spend coins on upgrades in the Bunker Book!", wait: "sell" },
  { text: "Little meteors, earthquakes and lava get worse as the clock runs down. Good luck. The world is counting on you!" },
];
const tut = {
  on: false,
  step: 0,
  count: 0,
  start(): void {
    this.on = true;
    this.step = 0;
    this.count = 0;
    this.show();
  },
  show(): void {
    const s = STEPS[this.step];
    if (!s) return this.finish();
    $("tutorial").hidden = false;
    $("tut-text").textContent = `${this.step + 1}/${STEPS.length} · ${s.text}`;
    $("tut-next").hidden = !!s.wait;
    $("tut-next").textContent = this.step === STEPS.length - 1 ? "Let's go! ☄️" : "Next ▶";
  },
  next(): void {
    this.step++;
    this.count = 0;
    sfx.pop();
    this.show();
  },
  event(kind: string, y: number): void {
    if (!this.on) return;
    const s = STEPS[this.step];
    if (!s?.wait) return;
    if (s.wait === "dig" && kind === "dig" && y >= (s.need ?? 0)) return this.next();
    if (s.wait === "digcount" && kind === "dig" && ++this.count >= (s.need ?? 1)) return this.next();
    if (s.wait === kind && s.wait !== "dig" && s.wait !== "digcount") this.next();
  },
  finish(): void {
    this.on = false;
    $("tutorial").hidden = true;
    localStorage.setItem(TUT_KEY, "true");
  },
};
$("tut-next").addEventListener("click", () => tut.next());
$("tut-skip").addEventListener("click", () => tut.finish());

// ---- The end of the world ----

let endT = 0;
let rushers: { p: Person; x: number; dir: number; step: number }[] = [];
let rushSpawn = 0;
let goingIn = 0;
let hatchShut = false;
let rocketY = 0;
let impactDone = false;

function startEnding(): void {
  if (mode !== "play") return;
  mode = "ending";
  paused = false;
  $("pause").hidden = true;
  closePanel();
  stopBuilding();
  tut.on && tut.finish();
  endT = 0;
  rushers = [];
  rushSpawn = 0;
  goingIn = 0;
  hatchShut = false;
  rocketY = 0;
  impactDone = false;
  left = 0;
  rocks = [];
  sfx.alarm();
  banner("☄️ THE METEOR IS HERE! ☄️<br>EVERYBODY INTO THE BUNKER!", 4500);
}

function computeResult(): Result {
  const cap = capacity();
  const saved = Math.min(cap, WORLD_PEOPLE);
  const cozy = cozyScore();
  const days = saved ? meals / (saved * 3) : 0;
  let stars = 0;
  stars += saved >= WORLD_PEOPLE ? 3 : saved >= 1e9 ? 2 : saved >= 1e6 ? 1 : 0;
  stars += days >= 365 ? 3 : days >= 30 ? 2 : days >= 1 ? 1 : 0;
  stars += cozy >= 500 ? 3 : cozy >= 150 ? 2 : cozy >= 40 ? 1 : 0;
  return { saved, capacity: cap, meals, cozy, rocket: rocketBuilt, stars };
}

function updateEnding(dt: number, now: number): void {
  endT += dt;
  const res = result ?? computeResult();
  // Everybody runs into the bunker.
  if (endT < 5.2) {
    rushSpawn -= dt;
    while (rushSpawn <= 0) {
      rushSpawn += 0.05;
      const fromLeft = Math.random() < 0.5;
      rushers.push({ p: randomPerson(Math.random), x: fromLeft ? cam.x - 8 : cam.x + VW + 8, dir: fromLeft ? 1 : -1, step: 0 });
    }
  }
  const hx = HATCH_X * TS + 2;
  for (const r of rushers) {
    r.x += r.dir * 95 * dt;
    r.step += dt * 12;
  }
  const before = rushers.length;
  rushers = rushers.filter((r) => (r.dir > 0 ? r.x < hx : r.x > hx));
  goingIn += before - rushers.length;
  walkers.length = 0;
  if (endT > 5.4 && !hatchShut) {
    hatchShut = true;
    rushers = [];
    beep(200, 0.3, "square", 0.08, -100);
  }
  // The rocket blasts off.
  if (rocketBuilt && endT > 5.8 && endT < 11) {
    rocketY += (endT - 5.8) * 260 * dt;
    if (Math.random() < 0.9) bits.push({ x: ROCKET_X + (Math.random() - 0.5) * 6, y: -rocketY, vx: (Math.random() - 0.5) * 40, vy: 30, life: 1.4, max: 1.4, c: Math.random() < 0.5 ? "#d9d9d9" : "#9aa3ad", grav: -10 });
    if (endT < 6) banner("🚀 The escape rocket blasts off!", 2200);
  }
  // BOOM.
  if (endT > 9.4 && !impactDone) {
    impactDone = true;
    burnt = true;
    flash = 1.6;
    flashColor = "#ffffff";
    shake = 3.5;
    sfx.boom();
    window.setTimeout(() => sfx.boom(), 200);
    window.setTimeout(() => sfx.rumble(), 400);
    for (let x = 0; x < W; x++) {
      if (world.get(x, 0) !== T.AIR) world.set(x, 0, T.SCORCHED);
      if (world.get(x, 1) === T.DIRT && Math.random() < 0.4) world.set(x, 1, T.SCORCHED);
    }
    for (let i = 0; i < 160; i++) {
      bits.push({ x: hx + (Math.random() - 0.5) * 40, y: -4, vx: (Math.random() - 0.5) * 420, vy: -Math.random() * 300, life: 2.2, max: 2.2, c: ["#ff7a1a", "#ffd23f", "#ff3d1f", "#5a4a42", "#ffffff"][i % 5]!, grav: 260 });
    }
  }
  if (impactDone && Math.random() < 0.8) {
    const fx = cam.x + Math.random() * VW;
    bits.push({ x: fx, y: -2, vx: (Math.random() - 0.5) * 10, vy: -20 - Math.random() * 30, life: 1.2, max: 1.2, c: Math.random() < 0.5 ? "#ff7a1a" : "#3a2c28", grav: -15 });
  }
  if (endT > 13.5 && endT < 14) banner(res.saved > 0 ? "...but down in the bunker,<br>everybody is safe. 💤" : "...nobody fit in the bunker. 😬", 3500);
  // Camera: watch the hatch, then go down into the bunker.
  const targetY = endT < 13 ? -120 : Math.min(H * TS - VH, 40);
  cam.x += (HATCH_X * TS - VW / 2 - cam.x) * Math.min(1, dt * 3);
  cam.y += (targetY - cam.y) * Math.min(1, dt * (endT < 13 ? 3 : 1.2));
  if (endT > 18) {
    result = res;
    const best = Number(localStorage.getItem(BEST_KEY)) || 0;
    if (res.stars > best) localStorage.setItem(BEST_KEY, String(res.stars));
    save();
    showResults();
  }
  void now;
}

function showResults(): void {
  if (!result) return;
  mode = "results";
  $("back-to-results").hidden = true;
  const r = result;
  const days = r.saved ? r.meals / (r.saved * 3) : 0;
  const titles = ["The world ended. Oops.", "Well... somebody made it.", "Not bad, bunker builder!", "Pretty good bunker!", "Great bunker!", "Awesome bunker!", "AMAZING bunker!", "LEGENDARY bunker!", "Almost perfect!!", "PERFECT. You saved the world!"];
  $("res-title").textContent = titles[r.stars] ?? "THE WORLD ENDED";
  $("res-stars").textContent = "★".repeat(r.stars) + "☆".repeat(9 - r.stars);
  const daysText = days >= 1e6 ? `${big(days)} days` : days >= 365 ? `${(days / 365).toFixed(days >= 3650 ? 0 : 1)} years` : days >= 1 ? `${Math.floor(days)} days` : days > 0 ? "less than a day" : "no food at all";
  const missed = WORLD_PEOPLE - r.saved;
  $("res-body").innerHTML = `
    <div class="line">🌍 People saved: <span class="big">${big(r.saved)}</span><br>${missed > 0 ? `😢 ${big(missed)} people didn't fit.` : "🎉 EVERYBODY in the world fit!"}</div>
    <div class="line">🍲 Food: <span class="big">${big(r.meals)} meals</span><br>That lasts everybody ${daysText}.</div>
    <div class="line">🛋 Cozy: <span class="big">${r.cozy}</span> (${cozyWord(r.cozy)})</div>
    ${r.rocket ? '<div class="line">🚀 Your rocket got 1,000 astronauts to space!</div>' : ""}
    <div class="line">⭐ Best ever: ${Math.max(r.stars, Number(localStorage.getItem(BEST_KEY)) || 0)} / 9 stars</div>`;
  $("results").hidden = false;
}

$("look").addEventListener("click", () => {
  $("results").hidden = true;
  mode = "look";
  $("back-to-results").hidden = false;
  banner("Drag or use the arrow keys to look around.", 2500);
});
$("back-to-results").addEventListener("click", showResults);
$("again").addEventListener("click", () => {
  $("results").hidden = true;
  newRun();
  location.reload();
});

// ---- Pause ----

function setPaused(p: boolean): void {
  if (mode !== "play") return;
  paused = p;
  $("pause").hidden = !p;
}
$("pause-btn").addEventListener("click", () => setPaused(true));
$("resume").addEventListener("click", () => setPaused(false));
$("end-now").addEventListener("click", () => {
  if (confirm("Bring the giant meteor RIGHT NOW? Your run will end.")) startEnding();
});
$("new-run").addEventListener("click", () => {
  if (!confirm("Start a brand new run? This bunker will be gone forever.")) return;
  newRun();
  location.reload();
});
$("replay-tut").addEventListener("click", () => {
  setPaused(false);
  tut.start();
});
$("book-btn").addEventListener("click", () => (panel.hidden ? openBook() : closePanel()));
$("ladder-btn").addEventListener("click", toggleLadder);
$("dirt-btn").addEventListener("click", () => (building === "dirt" ? stopBuilding() : startBuilding("dirt")));
const soundBtn = $("sound-btn");
function syncSound(): void {
  soundBtn.textContent = soundOn ? "🔊" : "🔇";
  soundBtn.setAttribute("aria-pressed", String(soundOn));
}
soundBtn.addEventListener("click", () => {
  soundOn = !soundOn;
  localStorage.setItem("eotw-sound", soundOn ? "on" : "off");
  syncSound();
});
syncSound();

/** Stuck in a hole? Zoom back up to the bunker hatch. */
function unstuck(): void {
  if (mode !== "play") return;
  me.x = HATCH_X * TS + 1;
  me.y = -PH;
  me.vx = me.vy = 0;
  stopBuilding();
  flash = 0.5;
  flashColor = "#7df9ff";
  beep(660, 0.15, "triangle", 0.06, 400);
  showPrompt("Whoosh! Back to the hatch.", 1500);
}
$("stuck-btn").addEventListener("click", unstuck);

function toggleLadder(): void {
  if (mode !== "play") return;
  const cx = Math.floor((me.x + PW / 2) / TS);
  const cy = Math.floor((me.y + PH - 2) / TS);
  if (world.get(cx, cy) !== T.AIR) return;
  world.setLadder(cx, cy, !world.ladder(cx, cy));
  sfx.pop();
}

// ---- Keyboard and mouse ----

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if ((e.target as HTMLElement).tagName === "INPUT") return;
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  if (k === "escape") {
    if (building) return stopBuilding();
    if (!panel.hidden) return closePanel();
    return setPaused(!paused);
  }
  if (inMenu) return;
  if (mode !== "play" || paused) {
    keys.add(k);
    return;
  }
  if (!panel.hidden && k !== "b") return;
  keys.add(k);
  if (e.repeat) return;
  if (k === "b") panel.hidden ? openBook() : closePanel();
  if (k === "l") toggleLadder();
  if (k === "h") unstuck();
  if (k === "p") building === "dirt" ? stopBuilding() : startBuilding("dirt");
  if (k === "e") {
    const s = nearSpot();
    if (s === "truck") openTruck();
    if (s === "grocery") openGrocery();
    if (s === "rocket") openRocket();
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());

function toCanvas(e: PointerEvent): void {
  const r = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - r.left) / r.width) * VW;
  mouse.y = ((e.clientY - r.top) / r.height) * VH;
}
let lookDrag: { x: number; y: number; cx: number; cy: number } | null = null;
canvas.addEventListener("pointerdown", (e) => {
  if (inMenu) return;
  toCanvas(e);
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // Some pointers can't be captured. That's fine.
  }
  if (mode === "look") {
    lookDrag = { x: mouse.x, y: mouse.y, cx: cam.x, cy: cam.y };
    return;
  }
  if (e.button === 2) {
    stopBuilding();
    return;
  }
  mouse.down = true;
  if (building && mode === "play" && !paused) tryPlace();
});
canvas.addEventListener("pointermove", (e) => {
  toCanvas(e);
  mouse.inside = true;
  if (lookDrag) {
    cam.x = lookDrag.cx - (mouse.x - lookDrag.x);
    cam.y = lookDrag.cy - (mouse.y - lookDrag.y);
  }
});
canvas.addEventListener("pointerleave", () => (mouse.inside = false));
const up = (): void => {
  mouse.down = false;
  lookDrag = null;
};
canvas.addEventListener("pointerup", up);
canvas.addEventListener("pointercancel", up);
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

// ---- Drawing ----

function skyColors(p: number): [string, string] {
  // Blue sky → orange → angry red as the meteor gets close.
  const mix = (a: number[], b: number[], k: number): string => `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * k)).join(",")})`;
  const top = [[74, 150, 240], [240, 120, 50], [70, 10, 10]];
  const bottom = [[170, 220, 255], [255, 190, 110], [200, 50, 20]];
  const seg = p < 0.6 ? 0 : 1;
  const k = seg === 0 ? p / 0.6 : (p - 0.6) / 0.4;
  return [mix(top[seg]!, top[seg + 1]!, k), mix(bottom[seg]!, bottom[seg + 1]!, k)];
}

function draw(now: number): void {
  const p = burnt ? 1 : 1 - left / RUN_MS;
  const sx = shake > 0 ? Math.round((Math.random() - 0.5) * 6 * Math.min(1, shake)) : 0;
  const sy = shake > 0 ? Math.round((Math.random() - 0.5) * 6 * Math.min(1, shake)) : 0;
  const cx = Math.round(cam.x) + sx;
  const cy = Math.round(cam.y) + sy;

  // Sky.
  const [top, bottom] = skyColors(burnt ? 1 : p);
  const grad = g.createLinearGradient(0, -cy - 200, 0, -cy);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, VW, VH);
  if (p > 0.55) {
    // Stars come out as the sky goes dark red.
    for (let i = 0; i < 30; i++) px(g, Math.floor(hash(i, 3) * VW), Math.floor(hash(i, 7) * 120) - cy - 260, 1, 1, `rgba(255,240,220,${Math.min(1, (p - 0.55) * 3)})`);
  }
  // Clouds.
  for (let i = 0; i < 5; i++) {
    const cxl = ((hash(i, 1) * 900 + now / (60 + i * 15)) % 900) - 120 - cx * 0.3;
    const cyl = -cy - 230 + hash(i, 2) * 90;
    const cc = burnt ? "rgba(40,30,30,0.7)" : `rgba(255,255,255,${0.75 - p * 0.4})`;
    px(g, cxl, cyl, 30, 6, cc);
    px(g, cxl + 6, cyl - 4, 16, 4, cc);
  }
  // The giant meteor.
  if (!burnt) {
    let mr = 4 + p * p * 70;
    let mxs = VW * 0.72 - p * 50;
    let mys = -cy - 88 + p * 30;
    if (mode === "ending") {
      const k = Math.max(0, Math.min(1, (endT - 6.2) / 3.2));
      mr += k * 60;
      mxs += (HATCH_X * TS - cx - mxs) * k * k;
      mys += (-cy - mys) * k * k;
    }
    drawMeteor(g, Math.round(mxs), Math.round(mys), Math.round(mr), now);
  }

  // Town buildings.
  for (const h of HOUSES) drawHouse(g, h.x - cx, -cy, h.w, h.h, h.wall, h.roof, burnt, h.x);
  drawGrocery(g, GROCERY_X - cx, -cy, burnt);
  drawTruck(g, TRUCK_X - cx, -cy, burnt);
  drawPad(g, PAD_X - cx, -cy);
  if (rocketBuilt && rocketY < 400) drawRocket(g, ROCKET_X - cx, -cy - 3 - rocketY, mode === "ending" && endT > 5.8, now);
  // Signs.
  g.font = "6px monospace";
  if (!burnt) {
    signText("SELL", TRUCK_X + 18 - cx, -cy - 24);
    signText("FOOD", GROCERY_X + 20 - cx, -cy - 36);
    signText(rocketBuilt ? "" : "ROCKET?", PAD_X + 17 - cx, -cy - 10);
  }

  // Tiles.
  const tx0 = Math.floor(cx / TS) - 1;
  const ty0 = Math.floor(cy / TS) - 1;
  const tx1 = tx0 + VW / TS + 3;
  const ty1 = ty0 + VH / TS + 3;
  for (let ty = Math.max(0, ty0); ty <= Math.min(H - 1, ty1); ty++) {
    for (let tx = Math.max(0, tx0); tx <= Math.min(W - 1, tx1); tx++) {
      const t = world.get(tx, ty);
      const x = tx * TS - cx;
      const y = ty * TS - cy;
      if (t === T.AIR) {
        if (ty >= 1) g.drawImage(wallCanvas(tx, ty), x, y);
        continue;
      }
      g.drawImage(tileCanvas(t, tx, ty, now), x, y);
      // Dark edges where the ground meets a hole.
      if (world.get(tx, ty - 1) === T.AIR && ty > 0) px(g, x, y, TS, 1, "rgba(0,0,0,0.25)");
      if (world.get(tx - 1, ty) === T.AIR) px(g, x, y, 1, TS, "rgba(0,0,0,0.3)");
      if (world.get(tx + 1, ty) === T.AIR) px(g, x + TS - 1, y, 1, TS, "rgba(0,0,0,0.3)");
      if (world.get(tx, ty + 1) === T.AIR) px(g, x, y + TS - 1, TS, 1, "rgba(0,0,0,0.45)");
    }
  }
  // The hatch lid.
  if (hatchShut || burnt) {
    px(g, HATCH_X * TS - cx - 1, -cy - 2, TS + 2, 3, "#6f7480");
    px(g, HATCH_X * TS - cx + 3, -cy - 3, 4, 1, "#9aa3ad");
  } else {
    px(g, HATCH_X * TS - cx - 2, -cy - 1, 2, 2, "#9aa3ad");
    px(g, HATCH_X * TS - cx + TS, -cy - 1, 2, 2, "#9aa3ad");
  }
  // Ladders.
  for (let ty = Math.max(0, ty0); ty <= Math.min(H - 1, ty1); ty++)
    for (let tx = Math.max(0, tx0); tx <= Math.min(W - 1, tx1); tx++) if (world.ladder(tx, ty)) drawLadder(g, tx * TS - cx, ty * TS - cy);
  // Your stuff.
  for (const it of items) {
    const d = ITEM.get(it.id)!;
    if (it.x + d.w < tx0 || it.x > tx1 || it.y + d.h < ty0 || it.y > ty1) continue;
    drawItem(g, it.id, it.x * TS - cx, it.y * TS - cy, now);
  }
  // Everybody, safe in the bunker, after the meteor.
  if ((mode === "ending" && endT > 12) || mode === "look" || mode === "results") drawSleepers(tx0, ty0, tx1, ty1, cx, cy);

  // Townspeople.
  for (const w of walkers) drawPerson(g, w.p, Math.round(w.x - cx), -cy - 8, Math.floor(w.x / 4), w.dir < 0);
  for (const r of rushers) drawPerson(g, r.p, Math.round(r.x - cx), -cy - 8, Math.floor(r.step), r.dir < 0);

  // You.
  if (mode === "play") {
    const frame = me.digging ? 4 : me.onLadder && !me.onGround ? 3 : Math.abs(me.vx) > 0 && me.onGround ? 1 + (Math.floor(me.walkT * 8) % 2) : 0;
    if (!(me.stunned > 0 && Math.floor(now / 80) % 2)) drawMe(g, Math.round(me.x) - cx, Math.round(me.y) - cy, me.facing, frame, now, power());
    if (me.stunned > 0) for (let i = 0; i < 3; i++) px(g, Math.round(me.x) - cx + 3 + Math.cos(now / 120 + i * 2) * 5, Math.round(me.y) - cy - 3 + Math.sin(now / 120 + i * 2) * 2, 1, 1, "#ffd23f");
  }

  // Little meteors.
  for (const r of rocks) {
    px(g, r.x - cx - 2, r.y - cy - 2, 5, 5, "#5e4a42");
    px(g, r.x - cx - 2, r.y - cy + 1, 3, 2, "#ff7a1a");
    px(g, r.x - cx - 1, r.y - cy - 1, 1, 1, "#8a7a70");
  }
  for (const b of bits) {
    g.globalAlpha = Math.max(0, b.life / b.max);
    px(g, b.x - cx, b.y - cy, 1, 1, b.c);
  }
  g.globalAlpha = 1;

  drawDark(tx0, ty0, tx1, ty1, cx, cy, now);

  // Digging cracks and the build ghost go on top of the dark.
  if (digTarget) drawCracks(g, digTarget.x * TS - cx, digTarget.y * TS - cy, digT / digNeed(world.get(digTarget.x, digTarget.y)));
  if (building && mouse.inside && mode === "play") drawGhost(cx, cy, now);
  if (mode === "play" && !building && mouse.inside) {
    const mtx = Math.floor((mouse.x + cx) / TS);
    const mty = Math.floor((mouse.y + cy) / TS);
    const d = Math.hypot(mtx * TS + 5 - (me.x + PW / 2), mty * TS + 5 - (me.y + PH / 2));
    if (d <= 24 && isSolid(world.get(mtx, mty))) {
      g.strokeStyle = canDig(world.get(mtx, mty)) && !buildingOn(mtx, mty) ? "rgba(255,255,255,0.6)" : "rgba(255,80,60,0.7)";
      g.strokeRect(mtx * TS - cx + 0.5, mty * TS - cy + 0.5, TS - 1, TS - 1);
    }
  }

  if (flash > 0) {
    g.globalAlpha = Math.min(1, flash);
    g.fillStyle = flashColor;
    g.fillRect(0, 0, VW, VH);
    g.globalAlpha = 1;
  }
}

function signText(text: string, x: number, y: number): void {
  if (!text) return;
  g.font = "bold 7px monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const w = Math.ceil(g.measureText(text).width) + 6;
  px(g, Math.round(x - w / 2), Math.round(y - 5), w, 10, "rgba(20,8,4,0.8)");
  g.fillStyle = "#ffd23f";
  g.fillText(text, Math.round(x), Math.round(y) + 0.5);
}

const sleeperR = new Map<number, Person>();
function drawSleepers(tx0: number, ty0: number, tx1: number, ty1: number, cx: number, cy: number): void {
  const res = result ?? computeResult();
  if (!res.saved) return;
  const fill = Math.min(1, 0.25 + res.saved / WORLD_PEOPLE);
  for (let ty = Math.max(1, ty0); ty <= Math.min(H - 2, ty1); ty++) {
    for (let tx = Math.max(1, tx0); tx <= Math.min(W - 2, tx1); tx++) {
      if (world.get(tx, ty) !== T.AIR || !isSolid(world.get(tx, ty + 1)) || itemAt(tx, ty)) continue;
      if (hash(tx * 3, ty * 5) > fill * 0.7) continue;
      const key = ty * W + tx;
      let p = sleeperR.get(key);
      if (!p) sleeperR.set(key, (p = randomPerson(rng(key + 1))));
      drawPerson(g, p, tx * TS - cx + 2, ty * TS - cy + 2, 0, hash(tx, ty) < 0.5, hash(ty, tx) < 0.6);
    }
  }
}

function drawGhost(cx: number, cy: number, now: number): void {
  if (!building) return;
  if (building === "dirt") {
    const s = dirtSpot();
    if (world.get(s.x, s.y) !== T.AIR || s.y < 0) return;
    g.globalAlpha = 0.6;
    g.drawImage(tileCanvas(T.DIRT, s.x, s.y, now), s.x * TS - cx, s.y * TS - cy);
    g.globalAlpha = 1;
    g.strokeStyle = s.why ? "#ff5a3c" : "#4cc76a";
    g.strokeRect(s.x * TS - cx + 0.5, s.y * TS - cy + 0.5, TS - 1, TS - 1);
    return;
  }
  if (building === "remove") {
    const tx = Math.floor((mouse.x + cx) / TS);
    const ty = Math.floor((mouse.y + cy) / TS);
    const p = itemAt(tx, ty);
    if (p) {
      const d = ITEM.get(p.id)!;
      g.strokeStyle = "#ff6b5a";
      g.strokeRect(p.x * TS - cx + 0.5, p.y * TS - cy + 0.5, d.w * TS - 1, d.h * TS - 1);
    }
    return;
  }
  const d = building;
  const s = placeSpot(d);
  g.globalAlpha = 0.75;
  drawItem(g, d.id, s.x * TS - cx, s.y * TS - cy, now);
  g.globalAlpha = 1;
  g.strokeStyle = s.ok ? "#4cc76a" : "#ff5a3c";
  g.strokeRect(s.x * TS - cx + 0.5, s.y * TS - cy + 0.5, d.w * TS - 1, d.h * TS - 1);
  if (!s.ok && performance.now() > promptUntil - 200) showPrompt(s.why, 300);
}

/** Underground is dark. Your headlamp, lamps, fires and lava light it up. */
function drawDark(tx0: number, ty0: number, tx1: number, ty1: number, cx: number, cy: number, now: number): void {
  if (ty1 < 1) return;
  const lights: [number, number, number][] = [];
  if (mode === "play") lights.push([(me.x + PW / 2) / TS, (me.y + 3) / TS, ups.has("helmet") ? 10 : 5.5]);
  for (const it of items) {
    const d = ITEM.get(it.id)!;
    if (d.light) lights.push([it.x + d.w / 2, it.y + d.h / 2, d.light]);
  }
  const afterGlow = mode !== "play" ? 4 : 0; // after the meteor, the bunker lights come on
  for (let ty = Math.max(1, ty0); ty <= Math.min(H - 1, ty1); ty++) {
    for (let tx = Math.max(0, tx0); tx <= Math.min(W - 1, tx1); tx++) {
      // Light from the sky, down open holes.
      let light = 0;
      let open = true;
      for (let y = 0; y <= ty && open; y++) if (world.get(tx, y) !== T.AIR) open = false;
      if (open) light = Math.max(0, 1 - ty * 0.09);
      else light = Math.max(0, 0.75 - (ty - 1) * 0.22);
      if (world.get(tx, ty) === T.LAVA) light = 1;
      for (const [lx, ly, r] of lights) {
        const d = Math.hypot(tx + 0.5 - lx, ty + 0.5 - ly);
        if (d < r) light = Math.max(light, 1 - d / r);
      }
      if (afterGlow && world.get(tx, ty) === T.AIR) light = Math.max(light, 0.55);
      // Lava glows on what's near it.
      if (light < 0.6) {
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (world.get(tx + i, ty + j) === T.LAVA) light = Math.max(light, 0.55 - Math.hypot(i, j) * 0.15 + Math.sin(now / 300) * 0.04);
      }
      const dark = Math.round((1 - Math.min(1, light)) * 5) / 5;
      if (dark <= 0) continue;
      g.fillStyle = `rgba(6,3,10,${dark * 0.93})`;
      g.fillRect(tx * TS - cx, ty * TS - cy, TS, TS);
    }
  }
}

// ---- HUD ----

const invEl = $("inv");
const timerEl = $("timer");
function fmtTime(ms: number): string {
  ms = Math.max(0, ms);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const cs = Math.floor((ms % 1000) / 10);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}
let lastInv = "";
function updateHud(): void {
  timerEl.textContent = fmtTime(left);
  timerEl.classList.toggle("late", left < 5 * 60_000 && !burnt);
  const cap = capacity();
  $("fits").textContent = big(cap);
  ($("fits-bar") as HTMLElement).style.width = `${Math.min(100, (cap / WORLD_PEOPLE) * 100)}%`;
  $("food").textContent = big(meals);
  const rate = foodRate();
  $("food-rate").textContent = rate ? `+${big(rate)}/s` : "";
  const cozy = cozyScore();
  $("cozy").textContent = String(cozy);
  $("cozy-word").textContent = cozyWord(cozy);
  $("tool-name").textContent = `⛏ ${toolName()}`;
  const oil = incomeRate();
  const invKey = `${coins}|${Math.round(oil)}|${RES.map((r) => inv[r]).join(",")}`;
  if (invKey !== lastInv) {
    lastInv = invKey;
    invEl.innerHTML =
      `<span class="chip coins">🪙 ${coins.toLocaleString("en-US")}${oil ? ` <small>🛢+${big(oil)}/s</small>` : ""}</span>` +
      RES.filter((r) => inv[r] > 0 || r === "dirt")
        .map((r) => `<span class="chip" title="${RES_NAME[r]}"><i style="background:${RES_COLOR[r]}"></i>${inv[r]}</span>`)
        .join("");
  }
  // What you can do here.
  const pr = $("prompt");
  const spot = nearSpot();
  let text = performance.now() < promptUntil ? promptText : "";
  if (!text && spot && panel.hidden) text = spot === "truck" ? "Press E to sell at the Supply Truck" : spot === "grocery" ? "Press E to buy food" : rocketBuilt ? "Press E to check your rocket" : "Press E to build an escape rocket";
  pr.hidden = !text || mode !== "play";
  pr.textContent = text;
}

// ---- Time warnings ----

function warnings(): void {
  const w: [number, string, string][] = [
    [30 * 60_000, "30", "⏰ 30 MINUTES LEFT!"],
    [10 * 60_000, "10", "⏰ 10 MINUTES LEFT!"],
    [5 * 60_000, "5", "⏰ 5 MINUTES! The meteor is HUGE!"],
    [60_000, "1", "⏰ ONE MINUTE!!! Finish up!"],
  ];
  for (const [ms, id, text] of w) {
    if (left <= ms && left > ms - 60_000 && !said.has(id)) {
      said.add(id);
      banner(text, 3500);
      sfx.alarm();
    }
  }
  if (left <= 10_000 && left > 0) {
    const s = String(Math.ceil(left / 1000));
    if (!said.has(`c${s}`)) {
      said.add(`c${s}`);
      banner(`<span style="font-size:40px">${s}</span>`, 900);
      beep(440, 0.12, "square", 0.06);
    }
  }
}

// ---- The loop ----

let last = performance.now();
let saveT = 0;
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!paused && !inMenu) step(dt, now);
  draw(now);
  updateHud();
  requestAnimationFrame(frame);
}

function step(dt: number, now: number): void {
  shake = Math.max(0, shake - dt);
  flash = Math.max(0, flash - dt * 1.5);
  me.stunned = Math.max(0, me.stunned - dt);
  for (const b of bits) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += b.grav * dt;
    b.life -= dt;
  }
  bits = bits.filter((b) => b.life > 0);
  if (bits.length > 600) bits.splice(0, bits.length - 600);
  for (const w of walkers) {
    if (w.pause > 0) {
      w.pause -= dt;
      continue;
    }
    w.x += w.dir * w.speed * dt;
    if (w.x < 12 || w.x > W * TS - 20 || Math.random() < dt * 0.15) {
      w.dir *= -1;
      w.x = Math.max(12, Math.min(W * TS - 20, w.x));
      if (Math.random() < 0.4) w.pause = 1 + Math.random() * 2;
    }
  }

  if (mode === "play") {
    left -= dt * 1000;
    meals += foodRate() * dt;
    coinBits += incomeRate() * dt;
    if (coinBits >= 1) {
      coins += Math.floor(coinBits);
      coinBits -= Math.floor(coinBits);
    }
    moveMe(dt);
    if (building === "dirt" && mouse.down && mouse.inside) placeDirt(false);
    updateDig(dt);
    updateDisasters(dt, now);
    warnings();
    // Camera follows you.
    const tx = me.x + PW / 2 - VW / 2;
    const ty = me.y + PH / 2 - VH / 2 - 10;
    cam.x += (tx - cam.x) * Math.min(1, dt * 6);
    cam.y += (ty - cam.y) * Math.min(1, dt * 6);
    saveT += dt;
    if (saveT > 3) {
      saveT = 0;
      save();
    }
    if (left <= 0) startEnding();
  } else if (mode === "ending") {
    updateEnding(dt, now);
  } else if (mode === "look") {
    const sp = 160 * dt;
    if (LEFT()) cam.x -= sp;
    if (RIGHT()) cam.x += sp;
    if (UP()) cam.y -= sp;
    if (DOWN()) cam.y += sp;
  }
  cam.x = Math.max(0, Math.min(W * TS - VW, cam.x));
  cam.y = Math.max(-260, Math.min(H * TS - VH, cam.y));
}

window.addEventListener("beforeunload", () => mode === "play" && save());
document.addEventListener("visibilitychange", () => document.hidden && mode === "play" && save());

// ---- Go! ----

if (!load()) newRun();
groundUnderBuildings();
recount();
if (result) {
  burnt = true;
  walkers.length = 0;
  hatchShut = true;
}

// ---- Main menu ----

function openMenu(): void {
  inMenu = true;
  paused = false;
  $("pause").hidden = true;
  $("results").hidden = true;
  closePanel();
  stopBuilding();
  keys.clear();
  if (mode === "look") mode = "results";
  document.body.classList.add("in-menu");
  $("main-menu").hidden = false;
  // Behind the menu: the town, with the meteor in the sky.
  cam.x = HATCH_X * TS - VW / 2;
  cam.y = -125;
  const started = left < RUN_MS - 2000;
  $("menu-play").textContent = result ? "⭐ SEE RESULTS" : started ? "▶ KEEP DIGGING" : "▶ PLAY";
  $("menu-tag").textContent = result ? "The world already ended. Start a new run?" : started ? `Your bunker is waiting. ☄️ ${fmtTime(left).slice(0, -3)} left` : "A giant meteor hits in one hour.";
  $("menu-new").hidden = !started && !result;
  const best = Number(localStorage.getItem(BEST_KEY)) || 0;
  $("menu-best").textContent = best ? `Best ever: ${"★".repeat(best)}${"☆".repeat(9 - best)}` : "";
}

function play(): void {
  inMenu = false;
  document.body.classList.remove("in-menu");
  $("main-menu").hidden = true;
  if (result) {
    cam.y = 40;
    showResults();
    return;
  }
  cam.x = me.x - VW / 2;
  cam.y = me.y - VH / 2;
  if (localStorage.getItem(TUT_KEY) !== "true") tut.start();
}

$("menu-play").addEventListener("click", play);
$("menu-new").addEventListener("click", () => {
  if (!confirm("Start a brand new run? Your bunker will be gone forever.")) return;
  newRun();
  location.reload();
});
$("menu-lore").addEventListener("click", () => ($("lore").hidden = false));
$("lore-back").addEventListener("click", () => ($("lore").hidden = true));
$("to-menu").addEventListener("click", () => {
  save();
  openMenu();
});

openMenu();
requestAnimationFrame(frame);
