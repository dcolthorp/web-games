// Catcoon: make cats, sell them, give them away. Cats you keep sit on the
// shelves of your store and make money every second. The 🐾 Cats button opens
// the cat book: every cat you've made, collected, gave and sold.
// Every 50 hearts (from giving cats away) gives you a heart lucky block. Opening
// one makes a Loveing❤️ cat, the best kind, which you can only get from blocks.
// Drag a Loveing cat onto another of the same level to merge them into the next
// level: pink ❤️, then blue 💙, purple 💜, yellow 💛, and rainbow 🌈 at the top.
// Normal cats merge too: two commons make a rare, two rares a super, two supers a
// legendary. Legendary is as high as normal cats go: Loveing only comes from blocks.

import { saveFileNow } from "../../shared/saveFile";

type Rarity =
  | "common" | "rare" | "super" | "legendary"
  | "loveing" | "superLoveing" | "ultraLoveing" | "megaLoveing" | "rainbowLoveing";

// The Loveing levels, in merge order. Two of one level make one of the next.
const LOVE_LEVELS: Rarity[] = ["loveing", "superLoveing", "ultraLoveing", "megaLoveing", "rainbowLoveing"];
type Pattern = "Plain" | "Stripes" | "Spots" | "Tuxedo" | "Calico";
type CatStatus = "store" | "sold" | "gave" | "merged";

interface CatColor {
  name: string;
  rarity: Rarity;
  fill: string;
  dark: string;
  tail?: string;
  /** Colors of the floating hearts on Loveing cats. */
  hearts?: string[];
}

interface Cat {
  id: number;
  name: string;
  color: string;
  pattern: Pattern;
  eyes: string;
  status: CatStatus;
  madeAt: number;
  earned: number;
  soldFor?: number;
  gaveTo?: string;
  mergedInto?: number;
}

// What the ↩️ Undo button can take back. Newest is last.
type UndoStep =
  | { kind: "make"; catId: number; cost: number }
  | { kind: "copy"; catId: number; cost: number }
  | { kind: "block"; catId: number }
  | { kind: "sell"; catId: number; price: number }
  | { kind: "give"; catId: number; hearts: number }
  | { kind: "shelves"; cost: number }
  | { kind: "rename"; catId: number; oldName: string }
  | { kind: "merge"; catId: number; fromIds: [number, number] };

const UNDO_LIMIT = 20;

interface Save {
  coins: number;
  hearts: number;
  blocksOpened: number;
  undo: UndoStep[];
  shelves: number;
  nextId: number;
  cats: Cat[];
}

const SAVE_KEY = "catcoon-save-v1";
const START_COINS = 30;
const START_SHELVES = 6;

const COLORS: CatColor[] = [
  { name: "Orange", rarity: "common", fill: "#f28b30", dark: "#b8561a" },
  { name: "Gray", rarity: "common", fill: "#9a9aa6", dark: "#5e5e6a" },
  { name: "Black", rarity: "common", fill: "#2b2630", dark: "#0d0b10" },
  { name: "White", rarity: "common", fill: "#f6f2ee", dark: "#c9c0b8" },
  { name: "Cream", rarity: "common", fill: "#f1d9a8", dark: "#c9a56a" },
  { name: "Brown", rarity: "common", fill: "#8a5a35", dark: "#563219" },
  { name: "Blue", rarity: "rare", fill: "#6fa8ff", dark: "#2f62c4" },
  { name: "Pink", rarity: "rare", fill: "#ff9ad5", dark: "#d4489a" },
  { name: "Purple", rarity: "super", fill: "#b27dff", dark: "#6a33c2" },
  { name: "Mint", rarity: "super", fill: "#7dffc8", dark: "#1f8a63" },
  { name: "Rainbow", rarity: "legendary", fill: "rainbow", dark: "#5a2a7a" },
  { name: "Gold", rarity: "legendary", fill: "gold", dark: "#9a6a00" },
  { name: "Rose", rarity: "loveing", fill: "rose", dark: "#c2185b", tail: "#ff5c9a", hearts: ["#ff5c9a", "#ff2d6f"] },
  { name: "Ruby", rarity: "loveing", fill: "ruby", dark: "#6e0019", tail: "#e0103a", hearts: ["#ff5c9a", "#ff2d6f"] },
  { name: "Candy Heart", rarity: "loveing", fill: "candy", dark: "#ff4f8b", tail: "#ffc2dc", hearts: ["#ff5c9a", "#ff2d6f"] },
  { name: "Blue Heart", rarity: "superLoveing", fill: "blueheart", dark: "#1a3f99", tail: "#3b82ff", hearts: ["#6fb6ff", "#1f5fff"] },
  { name: "Purple Heart", rarity: "ultraLoveing", fill: "purpleheart", dark: "#4a148c", tail: "#9b4dff", hearts: ["#c79bff", "#8a2be2"] },
  { name: "Yellow Heart", rarity: "megaLoveing", fill: "yellowheart", dark: "#a86f00", tail: "#ffc400", hearts: ["#ffe066", "#ffb300"] },
  { name: "Rainbow Heart", rarity: "rainbowLoveing", fill: "rainbow", dark: "#5a2a7a", tail: "#ff5c9a",
    hearts: ["#ff5a5a", "#ffa23d", "#ffe066", "#7dff7a", "#6fa8ff", "#b27dff"] },
];

const PATTERNS: Pattern[] = ["Plain", "Stripes", "Spots", "Tuxedo", "Calico"];
const EYE_COLORS = ["#7dffc8", "#ffe066", "#6fa8ff", "#8ad14a", "#ff9a3d"];

const RARITY_INFO: Record<Rarity, { label: string; chance: number; price: number }> = {
  common: { label: "COMMON", chance: 0.68, price: 15 },
  rare: { label: "RARE", chance: 0.2, price: 40 },
  super: { label: "SUPER RARE", chance: 0.09, price: 100 },
  legendary: { label: "LEGENDARY", chance: 0.03, price: 400 },
  // Never rolled by Make a Cat: only heart lucky blocks make these.
  loveing: { label: "LOVEING❤️", chance: 0, price: 1500 },
  // Only made by merging two of the level before.
  superLoveing: { label: "SUPER LOVEING💙", chance: 0, price: 4000 },
  ultraLoveing: { label: "ULTRA LOVEING💜", chance: 0, price: 10000 },
  megaLoveing: { label: "MEGA LOVEING💛", chance: 0, price: 25000 },
  rainbowLoveing: { label: "RAINBOW LOVEING🌈", chance: 0, price: 60000 },
};

const HEARTS_PER_BLOCK = 50;

// A cat on a shelf earns its sell price every 30 seconds.
const EARN_SECONDS = 30;

const CAT_NAMES = [
  "Whiskers", "Mittens", "Pickles", "Noodle", "Biscuit", "Muffin", "Socks",
  "Pumpkin", "Marshmallow", "Pebble", "Waffles", "Sprinkles", "Bean", "Toast",
  "Ziggy", "Luna", "Mochi", "Peanut", "Tater Tot", "Captain Fluff", "Bubbles",
  "Jellybean", "Nugget", "Cupcake", "Snickerdoodle", "Pudding", "Gizmo", "Pip",
  "Sir Purrsalot", "Meatball", "Twinkle", "Fuzzbucket",
];

const FRIENDS = [
  "Grandma", "a kid at the park", "the mail carrier", "your neighbor",
  "a lonely raccoon", "the librarian", "a firefighter", "your teacher",
  "a sleepy farmer", "a very fancy queen",
];

// ---------- save ----------

function freshSave(): Save {
  return { coins: START_COINS, hearts: 0, blocksOpened: 0, undo: [], shelves: START_SHELVES, nextId: 1, cats: [] };
}

function loadSave(): Save {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshSave();
    return { ...freshSave(), ...(JSON.parse(raw) as Partial<Save>) };
  } catch {
    return freshSave();
  }
}

const save = loadSave();

function writeSave(): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
}

// ---------- cat rules ----------

const colorByName = new Map(COLORS.map((c) => [c.name, c]));

function colorOf(cat: Pick<Cat, "color">): CatColor {
  return colorByName.get(cat.color) ?? COLORS[0]!;
}

function rarityOf(cat: Pick<Cat, "color">): Rarity {
  return colorOf(cat).rarity;
}

function priceOf(cat: Cat): number {
  return RARITY_INFO[rarityOf(cat)].price;
}

function incomeOf(cat: Cat): number {
  return priceOf(cat) / EARN_SECONDS;
}

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

function rollRarity(): Rarity {
  let roll = Math.random();
  for (const rarity of ["legendary", "super", "rare"] as Rarity[]) {
    roll -= RARITY_INFO[rarity].chance;
    if (roll < 0) return rarity;
  }
  return "common";
}

function makeCost(): number {
  return 10 + save.cats.length * 2;
}

function shelfCost(): number {
  return 50 * 2 ** Math.floor((save.shelves - START_SHELVES) / 2);
}

// The normal levels, in merge order. Legendary is the top: it never becomes Loveing.
const NORMAL_LEVELS: Rarity[] = ["common", "rare", "super", "legendary"];

/** 0 for Loveing❤️, 1 for Super Loveing💙, and so on; -1 for cats that can't merge. */
function loveLevel(rarity: Rarity): number {
  return LOVE_LEVELS.indexOf(rarity);
}

function luckyBlocks(): number {
  return Math.floor(save.hearts / HEARTS_PER_BLOCK) - save.blocksOpened;
}

function storeCats(): Cat[] {
  return save.cats.filter((c) => c.status === "store");
}

function kindKey(color: string, pattern: Pattern): string {
  return `${color}|${pattern}`;
}

// ---------- drawing ----------

function bodyPath(): Path2D {
  const p = new Path2D();
  p.ellipse(50, 70, 26, 22, 0, 0, Math.PI * 2);
  p.moveTo(72, 38);
  p.arc(50, 38, 22, 0, Math.PI * 2);
  p.moveTo(30, 28);
  p.lineTo(29, 7);
  p.lineTo(45, 19);
  p.closePath();
  p.moveTo(70, 28);
  p.lineTo(71, 7);
  p.lineTo(55, 19);
  p.closePath();
  p.moveTo(48, 91);
  p.ellipse(39, 91, 9, 5, 0, 0, Math.PI * 2);
  p.moveTo(70, 91);
  p.ellipse(61, 91, 9, 5, 0, 0, Math.PI * 2);
  return p;
}

function furFill(ctx: CanvasRenderingContext2D, color: CatColor): string | CanvasGradient {
  if (color.fill === "rainbow") {
    const g = ctx.createLinearGradient(20, 10, 80, 95);
    ["#ff5a5a", "#ffa23d", "#ffe066", "#7dff7a", "#6fa8ff", "#b27dff"].forEach((c, i, a) =>
      g.addColorStop(i / (a.length - 1), c),
    );
    return g;
  }
  if (color.fill === "gold") {
    const g = ctx.createLinearGradient(20, 10, 80, 95);
    g.addColorStop(0, "#fff3a0");
    g.addColorStop(0.45, "#ffc81e");
    g.addColorStop(1, "#c98a00");
    return g;
  }
  const gradients: Record<string, string[]> = {
    rose: ["#ffd1e3", "#ff6fa8", "#e0306f"],
    ruby: ["#ff6b81", "#d10f35", "#7a0020"],
    candy: ["#fff0f6", "#ffc2dc", "#ff8ab8"],
    blueheart: ["#d6ecff", "#6fb6ff", "#2563d9"],
    purpleheart: ["#f0e0ff", "#b27dff", "#6a1fc2"],
    yellowheart: ["#fffbe0", "#ffe066", "#f0a800"],
  };
  const stops = gradients[color.fill];
  if (stops) {
    const g = ctx.createLinearGradient(20, 10, 80, 95);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    return g;
  }
  return color.fill;
}

function drawCat(
  canvas: HTMLCanvasElement,
  cat: Pick<Cat, "color" | "pattern" | "eyes">,
  options: { locked?: boolean } = {},
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const color = colorOf(cat);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width / 100, canvas.height / 100);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const outline = "#27180f";
  const fur = options.locked ? "#4a2f5c" : furFill(ctx, color);

  // tail
  ctx.beginPath();
  ctx.moveTo(70, 82);
  ctx.quadraticCurveTo(96, 78, 88, 48);
  ctx.lineWidth = 11;
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.strokeStyle = options.locked ? "#4a2f5c" : color.tail ?? (color.fill === "rainbow" ? "#b27dff" : color.fill === "gold" ? "#ffc81e" : color.fill);
  ctx.stroke();

  const body = bodyPath();
  ctx.lineWidth = 3;
  ctx.strokeStyle = outline;
  ctx.stroke(body);
  ctx.fillStyle = fur;
  ctx.fill(body);

  if (options.locked) {
    ctx.fillStyle = "#8f7a9c";
    ctx.font = "bold 22px Arial";
    ctx.textAlign = "center";
    ctx.fillText("?", 50, 46);
    ctx.fillText("?", 50, 78);
    return;
  }

  // pattern, kept inside the cat
  ctx.save();
  ctx.clip(body);
  drawPattern(ctx, cat.pattern, color);
  ctx.restore();

  // inner ears
  ctx.fillStyle = "#ff9ad5";
  ctx.beginPath();
  ctx.moveTo(32, 25);
  ctx.lineTo(31.5, 12);
  ctx.lineTo(41, 20);
  ctx.closePath();
  ctx.moveTo(68, 25);
  ctx.lineTo(68.5, 12);
  ctx.lineTo(59, 20);
  ctx.closePath();
  ctx.fill();

  // eyes
  for (const x of [41, 59]) {
    ctx.beginPath();
    ctx.ellipse(x, 36, 5, 5.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = cat.eyes;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = outline;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, 36, 1.8, 4.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#120c12";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 1.6, 34, 1.1, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
  }

  // nose and mouth
  ctx.beginPath();
  ctx.moveTo(47.5, 43);
  ctx.lineTo(52.5, 43);
  ctx.lineTo(50, 46);
  ctx.closePath();
  ctx.fillStyle = "#ff6fae";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(50, 46);
  ctx.quadraticCurveTo(48, 50, 45, 48);
  ctx.moveTo(50, 46);
  ctx.quadraticCurveTo(52, 50, 55, 48);
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = outline;
  ctx.stroke();

  // whiskers
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(50 + side * 8, 45);
    ctx.lineTo(50 + side * 22, 42);
    ctx.moveTo(50 + side * 8, 47);
    ctx.lineTo(50 + side * 22, 48);
  }
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = color.name === "Black" ? "#d9d0e0" : "#3a2a24";
  ctx.stroke();

  if (color.fill === "gold" || color.fill === "rainbow") {
    ctx.fillStyle = "#fffbe0";
    for (const [x, y] of [[18, 20], [84, 26], [14, 62], [86, 90]] as const) {
      drawSparkle(ctx, x, y);
    }
  }
  if (color.hearts) {
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "#27180f";
    const spots = [[15, 18, 7], [85, 22, 6], [12, 60, 5], [88, 88, 6], [50, 60, 6]] as const;
    const level = loveLevel(color.rarity);
    spots.forEach(([x, y, size], i) => {
      const fill = color.hearts!.length > 2 ? color.hearts![i % color.hearts!.length]! : color.hearts![x === 50 ? 1 : 0]!;
      // Higher levels get bigger hearts.
      drawHeart(ctx, x, y, size + level * 0.8, fill);
    });
  }
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, fill: string): void {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.9);
  ctx.bezierCurveTo(x - size * 1.4, y, x - size * 0.8, y - size, x, y - size * 0.35);
  ctx.bezierCurveTo(x + size * 0.8, y - size, x + size * 1.4, y, x, y + size * 0.9);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

/** The heart lucky block shown in the factory before you open it. */
function drawLuckyBlock(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width / 100, canvas.height / 100);
  ctx.lineJoin = "round";
  ctx.fillStyle = "#ff5c9a";
  ctx.strokeStyle = "#27180f";
  ctx.lineWidth = 4;
  ctx.fillRect(18, 18, 64, 64);
  ctx.strokeRect(18, 18, 64, 64);
  ctx.fillStyle = "#ff9ad5";
  ctx.fillRect(22, 22, 56, 10);
  ctx.lineWidth = 2;
  drawHeart(ctx, 50, 54, 17, "#ffe066");
  ctx.fillStyle = "#27180f";
  ctx.font = "bold 20px Arial";
  ctx.textAlign = "center";
  ctx.fillText("?", 50, 60);
}

function drawPattern(ctx: CanvasRenderingContext2D, pattern: Pattern, color: CatColor): void {
  ctx.fillStyle = color.dark;
  ctx.strokeStyle = color.dark;
  switch (pattern) {
    case "Stripes":
      ctx.lineWidth = 3.5;
      for (const x of [44, 50, 56]) {
        ctx.beginPath();
        ctx.moveTo(x, 16);
        ctx.lineTo(x, 26);
        ctx.stroke();
      }
      for (let y = 56; y <= 86; y += 8) {
        ctx.beginPath();
        ctx.moveTo(22, y);
        ctx.quadraticCurveTo(34, y - 5, 38, y + 2);
        ctx.moveTo(78, y);
        ctx.quadraticCurveTo(66, y - 5, 62, y + 2);
        ctx.stroke();
      }
      break;
    case "Spots":
      for (const [x, y, r] of [[34, 62, 5], [62, 60, 6], [48, 80, 5], [70, 76, 4], [30, 78, 4], [60, 26, 4], [36, 30, 3]] as const) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case "Tuxedo":
      ctx.fillStyle = color.name === "White" ? "#2b2630" : "#fbf8f4";
      ctx.beginPath();
      ctx.ellipse(50, 74, 11, 17, 0, 0, Math.PI * 2);
      ctx.ellipse(50, 48, 9, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(39, 92, 9, 5, 0, 0, Math.PI * 2);
      ctx.ellipse(61, 92, 9, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "Calico":
      ctx.fillStyle = "#f28b30";
      ctx.beginPath();
      ctx.ellipse(34, 30, 12, 10, 0.4, 0, Math.PI * 2);
      ctx.ellipse(64, 74, 13, 11, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2b2630";
      ctx.beginPath();
      ctx.ellipse(66, 34, 9, 8, -0.3, 0, Math.PI * 2);
      ctx.ellipse(34, 70, 10, 9, 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "Plain":
      break;
  }
}

function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - 5);
  ctx.lineTo(x + 1.3, y - 1.3);
  ctx.lineTo(x + 5, y);
  ctx.lineTo(x + 1.3, y + 1.3);
  ctx.lineTo(x, y + 5);
  ctx.lineTo(x - 1.3, y + 1.3);
  ctx.lineTo(x - 5, y);
  ctx.lineTo(x - 1.3, y - 1.3);
  ctx.closePath();
  ctx.fill();
}

function catCanvas(cat: Pick<Cat, "color" | "pattern" | "eyes">, size: number, locked = false): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size * 2;
  canvas.height = size * 2;
  drawCat(canvas, cat, { locked });
  return canvas;
}

// ---------- page ----------

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
}

const coinsEl = $("coins");
const heartsEl = $("hearts");
const rateEl = $("rate");
const shelvesEl = $("shelves");
const shelfCountEl = $("shelf-count");
const factoryMessage = $("factory-message");
const newCatCanvas = $("new-cat") as HTMLCanvasElement;
const makeBtn = $("make-btn") as HTMLButtonElement;
const sellBtn = $("sell-btn") as HTMLButtonElement;
const giveBtn = $("give-btn") as HTMLButtonElement;
const shelfBtn = $("shelf-btn") as HTMLButtonElement;
const catsBtn = $("cats-btn") as HTMLButtonElement;
const blockBtn = $("block-btn") as HTMLButtonElement;
const saveBtn = $("save-btn") as HTMLButtonElement;
const undoBtn = $("undo-btn") as HTMLButtonElement;
const undoDialog = $("undo-dialog") as HTMLDialogElement;
const undoQuestion = $("undo-question");
const renameBtn = $("rename-btn") as HTMLButtonElement;
const copyBtn = $("copy-btn") as HTMLButtonElement;
const renameDialog = $("rename-dialog") as HTMLDialogElement;
const renameForm = $("rename-form") as HTMLFormElement;
const renameInput = $("rename-input") as HTMLInputElement;
const renameCanvas = $("rename-cat") as HTMLCanvasElement;
const blockCountEl = $("block-count");
const makeCostEl = $("make-cost");
const shelfCostEl = $("shelf-cost");
const book = $("cat-book") as HTMLDialogElement;
const bookGrid = $("book-grid");
const bookSummary = $("book-summary");

let selectedId: number | null = null;
let bookTab = "made";

function formatCoins(n: number): string {
  return Math.floor(n).toLocaleString();
}

function selectedCat(): Cat | undefined {
  return save.cats.find((c) => c.id === selectedId && c.status === "store");
}

/** The very first cat you ever made (Oscar's is Bean) can never be sold, given away or copied.
 * Merging it makes it better, but it's still the same cat, so follow it along. */
function isFirstCat(cat: Cat): boolean {
  let first = save.cats[0];
  while (first?.mergedInto !== undefined) first = catById(first.mergedInto);
  return first?.id === cat.id;
}

function updateMoney(): void {
  coinsEl.textContent = formatCoins(save.coins);
  heartsEl.textContent = save.hearts.toLocaleString();
  const rate = storeCats().reduce((sum, c) => sum + incomeOf(c), 0);
  rateEl.textContent = rate.toFixed(1);
  makeCostEl.textContent = `(🪙${makeCost()})`;
  shelfCostEl.textContent = `(🪙${formatCoins(shelfCost())})`;
  makeBtn.disabled = save.coins < makeCost() || storeCats().length >= save.shelves;
  shelfBtn.disabled = save.coins < shelfCost();
  const blocks = luckyBlocks();
  blockCountEl.textContent = String(blocks);
  blockBtn.disabled = blocks < 1;
  blockBtn.classList.toggle("ready", blocks > 0);
  const toNext = HEARTS_PER_BLOCK - (save.hearts % HEARTS_PER_BLOCK);
  blockBtn.title = `${toNext} more ❤️ for your next lucky block`;
  const lastStep = save.undo[save.undo.length - 1];
  undoBtn.disabled = !lastStep || openingBlock;
  const picked = selectedCat();
  copyBtn.disabled = !picked || isFirstCat(picked) || save.coins < COPY_COST || storeCats().length >= save.shelves;
  undoBtn.title = undoLabel(lastStep);
}

function updateButtons(): void {
  const cat = selectedCat();
  sellBtn.disabled = !cat || isFirstCat(cat);
  giveBtn.disabled = !cat || isFirstCat(cat);
  renameBtn.disabled = !cat;
  copyBtn.textContent = cat && isFirstCat(cat) ? `🔒 There is only one ${cat.name}` : cat ? `📋 Copy ${cat.name} (🪙10,000) [C]` : "📋 Copy & Paste (🪙10,000) [C]";
  sellBtn.textContent = cat && isFirstCat(cat) ? `🔒 ${cat.name} is not for sale` : cat ? `💰 Sell ${cat.name} (🪙${priceOf(cat)}) [S]` : "💰 Sell [S]";
  giveBtn.textContent = cat && isFirstCat(cat) ? `🔒 ${cat.name} stays with you` : cat ? `🎁 Give ${cat.name} [G]` : "🎁 Give [G]";
  updateMoney();
}

function renderShelves(): void {
  const cats = storeCats();
  shelfCountEl.textContent = `${cats.length} / ${save.shelves} shelves`;
  shelvesEl.replaceChildren();
  for (const cat of cats) {
    const slot = document.createElement("button");
    slot.className = "slot";
    slot.dataset["id"] = String(cat.id);
    if (cat.id === selectedId) slot.classList.add("selected");
    const rarity = rarityOf(cat);
    slot.append(catCanvas(cat, 96));
    const name = document.createElement("span");
    name.textContent = cat.name;
    const tag = document.createElement("span");
    tag.className = `rarity ${rarity}`;
    tag.textContent = RARITY_INFO[rarity].label;
    slot.append(name, tag);
    slot.setAttribute("aria-label", `${cat.name}, ${rarity} ${cat.color} ${cat.pattern} cat`);
    slot.classList.add("mergeable");
    slot.addEventListener("pointerdown", (e) => startDragWatch(e, cat));
    slot.addEventListener("click", () => {
      if (justDragged) return;
      selectedId = selectedId === cat.id ? null : cat.id;
      renderShelves();
      updateButtons();
    });
    shelvesEl.append(slot);
  }
  for (let i = cats.length; i < save.shelves; i++) {
    const empty = document.createElement("div");
    empty.className = "slot empty";
    empty.textContent = "empty shelf";
    shelvesEl.append(empty);
  }
}

function render(): void {
  renderShelves();
  updateButtons();
}

function say(message: string): void {
  factoryMessage.textContent = message;
}

// ---------- actions ----------

function makeCat(): void {
  const cost = makeCost();
  if (openingBlock) return;
  if (save.coins < cost) return say("Not enough coins yet. Your store cats are earning more!");
  if (storeCats().length >= save.shelves) return say("Your shelves are full! Sell or give a cat, or buy more shelves.");

  save.coins -= cost;
  const cat = addCat(rollRarity());
  remember({ kind: "make", catId: cat.id, cost });
  writeSave();
  const label = RARITY_INFO[rarityOf(cat)].label;
  say(`You made ${cat.name}! A ${label} ${cat.color} ${cat.pattern} cat.${cat.id === newKindId ? " ✨ NEW KIND!" : ""}`);
  render();
}

let newKindId: number | null = null;

/** Puts a new cat of the given rarity on a shelf and shows it in the factory. */
function addCat(rarity: Rarity): Cat {
  const color = pick(COLORS.filter((c) => c.rarity === rarity));
  const cat: Cat = {
    id: save.nextId++,
    name: pick(CAT_NAMES),
    color: color.name,
    pattern: pick(PATTERNS),
    eyes: pick(EYE_COLORS),
    status: "store",
    madeAt: Date.now(),
    earned: 0,
  };
  const isNewKind = !save.cats.some((c) => kindKey(c.color, c.pattern) === kindKey(cat.color, cat.pattern));
  newKindId = isNewKind ? cat.id : null;
  save.cats.push(cat);
  selectedId = cat.id;
  writeSave();

  drawCat(newCatCanvas, cat);
  newCatCanvas.classList.remove("pop");
  void newCatCanvas.offsetWidth;
  newCatCanvas.classList.add("pop");
  return cat;
}

let openingBlock = false;

function openLuckyBlock(): void {
  if (openingBlock) return;
  if (luckyBlocks() < 1) {
    const toNext = HEARTS_PER_BLOCK - (save.hearts % HEARTS_PER_BLOCK);
    return say(`No lucky blocks yet. Give away cats to get ❤️. ${toNext} more ❤️ for your next one!`);
  }
  if (storeCats().length >= save.shelves) return say("Your shelves are full! Make room before you open a lucky block.");
  openingBlock = true;
  save.blocksOpened += 1;
  writeSave();
  drawLuckyBlock(newCatCanvas);
  newCatCanvas.classList.remove("shake");
  void newCatCanvas.offsetWidth;
  newCatCanvas.classList.add("shake");
  say("The heart lucky block is shaking...");
  updateMoney();
  setTimeout(() => {
    newCatCanvas.classList.remove("shake");
    const cat = addCat("loveing");
    remember({ kind: "block", catId: cat.id });
    writeSave();
    say(`❤️ LOVEING❤️! You got ${cat.name}, a ${cat.color} ${cat.pattern} cat!${cat.id === newKindId ? " ✨ NEW KIND!" : ""}`);
    openingBlock = false;
    render();
  }, 1200);
}

function sellCat(): void {
  const cat = selectedCat();
  if (!cat) return;
  if (isFirstCat(cat)) return say(`NO WAY! ${cat.name} is your first cat ever. ${cat.name} is not for sale! 🧡`);
  const price = priceOf(cat);
  cat.status = "sold";
  cat.soldFor = price;
  save.coins += price;
  remember({ kind: "sell", catId: cat.id, price });
  selectedId = null;
  writeSave();
  say(`You sold ${cat.name} for 🪙${price}. Bye bye, ${cat.name}!`);
  render();
}

function giveCat(): void {
  const cat = selectedCat();
  if (!cat) return;
  if (isFirstCat(cat)) return say(`NOPE! ${cat.name} is your first cat ever. ${cat.name} stays right here! 🧡`);
  const friend = pick(FRIENDS);
  const hearts = {
    common: 1, rare: 3, super: 8, legendary: 25,
    loveing: 40, superLoveing: 100, ultraLoveing: 250, megaLoveing: 600, rainbowLoveing: 1500,
  }[rarityOf(cat)];
  cat.status = "gave";
  cat.gaveTo = friend;
  const blocksBefore = luckyBlocks();
  save.hearts += hearts;
  remember({ kind: "give", catId: cat.id, hearts });
  selectedId = null;
  writeSave();
  const newBlocks = luckyBlocks() - blocksBefore;
  say(`You gave ${cat.name} to ${friend}. They love it! +${hearts} ❤️${newBlocks > 0 ? ` You got ${newBlocks === 1 ? "a heart lucky block" : `${newBlocks} heart lucky blocks`}! Press L to open it.` : ""}`);
  render();
}

function buyShelves(): void {
  const cost = shelfCost();
  if (save.coins < cost) return;
  save.coins -= cost;
  save.shelves += 2;
  remember({ kind: "shelves", cost });
  writeSave();
  say("Two new shelves! More room for cats.");
  render();
}

function remember(step: UndoStep): void {
  save.undo.push(step);
  if (save.undo.length > UNDO_LIMIT) save.undo.splice(0, save.undo.length - UNDO_LIMIT);
}

function catById(id: number): Cat | undefined {
  return save.cats.find((c) => c.id === id);
}

function undoLabel(step: UndoStep | undefined): string {
  if (!step) return "Nothing to undo";
  const name = "catId" in step ? catById(step.catId)?.name ?? "that cat" : "";
  switch (step.kind) {
    case "make": return `Undo making ${name}`;
    case "copy": return `Undo copying ${name}`;
    case "block": return `Undo opening the lucky block (${name})`;
    case "sell": return `Undo selling ${name}`;
    case "give": return `Undo giving away ${name}`;
    case "shelves": return "Undo buying shelves";
    case "merge": return `Undo merging into ${name}`;
    case "rename": return `Undo renaming ${name} (back to ${step.oldName})`;
  }
}

/**
 * Undoing a merge or a lucky block takes a Loveing cat away, so Undo asks first
 * (a box with Yes / No), so a few quick presses can't take a big cat apart.
 */
function undoNeedsAsking(step: UndoStep): string | null {
  if (step.kind !== "merge" && step.kind !== "block") return null;
  const cat = catById(step.catId);
  if (!cat || cat.status !== "store") return null;
  const label = RARITY_INFO[rarityOf(cat)].label;
  if (step.kind === "block") return `Put ${cat.name} (${label}) back into the lucky block?`;
  const parts = step.fromIds.map(catById).filter((c): c is Cat => !!c).map((c) => c.name);
  return `Split ${cat.name} (${label}) back into ${parts.join(" and ")}?`;
}

/** The ↩️ Undo button: takes back the last thing you did. */
function undo(): void {
  if (openingBlock || undoDialog.open) return;
  const step = save.undo[save.undo.length - 1];
  if (!step) return say("There's nothing to undo.");
  const question = undoNeedsAsking(step);
  if (question) {
    undoQuestion.textContent = question;
    undoDialog.showModal();
    $("undo-no").focus();
    return;
  }
  doUndo();
}

function doUndo(): void {
  const step = save.undo[save.undo.length - 1];
  if (!step) return;
  const cat = "catId" in step ? catById(step.catId) : undefined;
  const freeShelves = save.shelves - storeCats().length;

  switch (step.kind) {
    case "make":
    case "copy":
    case "block": {
      if (!cat || cat.status !== "store") return say(`Can't undo: ${cat?.name ?? "that cat"} isn't in your store anymore.`);
      save.cats = save.cats.filter((c) => c !== cat);
      if (step.kind === "block") save.blocksOpened -= 1;
      else save.coins += step.cost;
      if (selectedId === cat.id) selectedId = null;
      say(step.kind === "make"
        ? `Undo! ${cat.name} went back into the factory. You got your 🪙${step.cost} back.`
        : step.kind === "copy"
          ? `Undo! The copy of ${cat.name} disappeared. You got your 🪙${step.cost.toLocaleString()} back.`
          : `Undo! ${cat.name} went back into the heart lucky block.`);
      drawLuckyOrBlank();
      break;
    }
    case "sell": {
      if (!cat) return;
      if (freeShelves < 1) return say("Can't undo: your shelves are full. Make room first.");
      if (save.coins < step.price) return say(`Can't undo: you need 🪙${step.price} to buy ${cat.name} back.`);
      save.coins -= step.price;
      cat.status = "store";
      delete cat.soldFor;
      selectedId = cat.id;
      say(`Undo! ${cat.name} is back on your shelf. (−🪙${step.price})`);
      break;
    }
    case "give": {
      if (!cat) return;
      if (freeShelves < 1) return say("Can't undo: your shelves are full. Make room first.");
      if (save.hearts - step.hearts < save.blocksOpened * HEARTS_PER_BLOCK) {
        return say("Can't undo: you already used those hearts on a lucky block.");
      }
      save.hearts -= step.hearts;
      cat.status = "store";
      delete cat.gaveTo;
      selectedId = cat.id;
      say(`Undo! ${cat.name} came back home. (−${step.hearts} ❤️)`);
      break;
    }
    case "merge": {
      if (!cat || cat.status !== "store") return say(`Can't undo: ${cat?.name ?? "that cat"} isn't in your store anymore.`);
      if (freeShelves < 1) return say("Can't undo: your shelves are full. Make room first.");
      const parts = step.fromIds.map(catById).filter((c): c is Cat => !!c);
      save.cats = save.cats.filter((c) => c !== cat);
      for (const part of parts) {
        part.status = "store";
        delete part.mergedInto;
      }
      if (selectedId === cat.id) selectedId = null;
      say(`Undo! ${cat.name} split back into ${parts.map((c) => c.name).join(" and ")}.`);
      drawLuckyOrBlank();
      break;
    }
    case "rename": {
      if (!cat) return;
      const newName = cat.name;
      cat.name = step.oldName;
      say(`Undo! ${newName} is called ${cat.name} again.`);
      break;
    }
    case "shelves": {
      if (freeShelves < 2) return say("Can't undo: there are cats on those shelves.");
      save.shelves -= 2;
      save.coins += step.cost;
      say(`Undo! You got your 🪙${step.cost} back for the shelves.`);
      break;
    }
  }
  save.undo.pop();
  writeSave();
  render();
}

function drawLuckyOrBlank(): void {
  const newest = storeCats()[storeCats().length - 1];
  if (newest) drawCat(newCatCanvas, newest);
  else drawCat(newCatCanvas, { color: "Orange", pattern: "Stripes", eyes: "#7dffc8" }, { locked: true });
}

// ---------- copy & paste ----------

const COPY_COST = 10000;

/** The 📋 Copy & Paste button: an exact copy of the cat you picked, for 🪙10,000. */
function copyCat(): void {
  if (openingBlock) return;
  const cat = selectedCat();
  if (!cat) return say("Click a cat on your shelf first, then press Copy & Paste.");
  if (isFirstCat(cat)) return say(`NOPE! ${cat.name} is your first cat ever. There is only one ${cat.name}! 🧡`);
  if (save.coins < COPY_COST) return say(`Copy & Paste costs 🪙${COPY_COST.toLocaleString()}. Keep saving up!`);
  if (storeCats().length >= save.shelves) return say("Your shelves are full! Make room for the copy first.");
  const copy: Cat = {
    id: save.nextId++,
    name: cat.name,
    color: cat.color,
    pattern: cat.pattern,
    eyes: cat.eyes,
    status: "store",
    madeAt: Date.now(),
    earned: 0,
  };
  save.coins -= COPY_COST;
  save.cats.splice(save.cats.indexOf(cat) + 1, 0, copy);
  remember({ kind: "copy", catId: copy.id, cost: COPY_COST });
  selectedId = copy.id;
  writeSave();
  drawCat(newCatCanvas, copy);
  newCatCanvas.classList.remove("pop");
  void newCatCanvas.offsetWidth;
  newCatCanvas.classList.add("pop");
  say(`📋 Copy & Paste! Now you have two of ${cat.name}, the ${RARITY_INFO[rarityOf(cat)].label} cat! (−🪙${COPY_COST.toLocaleString()})`);
  render();
}

// ---------- merging ----------

/** Merges `dragged` into `target` (two cats of the same rarity make the next one). */
function mergeCats(dragged: Cat, target: Cat): void {
  if (dragged.id === target.id) return;
  const rarity = rarityOf(dragged);
  const label = RARITY_INFO[rarity].label;
  if (rarity !== rarityOf(target)) {
    return say(`Those two are different kinds. Drag a ${label} onto another ${label}!`);
  }
  const chain = loveLevel(rarity) >= 0 ? LOVE_LEVELS : NORMAL_LEVELS;
  // Normal cats stop at Legendary, except your first cat ever: it goes on to
  // Loveing❤️ and then all the way up to Rainbow.
  const hasFirstCat = isFirstCat(dragged) || isFirstCat(target);
  const next = chain[chain.indexOf(rarity) + 1] ?? (rarity === "legendary" && hasFirstCat ? LOVE_LEVELS[0] : undefined);
  if (!next) {
    return say(rarity === "legendary"
      ? "Legendary is as high as normal cats go! Only your first cat ever can go higher. Loveing❤️ cats only come from heart lucky blocks."
      : "RAINBOW LOVEING🌈 is the best there is! They can't merge any more.");
  }

  const color = pick(COLORS.filter((c) => c.rarity === next));
  // Your first cat ever stays itself (name, pattern and eyes), whichever way you drag.
  const keeper = isFirstCat(dragged) ? dragged : target;
  const merged: Cat = {
    id: save.nextId++,
    name: keeper.name,
    color: color.name,
    pattern: keeper.pattern,
    eyes: keeper.eyes,
    status: "store",
    madeAt: Date.now(),
    earned: 0,
  };
  const isNewKind = !save.cats.some((c) => kindKey(c.color, c.pattern) === kindKey(merged.color, merged.pattern));
  for (const part of [dragged, target]) {
    part.status = "merged";
    part.mergedInto = merged.id;
  }
  // The merged cat takes the target's place on the shelf.
  save.cats.splice(save.cats.indexOf(target) + 1, 0, merged);
  remember({ kind: "merge", catId: merged.id, fromIds: [dragged.id, target.id] });
  selectedId = merged.id;
  writeSave();

  drawCat(newCatCanvas, merged);
  newCatCanvas.classList.remove("pop");
  void newCatCanvas.offsetWidth;
  newCatCanvas.classList.add("pop");
  say(`MERGE! ${dragged.name} and ${target.name} became ${merged.name}, a ${RARITY_INFO[next].label} cat!${isNewKind ? " ✨ NEW KIND!" : ""}`);
  render();
}

// Dragging works with a mouse or a finger. A press that doesn't move is still a click.
const DRAG_START_PX = 8;
let drag: { cat: Cat; startX: number; startY: number; ghost: HTMLCanvasElement | null; pointerId: number } | null = null;
let justDragged = false;

function slotAt(x: number, y: number): HTMLElement | null {
  const el = document.elementFromPoint(x, y);
  return el instanceof HTMLElement ? el.closest<HTMLElement>(".slot[data-id]") : null;
}

function startDragWatch(e: PointerEvent, cat: Cat): void {
  if (e.button !== 0 || openingBlock) return;
  drag = { cat, startX: e.clientX, startY: e.clientY, ghost: null, pointerId: e.pointerId };
}

window.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.pointerId) return;
  if (!drag.ghost) {
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < DRAG_START_PX) return;
    drag.ghost = catCanvas(drag.cat, 96);
    drag.ghost.className = "drag-ghost";
    document.body.append(drag.ghost);
    document.body.classList.add("dragging");
    shelvesEl.querySelector(`[data-id="${drag.cat.id}"]`)?.classList.add("drag-from");
  }
  drag.ghost.style.left = `${e.clientX}px`;
  drag.ghost.style.top = `${e.clientY}px`;
  for (const el of shelvesEl.querySelectorAll(".drop-target")) el.classList.remove("drop-target");
  const over = slotAt(e.clientX, e.clientY);
  if (over && over.dataset["id"] !== String(drag.cat.id)) over.classList.add("drop-target");
});

function endDrag(e: PointerEvent, cancelled: boolean): void {
  if (!drag || e.pointerId !== drag.pointerId) return;
  const { cat, ghost } = drag;
  drag = null;
  if (!ghost) return;
  ghost.remove();
  document.body.classList.remove("dragging");
  justDragged = true;
  setTimeout(() => (justDragged = false), 0);
  const over = cancelled ? null : slotAt(e.clientX, e.clientY);
  const target = over ? catById(Number(over.dataset["id"])) : undefined;
  if (target && target.status === "store" && target.id !== cat.id) mergeCats(cat, target);
  renderShelves();
}

window.addEventListener("pointerup", (e) => endDrag(e, false));
window.addEventListener("pointercancel", (e) => endDrag(e, true));

const NAME_LIMIT = 20;
let renamingId: number | null = null;

/** The ✏️ Rename button: opens the name box for the cat you picked. */
function openRename(): void {
  const cat = selectedCat();
  if (!cat) return say("Click a cat on your shelf first, then press Rename.");
  renamingId = cat.id;
  drawCat(renameCanvas, cat);
  renameInput.value = cat.name;
  renameDialog.showModal();
  renameInput.focus();
  renameInput.select();
}

function finishRename(): void {
  const cat = renamingId === null ? undefined : catById(renamingId);
  renameDialog.close();
  renamingId = null;
  if (!cat) return;
  const name = renameInput.value.trim().slice(0, NAME_LIMIT);
  if (!name || name === cat.name) return;
  remember({ kind: "rename", catId: cat.id, oldName: cat.name });
  say(`${cat.name} is now called ${name}!`);
  cat.name = name;
  writeSave();
  render();
}

let saveLabelTimer = 0;

/** The 💾 Save button: saves to the browser and to saves/catcoon.json right away. */
async function saveNow(): Promise<void> {
  writeSave();
  saveBtn.disabled = true;
  saveBtn.textContent = "💾 Saving...";
  const where = await saveFileNow("catcoon", "catcoon-");
  saveBtn.disabled = false;
  saveBtn.classList.toggle("saved", where !== "failed");
  saveBtn.classList.toggle("failed", where === "failed");
  saveBtn.textContent = where === "failed" ? "💾 Didn't save! Try again" : "💾 Saved! ✓";
  window.clearTimeout(saveLabelTimer);
  saveLabelTimer = window.setTimeout(() => {
    saveBtn.classList.remove("saved", "failed");
    saveBtn.textContent = "💾 Save";
  }, 2000);
}

// ---------- the cat book ----------

function bookCard(cat: Cat, note: string): HTMLElement {
  const card = document.createElement("div");
  card.className = "book-card";
  const name = document.createElement("strong");
  name.textContent = cat.name;
  const rarity = rarityOf(cat);
  const kind = document.createElement("span");
  kind.className = `rarity ${rarity}`;
  kind.textContent = `${cat.color} ${cat.pattern}`;
  const noteEl = document.createElement("span");
  noteEl.className = "note";
  noteEl.textContent = note;
  card.append(catCanvas(cat, 90), name, kind, noteEl);
  return card;
}

function catNote(cat: Cat): string {
  if (cat.status === "sold") return `Sold for 🪙${cat.soldFor ?? priceOf(cat)}`;
  if (cat.status === "gave") return `Given to ${cat.gaveTo ?? "a friend"}`;
  if (cat.status === "merged") {
    const into = cat.mergedInto === undefined ? undefined : catById(cat.mergedInto);
    return `Merged into ${into ? `${into.name} (${RARITY_INFO[rarityOf(into)].label})` : "a better cat"}`;
  }
  return `In your store, earned 🪙${formatCoins(cat.earned)}`;
}

function emptyNote(text: string): HTMLElement {
  const p = document.createElement("p");
  p.className = "empty-book";
  p.textContent = text;
  return p;
}

function renderBook(): void {
  for (const tab of book.querySelectorAll<HTMLButtonElement>(".tab")) {
    const active = tab.dataset["tab"] === bookTab;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  }
  bookGrid.replaceChildren();
  const newestFirst = [...save.cats].reverse();

  if (bookTab === "made") {
    bookSummary.textContent = `You've made ${save.cats.length} cat${save.cats.length === 1 ? "" : "s"}. ${storeCats().length} are in your store.`;
    if (!newestFirst.length) bookGrid.append(emptyNote("No cats yet. Press 🐱 Make a Cat!"));
    for (const cat of newestFirst) bookGrid.append(bookCard(cat, catNote(cat)));
  } else if (bookTab === "collected") {
    const found = new Map<string, Cat>();
    for (const cat of save.cats) {
      const key = kindKey(cat.color, cat.pattern);
      if (!found.has(key)) found.set(key, cat);
    }
    const total = COLORS.length * PATTERNS.length;
    bookSummary.textContent = `You've collected ${found.size} of ${total} kinds of cats!`;
    for (const color of COLORS) {
      for (const pattern of PATTERNS) {
        const cat = found.get(kindKey(color.name, pattern));
        if (cat) {
          const card = bookCard(cat, RARITY_INFO[color.rarity].label);
          card.querySelector("strong")!.textContent = `${color.name} ${pattern}`;
          card.querySelector(".rarity")!.textContent = `first one: ${cat.name}`;
          bookGrid.append(card);
        } else {
          const card = document.createElement("div");
          card.className = "book-card locked";
          const label = document.createElement("strong");
          label.textContent = "???";
          const hint = document.createElement("span");
          hint.className = "note";
          hint.textContent =
            color.rarity === "loveing" ? "LOVEING❤️ (lucky blocks only)"
            : loveLevel(color.rarity) > 0 ? `${RARITY_INFO[color.rarity].label} (merge to get)`
            : RARITY_INFO[color.rarity].label;
          card.append(catCanvas({ color: color.name, pattern, eyes: "#000" }, 90, true), label, hint);
          bookGrid.append(card);
        }
      }
    }
  } else {
    const status: CatStatus = bookTab === "gave" ? "gave" : "sold";
    const list = newestFirst.filter((c) => c.status === status);
    if (status === "sold") {
      const total = list.reduce((sum, c) => sum + (c.soldFor ?? 0), 0);
      bookSummary.textContent = `You've sold ${list.length} cat${list.length === 1 ? "" : "s"} for 🪙${total.toLocaleString()} in all.`;
      if (!list.length) bookGrid.append(emptyNote("You haven't sold any cats yet. Pick a cat in your store and press 💰 Sell."));
    } else {
      bookSummary.textContent = `You've given away ${list.length} cat${list.length === 1 ? "" : "s"} and got ${save.hearts} ❤️.`;
      if (!list.length) bookGrid.append(emptyNote("You haven't given any cats yet. Pick a cat in your store and press 🎁 Give."));
    }
    for (const cat of list) bookGrid.append(bookCard(cat, catNote(cat)));
  }
}

function openBook(): void {
  renderBook();
  book.showModal();
}

// ---------- store earnings ----------

let lastTick = performance.now();
let secondsSincePop = 0;

function tick(): void {
  const now = performance.now();
  const seconds = Math.min((now - lastTick) / 1000, 5);
  lastTick = now;
  secondsSincePop += seconds;
  const cats = storeCats();
  for (const cat of cats) {
    const earned = incomeOf(cat) * seconds;
    cat.earned += earned;
    save.coins += earned;
  }
  if (secondsSincePop >= 3 && cats.length) {
    secondsSincePop = 0;
    for (const cat of cats) {
      const slot = shelvesEl.querySelector(`[data-id="${cat.id}"]`);
      if (!slot) continue;
      const popEl = document.createElement("span");
      popEl.className = "coin-pop";
      popEl.textContent = `+${Math.max(1, Math.round(incomeOf(cat) * 3))}`;
      slot.append(popEl);
      popEl.addEventListener("animationend", () => popEl.remove());
    }
  }
  updateMoney();
}

// ---------- start ----------

makeBtn.addEventListener("click", makeCat);
sellBtn.addEventListener("click", sellCat);
giveBtn.addEventListener("click", giveCat);
shelfBtn.addEventListener("click", buyShelves);
catsBtn.addEventListener("click", openBook);
blockBtn.addEventListener("click", openLuckyBlock);
saveBtn.addEventListener("click", saveNow);
undoBtn.addEventListener("click", undo);
$("undo-yes").addEventListener("click", () => {
  undoDialog.close();
  doUndo();
});
$("undo-no").addEventListener("click", () => {
  undoDialog.close();
  say("Okay, nothing was undone.");
});
renameBtn.addEventListener("click", openRename);
copyBtn.addEventListener("click", copyCat);
renameForm.addEventListener("submit", (e) => {
  e.preventDefault();
  finishRename();
});
$("rename-cancel").addEventListener("click", () => {
  renamingId = null;
  renameDialog.close();
});
window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || book.open || renameDialog.open || undoDialog.open) return;
  const key = e.key.toLowerCase();
  if (key === "u") undo();
  else if (key === "r") openRename();
  else if (key === "c") copyCat();
  else if (key === "m") makeCat();
  else if (key === "l") openLuckyBlock();
  else if (key === "s") sellCat();
  else if (key === "g") giveCat();
  else return;
  e.preventDefault();
});
$("close-book").addEventListener("click", () => book.close());
book.addEventListener("click", (e) => {
  if (e.target === book) book.close();
});
for (const tab of book.querySelectorAll<HTMLButtonElement>(".tab")) {
  tab.addEventListener("click", () => {
    bookTab = tab.dataset["tab"] ?? "made";
    renderBook();
  });
}

const newest = save.cats[save.cats.length - 1];
if (newest) {
  drawCat(newCatCanvas, newest);
  say(`Welcome back! Your store cats have been waiting.`);
} else {
  drawCat(newCatCanvas, { color: "Orange", pattern: "Stripes", eyes: "#7dffc8" }, { locked: true });
  say("Press 🐱 Make a Cat to make your first cat!");
}

render();
setInterval(tick, 250);
setInterval(writeSave, 3000);
window.addEventListener("beforeunload", writeSave);
