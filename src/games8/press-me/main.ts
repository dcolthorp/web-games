import tabbyUrl from "../pet-the-cat/tabby.png";

// Press Me: a white screen, a counter and one button. Press enough and
// upgrades unlock on the tree. Every upgrade you get grows the next ones,
// and the tree goes on forever.

const KEY = "press-me:save";
const MAX = Number.MAX_VALUE;

type Branch = "power" | "auto" | "lucky" | "combo" | "mega" | "tough";

type Item = "washer" | "rocket" | "sun" | "volcano" | "hole" | "robot" | "nova" | "galaxy" | "multiverse";
type Skin = "classic" | "gold" | "rainbow" | "lava" | "diamond" | "galaxy";
type Wreck = "sharp" | "bigBoom" | "meteor";
type Boost = { mult: number; until: number }; // until = Date.now() time it runs out

type Save = {
  count: number; // presses you have right now (what the big counter shows)
  levels: Record<Branch, number>;
  clicks: number; // times you pressed the button yourself (500 opens the shop)
  items: Record<Item, number>;
  mega: boolean; // the Mega Shop is open (the counter reached 5 billion)
  giga: boolean; // the Giga Shop is open (the counter reached 2.10e67)
  skins: Skin[]; // button skins you own
  skin: Skin; // the one the button is wearing
  wreck: Record<Wreck, number>; // destruction upgrade levels
  boosts: Boost[];
};

const fresh = (): Save => ({
  count: 0,
  levels: { power: 0, auto: 0, lucky: 0, combo: 0, mega: 0, tough: 0 },
  clicks: 0,
  items: { washer: 0, rocket: 0, sun: 0, volcano: 0, hole: 0, robot: 0, nova: 0, galaxy: 0, multiverse: 0 },
  mega: false,
  giga: false,
  skins: ["classic"],
  skin: "classic",
  wreck: { sharp: 0, bigBoom: 0, meteor: 0 },
  boosts: [],
});

// Button skins in the Mega Shop. `bit` is the colour of the pieces when it blows up.
const SKINS: Record<Skin, { name: string; cost: number; look: string; bit: string }> = {
  classic: { name: "Classic Red", cost: 0, look: "linear-gradient(160deg, #ff5b6e, #e8264a)", bit: "#e8264a" },
  gold: { name: "Solid Gold", cost: 10e9, look: "linear-gradient(160deg, #fff0a0, #ffcc1a 45%, #e0a000)", bit: "#ffcc1a" },
  rainbow: { name: "Rainbow", cost: 50e9, look: "linear-gradient(160deg, #ff4d6d, #ff9f1c, #ffe14d, #3ddc84, #3d8bff, #9b5cff)", bit: "#3d8bff" },
  lava: { name: "Lava", cost: 200e9, look: "linear-gradient(160deg, #ff6a1a, #b81d00 60%, #6a1200)", bit: "#ff6a1a" },
  diamond: { name: "Diamond", cost: 1e12, look: "linear-gradient(160deg, #e6fbff, #8ee0ff 50%, #c9f3ff)", bit: "#8ee0ff" },
  galaxy: { name: "Galaxy", cost: 5e12, look: "linear-gradient(160deg, #1b0f4a, #5a2aa0)", bit: "#5a2aa0" },
};
const SKIN_ORDER = Object.keys(SKINS) as Skin[];

const whole = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

function load(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw && raw.levels) {
      const s = fresh();
      // A count that went past the biggest number got saved as null:
      // that means MAX, not zero.
      s.count = typeof raw.count === "number" ? Math.max(0, raw.count) : raw.count === null ? MAX : 0;
      for (const b of Object.keys(s.levels) as Branch[]) s.levels[b] = whole(raw.levels[b]);
      s.clicks = whole(raw.clicks);
      for (const i of Object.keys(s.items) as Item[]) s.items[i] = whole(raw.items?.[i]);
      s.mega = raw.mega === true;
      s.giga = raw.giga === true;
      if (Array.isArray(raw.skins)) {
        for (const k of raw.skins) if (k in SKINS && !s.skins.includes(k)) s.skins.push(k);
      }
      if (s.skins.includes(raw.skin)) s.skin = raw.skin;
      for (const w of Object.keys(s.wreck) as Wreck[]) s.wreck[w] = whole(raw.wreck?.[w]);
      if (Array.isArray(raw.boosts)) {
        s.boosts = raw.boosts
          .filter((b: Boost) => b && Number(b.mult) > 1 && Number(b.until) > Date.now())
          .map((b: Boost) => ({ mult: Number(b.mult), until: Number(b.until) }));
      }
      return s;
    }
  } catch {
    // Broken save: start fresh.
  }
  return fresh();
}

const save = load();
let dirty = false;

// The biggest number JavaScript can hold (about 1.80e308). Past it a number
// becomes Infinity, which can't be saved, so the counter stops here.
function cap(): void {
  if (!(save.count < MAX)) save.count = MAX; // also catches Infinity and NaN
}

const store = () => {
  cap();
  dirty = false;
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // No storage.
  }
};

// ---------- Numbers ----------

const SUFFIXES = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];
function fmt(n: number): string {
  if (!Number.isFinite(n)) return "∞";
  if (n < 1e6) return Math.floor(n).toLocaleString("en-US");
  const tier = Math.floor(Math.log10(n) / 3);
  if (tier < SUFFIXES.length) {
    const v = n / 10 ** (tier * 3);
    return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + SUFFIXES[tier];
  }
  return n.toExponential(2).replace("+", "");
}

// ---------- The tree ----------
// Each branch is a chain that never ends. Level n of a branch costs presses,
// and each level costs a lot more than the one before.

type Info = { icon: string; name: (lvl: number) => string; text: (lvl: number) => string; cost: (lvl: number) => number };

const BRANCHES: Record<Branch, Info> = {
  power: {
    icon: "👆",
    name: (l) => (l === 1 ? "Double Press" : l === 2 ? "Quad Press" : `${fmt(2 ** l)}× Press`),
    text: (l) => `Every press gives ${fmt(2 ** l)}`,
    cost: (l) => 10 * 6 ** (l - 1),
  },
  auto: {
    icon: "🤖",
    name: (l) => `Robot Finger ${l}`,
    text: (l) => `Presses for you ${fmt(autoRate(l))} time${autoRate(l) === 1 ? "" : "s"} a second`,
    cost: (l) => 50 * 7 ** (l - 1),
  },
  lucky: {
    icon: "🍀",
    name: (l) => `Lucky Press ${l}`,
    text: (l) => `${Math.round(luckChance(l) * 100)}% chance a press is worth ${fmt(luckMult(l))}×`,
    cost: (l) => 200 * 7 ** (l - 1),
  },
  // The strongest branch: every level makes every press 10× stronger
  // (Power only doubles it). Grows out of Power once you reach 1,024× Press.
  mega: {
    icon: "💪",
    name: (l) => ["Mega Press", "Ultra Press", "Giga Press", "Tera Press"][l - 1] ?? `Mega Press ${l}`,
    text: (l) => `Every press is ${fmt(10 ** l)}× stronger, helpers too`,
    cost: (l) => 100e9 * 40 ** (l - 1),
  },
  // A tougher button holds up longer against the rockets, and blows up
  // bigger when it finally goes.
  tough: {
    icon: "🛡️",
    name: (l) => ["Tough Button", "Steel Button", "Titanium Button", "Diamond Armor"][l - 1] ?? `Diamond Armor ${l - 3}`,
    text: (l) => `Takes ${boomAt(save.wreck.sharp, l)} rocket hits to break, and the BOOM is bigger`,
    cost: (l) => 1e9 * 8 ** (l - 1),
  },
  combo: {
    icon: "🔥",
    name: (l) => `Combo ${l}`,
    text: (l) => `Press fast to build up to ×${comboMax(l).toFixed(1)}`,
    cost: (l) => 2000 * 8 ** (l - 1),
  },
};

const autoRate = (l: number) => (l <= 0 ? 0 : 2 ** (l - 1));
const luckChance = (l: number) => (l <= 0 ? 0 : Math.min(0.05 * l, 0.5));
const luckMult = (l: number) => 10 * 2 ** Math.max(0, l - 10);
const comboMax = (l: number) => 1 + l;

// Which branches show up: Power is the root. Getting Double Press splits the
// tree into Power, Robot Finger and Lucky. Quad Press grows a Combo branch.
function branchOpen(b: Branch): boolean {
  const p = save.levels.power;
  if (b === "power") return true;
  if (b === "combo") return p >= 2;
  if (b === "mega") return p >= 10;
  if (b === "tough") return save.items.rocket > 0;
  return p >= 1;
}

const perPress = () => 2 ** save.levels.power * 10 ** save.levels.mega;

// ---------- The shop ----------
// Opens after 500 clicks. Everything in it presses the button for you, and
// each one you buy costs a bit more than the last.

const SHOP_AT = 500;

type ShopInfo = { name: string; icon: string; rate: number; base: number; blurb: string };
const ITEMS: Record<Item, ShopInfo> = {
  washer: { name: "Pressure Washer", icon: "💦", rate: 3, base: 500, blurb: "Blasts the button with water" },
  rocket: { name: "Rocket Launcher", icon: "🚀", rate: 25, base: 5000, blurb: "Fires rockets at the button" },
  sun: { name: "The Sun", icon: "☀️", rate: 300, base: 100000, blurb: "Presses it with pure sunshine" },
  // The Mega Shop's pressers.
  volcano: { name: "Volcano", icon: "🌋", rate: 5000, base: 5e9, blurb: "Spits lava at the button" },
  hole: { name: "Black Hole", icon: "🕳️", rate: 80000, base: 100e9, blurb: "Sucks the button down" },
  robot: { name: "Giant Robot", icon: "🤖", rate: 1.5e6, base: 3e12, blurb: "Punches the button" },
  // The Giga Shop's pressers.
  nova: { name: "Supernova", icon: "", rate: 1e9, base: 2.1e67, blurb: "Explodes star power at the button" },
  galaxy: { name: "Whole Galaxy", icon: "", rate: 5e10, base: 1e70, blurb: "A billion stars press at once" },
  multiverse: { name: "The Multiverse", icon: "", rate: 6.7e12, base: 6.7e73, blurb: "Every universe presses it" },
};
const ITEM_ORDER: Item[] = ["washer", "rocket", "sun", "volcano", "hole", "robot", "nova", "galaxy", "multiverse"];
const GIGA_ITEMS: Item[] = ["nova", "galaxy", "multiverse"];
const GIGA_AT = 2.1e67;
const SHOP_ITEMS: Item[] = ["washer", "rocket", "sun"];
const MEGA_ITEMS: Item[] = ["volcano", "hole", "robot"];
const itemCost = (i: Item) => Math.ceil(ITEMS[i].base * 1.15 ** save.items[i]);
const shopRate = () => ITEM_ORDER.reduce((sum, i) => sum + ITEMS[i].rate * save.items[i], 0);
// Every press a second from robot fingers and the shop, before Power.
const autoTotal = () => autoRate(save.levels.auto) + shopRate();

// ---------- The Mega Shop ----------
// Opens once the counter reaches 5 billion.

const MEGA_AT = 5e9;

// Destruction: Sharper Rockets break the button in fewer hits, Bigger BOOM
// doubles the explosion bonus, and the Meteor falls and blows it up by itself.
type WreckInfo = { name: string; icon: string; max: number; cost: (l: number) => number; text: (l: number) => string };
const WRECKS: Record<Wreck, WreckInfo> = {
  sharp: {
    name: "Sharper Rockets",
    icon: "🎯",
    max: 6,
    cost: (l) => 5e9 * 4 ** l,
    text: (l) => `Button breaks after ${boomAt(l + 1)} rocket hits (now ${boomAt(l)})`,
  },
  bigBoom: {
    name: "Bigger BOOM",
    icon: "💣",
    max: Infinity,
    cost: (l) => 8e9 * 5 ** l,
    text: (l) => `BOOM bonus ×${fmt(2 ** (l + 1))} (now ×${fmt(2 ** l)})`,
  },
  meteor: {
    name: "Meteor",
    icon: "☄️",
    max: 5,
    cost: (l) => 20e9 * 6 ** l,
    text: (l) => `A meteor smashes the button every ${meteorEvery(l + 1)} seconds` + (l > 0 ? ` (now ${meteorEvery(l)})` : ""),
  },
};
const WRECK_ORDER: Wreck[] = ["sharp", "bigBoom", "meteor"];
// Rocket hits the button takes before it blows up. Sharper Rockets make it
// fewer, Tough Button (in the tree) adds 15 more per level.
const boomAt = (sharp: number, tough = save.levels.tough) => Math.max(10, 40 - 5 * sharp) + 15 * tough;
const meteorEvery = (l: number) => Math.max(15, 65 - 10 * l);

// Boosts: pay now, earn way more for a little while. They cost however many
// seconds of your helpers' pressing, so they're always worth it.
const BOOSTS = [
  { mult: 2, secs: 60, price: 30, name: "2× Potion", icon: "🧪" },
  { mult: 10, secs: 30, price: 120, name: "10× Power-Up", icon: "⚡" },
  { mult: 100, secs: 10, price: 300, name: "100× Frenzy", icon: "🌟" },
];
const income = () => autoTotal() * perPress();
const boostCost = (k: number) => Math.max(1e9, Math.ceil(income() * BOOSTS[k]!.price));
function boostMult(): number {
  const now = Date.now();
  save.boosts = save.boosts.filter((b) => b.until > now);
  return save.boosts.reduce((m, b) => m * b.mult, 1);
}

// ---------- Elements ----------

const countEl = document.querySelector<HTMLElement>("#count")!;
const rateEl = document.querySelector<HTMLElement>("#rate")!;
const comboEl = document.querySelector<HTMLElement>("#combo")!;
const pressBtn = document.querySelector<HTMLButtonElement>("#press")!;
const pops = document.querySelector<HTMLElement>("#pops")!;
const treeEl = document.querySelector<HTMLElement>("#tree")!;
const resetBtn = document.querySelector<HTMLButtonElement>("#reset")!;
const shopBtn = document.querySelector<HTMLButtonElement>("#shop")!;
const shopProgress = document.querySelector<HTMLElement>("#shop-progress")!;
const shopDialog = document.querySelector<HTMLDialogElement>("#shop-dialog")!;
const shopItems = document.querySelector<HTMLElement>("#shop-items")!;
const megaBtn = document.querySelector<HTMLButtonElement>("#mega")!;
const megaProgress = document.querySelector<HTMLElement>("#mega-progress")!;
const megaDialog = document.querySelector<HTMLDialogElement>("#mega-dialog")!;
const gigaBtn = document.querySelector<HTMLButtonElement>("#giga")!;
const gigaProgress = document.querySelector<HTMLElement>("#giga-progress")!;
const gigaDialog = document.querySelector<HTMLDialogElement>("#giga-dialog")!;
const boostEl = document.querySelector<HTMLElement>("#boost")!;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Pressing ----------

let combo = 0;
let lastPress = 0;

function comboMult(): number {
  const l = save.levels.combo;
  if (l <= 0) return 1;
  return Math.min(1 + combo * 0.1, comboMax(l));
}

function pop(text: string, gold: boolean): void {
  if (calm) return;
  const el = document.createElement("span");
  el.className = gold ? "pop gold" : "pop";
  el.textContent = text;
  el.style.left = `${30 + Math.random() * 40}%`;
  pops.append(el);
  el.addEventListener("animationend", () => el.remove());
}

function press(): void {
  if (broken) return; // No button to press right now!
  const now = performance.now();
  if (save.levels.combo > 0) {
    combo = now - lastPress < 600 ? combo + 1 : 1;
  }
  lastPress = now;
  save.clicks++;
  if (save.clicks === SHOP_AT) openShopSpot(true);
  let gain = perPress() * comboMult() * boostMult();
  const lucky = Math.random() < luckChance(save.levels.lucky);
  if (lucky) gain *= luckMult(save.levels.lucky);
  gain = Math.floor(gain);
  save.count += gain;
  dirty = true;
  pop(`+${fmt(gain)}${lucky ? "!" : ""}`, lucky);
  draw();
}

pressBtn.addEventListener("click", press);
// Holding Enter shouldn't machine-gun the button.
pressBtn.addEventListener("keydown", (e) => {
  if (e.repeat) e.preventDefault();
});

// ---------- Upgrades ----------

function buy(b: Branch): void {
  const next = save.levels[b] + 1;
  const cost = BRANCHES[b].cost(next);
  if (save.count < cost) return;
  save.count -= cost;
  save.levels[b] = next;
  store();
  buildTree();
  draw();
  // Keep the keyboard on the same branch after the tree rebuilds.
  treeEl.querySelector<HTMLButtonElement>(`[data-branch="${b}"]`)?.focus();
}

const ORDER: Branch[] = ["auto", "power", "mega", "tough", "lucky", "combo"];

function nodeHtml(b: Branch, lvl: number, state: "got" | "next"): string {
  const info = BRANCHES[b];
  if (state === "got") {
    return `<div class="node got"><span class="icon">${info.icon}</span><span class="name">${info.name(lvl)}</span><span class="tick">✓</span></div>`;
  }
  return `<button class="node next" data-branch="${b}" type="button">
    <span class="icon">${info.icon}</span>
    <span class="name">${info.name(lvl)}</span>
    <small>${info.text(lvl)}</small>
    <strong class="cost">${fmt(info.cost(lvl))} presses</strong>
  </button>`;
}

function buildTree(): void {
  const open = ORDER.filter(branchOpen);
  let html = "";
  if (save.levels.power === 0) {
    // Only the root so far.
    html = `<div class="root">${nodeHtml("power", 1, "next")}</div>`;
  } else {
    html = `<div class="root">${nodeHtml("power", 1, "got")}</div><div class="branches">`;
    for (const b of open) {
      const have = save.levels[b];
      const start = b === "power" ? 2 : 1;
      let col = "";
      // Show only the last two you got, so the tree doesn't get too tall.
      const firstShown = Math.max(start, have - 1);
      if (firstShown > start) col += `<div class="more">+${firstShown - start} more</div>`;
      for (let l = firstShown; l <= have; l++) col += nodeHtml(b, l, "got");
      col += nodeHtml(b, have + 1, "next");
      html += `<div class="branch ${b}">${col}</div>`;
    }
    html += "</div>";
  }
  treeEl.innerHTML = html;
  for (const btn of treeEl.querySelectorAll<HTMLButtonElement>("button[data-branch]")) {
    btn.addEventListener("click", () => buy(btn.dataset["branch"] as Branch));
  }
  draw();
}

// ---------- Shop ----------

function openShopSpot(fresh: boolean): void {
  shopBtn.disabled = false;
  shopBtn.setAttribute("aria-label", "Open the shop");
  shopBtn.classList.add("open");
  if (fresh && !calm) shopBtn.classList.add("unfolding");
  shopProgress.textContent = fresh ? "The shop is open!" : "";
  if (fresh) store();
}

function buildShop(): void {
  shopItems.innerHTML = SHOP_ITEMS.map(
    (i) => `<button class="item" data-item="${i}" type="button">
      <span class="icon">${ITEMS[i].icon}</span>
      <span class="info"><span class="name">${ITEMS[i].name}</span>
      <small>${ITEMS[i].blurb}: +${fmt(ITEMS[i].rate)} presses a second</small>
      <small class="own"></small></span>
      <strong class="cost"></strong>
    </button>`,
  ).join("");
  for (const btn of shopItems.querySelectorAll<HTMLButtonElement>("button[data-item]")) {
    btn.addEventListener("click", () => buyItem(btn.dataset["item"] as Item));
  }
  drawShop();
}

const itemHtml = (i: Item) => `<button class="item" data-item="${i}" type="button">
      <span class="icon">${ITEMS[i].icon}</span>
      <span class="info"><span class="name">${ITEMS[i].name}</span>
      <small>${ITEMS[i].blurb}: +${fmt(ITEMS[i].rate)} presses a second</small>
      <small class="own"></small></span>
      <strong class="cost"></strong>
    </button>`;

function buildMega(): void {
  const q = (id: string) => megaDialog.querySelector<HTMLElement>(id)!;
  q("#mega-items").innerHTML = MEGA_ITEMS.map(itemHtml).join("");
  q("#mega-skins").innerHTML = SKIN_ORDER.map(
    (k) => `<button class="item" data-skin="${k}" type="button">
      <span class="swatch" style="background:${SKINS[k].look}"></span>
      <span class="info"><span class="name">${SKINS[k].name}</span><small class="own"></small></span>
      <strong class="cost"></strong>
    </button>`,
  ).join("");
  q("#mega-boom").innerHTML = WRECK_ORDER.map(
    (w) => `<button class="item" data-wreck="${w}" type="button">
      <span class="icon">${WRECKS[w].icon}</span>
      <span class="info"><span class="name"></span><small class="what"></small></span>
      <strong class="cost"></strong>
    </button>`,
  ).join("");
  q("#mega-boosts").innerHTML = BOOSTS.map(
    (b, k) => `<button class="item" data-boost="${k}" type="button">
      <span class="icon">${b.icon}</span>
      <span class="info"><span class="name">${b.name}</span>
      <small>Everything earns ${b.mult}× for ${b.secs} seconds</small></span>
      <strong class="cost"></strong>
    </button>`,
  ).join("");
  for (const btn of megaDialog.querySelectorAll<HTMLButtonElement>("button[data-item]")) {
    btn.addEventListener("click", () => buyItem(btn.dataset["item"] as Item));
  }
  for (const btn of megaDialog.querySelectorAll<HTMLButtonElement>("button[data-skin]")) {
    btn.addEventListener("click", () => pickSkin(btn.dataset["skin"] as Skin));
  }
  for (const btn of megaDialog.querySelectorAll<HTMLButtonElement>("button[data-wreck]")) {
    btn.addEventListener("click", () => buyWreck(btn.dataset["wreck"] as Wreck));
  }
  for (const btn of megaDialog.querySelectorAll<HTMLButtonElement>("button[data-boost]")) {
    btn.addEventListener("click", () => buyBoost(Number(btn.dataset["boost"])));
  }
}

function setReady(btn: HTMLElement, ready: boolean): void {
  btn.classList.toggle("ready", ready);
  btn.setAttribute("aria-disabled", String(!ready));
}

function drawMega(): void {
  for (const btn of megaDialog.querySelectorAll<HTMLButtonElement>("button[data-skin]")) {
    const k = btn.dataset["skin"] as Skin;
    const own = save.skins.includes(k);
    const wearing = save.skin === k;
    btn.classList.toggle("owned", own && !wearing);
    btn.classList.toggle("wearing", wearing);
    btn.querySelector(".own")!.textContent = wearing ? "The button is wearing this" : own ? "Yours! Click to wear it" : "";
    btn.querySelector(".cost")!.textContent = wearing ? "Wearing ✓" : own ? "Wear" : `${fmt(SKINS[k].cost)} presses`;
    setReady(btn, !own && save.count >= SKINS[k].cost);
    if (own) btn.setAttribute("aria-disabled", String(wearing));
  }
  for (const btn of megaDialog.querySelectorAll<HTMLButtonElement>("button[data-wreck]")) {
    const w = btn.dataset["wreck"] as Wreck;
    const l = save.wreck[w];
    const maxed = l >= WRECKS[w].max;
    btn.querySelector(".name")!.textContent = `${WRECKS[w].name}${l > 0 ? ` ${l}` : ""}`;
    btn.querySelector(".what")!.textContent = maxed
      ? w === "sharp"
        ? `Button breaks after ${boomAt(l)} hits. That's as sharp as they get!`
        : `A meteor every ${meteorEvery(l)} seconds. That's the most meteors!`
      : WRECKS[w].text(l);
    btn.querySelector(".cost")!.textContent = maxed ? "MAX" : `${fmt(WRECKS[w].cost(l))} presses`;
    btn.classList.toggle("maxed", maxed);
    setReady(btn, !maxed && save.count >= WRECKS[w].cost(l));
  }
  for (const btn of megaDialog.querySelectorAll<HTMLButtonElement>("button[data-boost]")) {
    const cost = boostCost(Number(btn.dataset["boost"]));
    btn.querySelector(".cost")!.textContent = `${fmt(cost)} presses`;
    setReady(btn, save.count >= cost);
  }
}

function pickSkin(k: Skin): void {
  if (!save.skins.includes(k)) {
    if (save.count < SKINS[k].cost) return;
    save.count -= SKINS[k].cost;
    save.skins.push(k);
  }
  save.skin = k;
  wearSkin();
  store();
  drawShop();
  draw();
}

function wearSkin(): void {
  if (save.skin === "classic") delete pressBtn.dataset["skin"];
  else pressBtn.dataset["skin"] = save.skin;
}

function buyWreck(w: Wreck): void {
  const l = save.wreck[w];
  if (l >= WRECKS[w].max) return;
  const cost = WRECKS[w].cost(l);
  if (save.count < cost) return;
  save.count -= cost;
  save.wreck[w] = l + 1;
  if (w === "meteor") nextMeteor = performance.now() + meteorEvery(save.wreck.meteor) * 1000;
  store();
  drawShop();
  draw();
}

function buyBoost(k: number): void {
  const cost = boostCost(k);
  if (save.count < cost) return;
  const b = BOOSTS[k]!;
  save.count -= cost;
  save.boosts.push({ mult: b.mult, until: Date.now() + b.secs * 1000 });
  pop(`${b.icon} ${b.mult}×!`, true);
  store();
  drawShop();
  draw();
}

function openMegaSpot(fresh: boolean): void {
  megaBtn.disabled = false;
  megaBtn.setAttribute("aria-label", "Open the Mega Shop");
  megaBtn.classList.add("open");
  if (fresh && !calm) megaBtn.classList.add("unfolding");
  megaProgress.textContent = fresh ? "The Mega Shop is open!" : "";
  if (fresh) store();
}

function openGigaSpot(fresh: boolean): void {
  gigaBtn.disabled = false;
  gigaBtn.setAttribute("aria-label", "Open the Giga Shop");
  gigaBtn.classList.add("open");
  if (fresh && !calm) gigaBtn.classList.add("unfolding");
  gigaProgress.textContent = fresh ? "The Giga Shop is open!" : "";
  if (fresh) store();
}

function buildGiga(): void {
  const list = gigaDialog.querySelector<HTMLElement>("#giga-items")!;
  list.innerHTML = GIGA_ITEMS.map(itemHtml).join("");
  for (const btn of list.querySelectorAll<HTMLButtonElement>("button[data-item]")) {
    btn.addEventListener("click", () => buyItem(btn.dataset["item"] as Item));
  }
}

gigaBtn.addEventListener("click", () => {
  gigaBtn.classList.remove("unfolding");
  drawShop();
  gigaDialog.showModal();
});

megaBtn.addEventListener("click", () => {
  megaBtn.classList.remove("unfolding");
  drawShop();
  megaDialog.showModal();
});

function drawShop(): void {
  drawMega();
  for (const btn of document.querySelectorAll<HTMLButtonElement>(".shop-window button[data-item]")) {
    const i = btn.dataset["item"] as Item;
    const cost = itemCost(i);
    btn.querySelector(".own")!.textContent = `You have ${save.items[i]}`;
    btn.querySelector(".cost")!.textContent = `${fmt(cost)} presses`;
    const ready = save.count >= cost;
    btn.classList.toggle("ready", ready);
    btn.setAttribute("aria-disabled", String(!ready));
  }
  for (const h of document.querySelectorAll<HTMLElement>("#helpers .helper")) {
    const n = save.items[h.dataset["item"] as Item];
    h.classList.toggle("have", n > 0);
    h.querySelector(".n")!.textContent = n > 1 ? `×${n}` : "";
  }
}

function buyItem(i: Item): void {
  const cost = itemCost(i);
  if (save.count < cost) return;
  save.count -= cost;
  save.items[i]++;
  store();
  drawShop();
  draw();
}

shopBtn.addEventListener("click", () => {
  shopBtn.classList.remove("unfolding");
  drawShop();
  shopDialog.showModal();
});
for (const d of [shopDialog, megaDialog, gigaDialog]) {
  d.querySelector(".close")!.addEventListener("click", () => d.close());
  // Clicking the dark area outside the shop closes it too.
  d.addEventListener("click", (e) => {
    if (e.target === d) d.close();
  });
}

// The helpers shoot things at the button so you can see them pressing it.
// (Just for show: the presses themselves are counted in tick().)
const MISSILE = `<svg viewBox="0 0 64 24" width="54" height="20"><path d="M2 12 L12 5 L12 19 Z" fill="#ffb020" stroke="#1d1d24" stroke-width="2" stroke-linejoin="round"/><path d="M14 4 L8 0 L8 9 Z M14 20 L8 24 L8 15 Z" fill="#e8264a" stroke="#1d1d24" stroke-width="2" stroke-linejoin="round"/><rect x="10" y="6" width="38" height="12" rx="3" fill="#dfe3ea" stroke="#1d1d24" stroke-width="2.5"/><path d="M47 6 Q62 12 47 18 Z" fill="#e8264a" stroke="#1d1d24" stroke-width="2.5" stroke-linejoin="round"/><rect x="24" y="6" width="5" height="12" fill="#e8264a"/></svg>`;
const LAVA = `<svg viewBox="0 0 24 24" width="26" height="26"><circle cx="12" cy="12" r="9" fill="#ff6a1a" stroke="#1d1d24" stroke-width="2.5"/><circle cx="9" cy="9" r="3" fill="#ffdc5a"/></svg>`;
const SWIRL = `<svg viewBox="0 0 24 24" width="28" height="28"><path d="M12 12 m-2 0 a2 2 0 1 1 4 0 a4 4 0 1 1 -8 0 a6 6 0 1 1 12 0 a8 8 0 1 1 -16 0" fill="none" stroke="#9b5cff" stroke-width="2.5" stroke-linecap="round"/></svg>`;
const FIST = `<svg viewBox="0 0 32 24" width="40" height="30"><rect x="2" y="8" width="14" height="8" rx="2" fill="#8c97a8" stroke="#1d1d24" stroke-width="2"/><rect x="14" y="3" width="16" height="18" rx="5" fill="#b9c2cf" stroke="#1d1d24" stroke-width="2.5"/><path d="M20 3 V12 M25 3 V12" stroke="#1d1d24" stroke-width="2"/></svg>`;
const STAR = `<svg viewBox="0 0 24 24" width="28" height="28"><path d="M12 1 L15 9 L23 9 L16.5 14 L19 22 L12 17 L5 22 L7.5 14 L1 9 L9 9 Z" fill="#8ee0ff" stroke="#1d1d24" stroke-width="2" stroke-linejoin="round"/></svg>`;
const BUBBLE = `<svg viewBox="0 0 24 24" width="28" height="28"><circle cx="12" cy="12" r="9" fill="#1a3a8a" stroke="#1d1d24" stroke-width="2"/><circle cx="9" cy="9" r="2.5" fill="#8ee0ff"/></svg>`;
const SHOTS: Record<Item, string> = {
  washer: "💧", rocket: MISSILE, sun: "✨", volcano: LAVA, hole: SWIRL, robot: FIST,
  nova: STAR, galaxy: STAR, multiverse: BUBBLE,
};
ITEMS.rocket.icon = MISSILE;
// The Mega Shop uses the same drawings as the helpers next to the button.
// The tabby from Pet the Cat is asleep on top of the Multiverse. Its picture
// has a white background, so it's multiplied in: only the cat shows.
{
  const mv = document.querySelector<SVGSVGElement>("#helpers .helper.multiverse svg")!;
  mv.setAttribute("viewBox", "0 -14 64 62");
  mv.insertAdjacentHTML(
    "beforeend",
    `<image class="tabby" href="${tabbyUrl}" x="0" y="-6" width="36" height="20.3" style="mix-blend-mode:multiply"/>` +
      `<text class="zzz" x="38" y="-4" font-size="9" font-weight="900" fill="#1a3a8a">z</text>` +
      `<text class="zzz" x="44" y="-9" font-size="11" font-weight="900" fill="#1a3a8a">Z</text>`,
  );
}
for (const i of [...MEGA_ITEMS, ...GIGA_ITEMS]) ITEMS[i].icon = document.querySelector(`#helpers .helper.${i} svg`)!.outerHTML;
const nextShot: Record<Item, number> = { washer: 0, rocket: 0, sun: 0, volcano: 0, hole: 0, robot: 0, nova: 0, galaxy: 0, multiverse: 0 };
const zone = document.querySelector<HTMLElement>(".press-zone")!;

function shoot(i: Item): void {
  const from = document.querySelector<HTMLElement>(`#helpers .helper.${i}`)!;
  const z = zone.getBoundingClientRect();
  const f = from.getBoundingClientRect();
  const b = pressBtn.getBoundingClientRect();
  const x0 = f.left + f.width / 2 - z.left;
  const y0 = f.top + f.height / 2 - z.top;
  const x1 = b.left + b.width / 2 - z.left + (Math.random() - 0.5) * 80;
  const y1 = b.top + b.height / 2 - z.top + (Math.random() - 0.5) * 80;
  const shot = document.createElement("span");
  shot.className = `shot ${i}`;
  shot.innerHTML = SHOTS[i];
  shot.style.left = `${x0}px`;
  shot.style.top = `${y0}px`;
  zone.append(shot);
  const angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  const fly = shot.animate(
    [
      { transform: `translate(-50%, -50%) rotate(${angle}deg)` },
      { transform: `translate(calc(${x1 - x0}px - 50%), calc(${y1 - y0}px - 50%)) rotate(${angle}deg)` },
    ],
    { duration: i === "sun" ? 260 : i === "rocket" || i === "volcano" ? 420 : i === "robot" ? 220 : 340, easing: "ease-in" },
  );
  fly.onfinish = () => {
    shot.remove();
    if (broken) return;
    if (i === "rocket") {
      pop("💥", false);
      damage++;
      showDamage();
      if (damage >= boomAt(save.wreck.sharp)) blowUp();
      if (broken) return;
    }
    pressBtn.classList.remove("hit");
    void pressBtn.offsetWidth;
    pressBtn.classList.add("hit");
  };
  from.animate([{ transform: "scale(1)" }, { transform: "scale(1.15)" }, { transform: "scale(1)" }], 200);
}

// ---------- Blowing up the button ----------
// Every rocket that hits cracks the button a bit more. After enough hits it
// blows up into pieces, pays out a big bonus, and a new button pops back.

let damage = 0;
let broken = false;

function showDamage(): void {
  pressBtn.dataset["damage"] = String(Math.min(3, Math.floor((damage / boomAt(save.wreck.sharp)) * 4)));
}

function blowUp(): void {
  broken = true;
  damage = 0;
  // A tougher button took more hits, so it pays more when it finally goes.
  const toughBonus = boomAt(save.wreck.sharp) / boomAt(save.wreck.sharp, 0);
  const bonus = Math.floor(Math.max(100 * perPress(), income() * 30) * 2 ** save.wreck.bigBoom * toughBonus * boostMult());
  save.count += bonus;
  dirty = true;

  const z = zone.getBoundingClientRect();
  const b = pressBtn.getBoundingClientRect();
  const cx = b.left + b.width / 2 - z.left;
  const cy = b.top + b.height / 2 - z.top;

  const boom = document.createElement("div");
  boom.className = "boom";
  boom.style.left = `${cx}px`;
  boom.style.top = `${cy}px`;
  boom.innerHTML = `<svg viewBox="-100 -100 200 200" width="640" height="640"><path d="${burst(16, 95, 55)}" fill="#ffb020" stroke="#1d1d24" stroke-width="5" stroke-linejoin="round"/><path d="${burst(12, 60, 34)}" fill="#fff36b" stroke="#1d1d24" stroke-width="4" stroke-linejoin="round"/><text x="0" y="12" text-anchor="middle" font-size="40" font-weight="900" fill="#e8264a" stroke="#1d1d24" stroke-width="2">BOOM!</text></svg>`;
  zone.append(boom);
  boom.addEventListener("animationend", () => boom.remove());

  // Pieces of the button flying everywhere.
  // A white flash over everything, and the whole screen shakes.
  const flash = document.createElement("div");
  flash.className = "flash";
  document.body.append(flash);
  flash.addEventListener("animationend", () => flash.remove());
  if (!calm) {
    document.body.classList.remove("quake");
    void document.body.offsetWidth;
    document.body.classList.add("quake");
    window.setTimeout(() => document.body.classList.remove("quake"), 750);
  }

  for (let k = 0; k < 36; k++) {
    const bit = document.createElement("span");
    bit.className = "bit";
    bit.style.left = `${cx}px`;
    bit.style.top = `${cy}px`;
    const size = 16 + Math.random() * 40;
    bit.style.width = bit.style.height = `${size}px`;
    bit.style.background = SKINS[save.skin].bit;
    zone.append(bit);
    const a = Math.random() * Math.PI * 2;
    const d = 250 + Math.random() * 450;
    bit
      .animate(
        [
          { transform: "translate(-50%, -50%) rotate(0deg)", opacity: 1 },
          {
            transform: `translate(calc(${Math.cos(a) * d}px - 50%), calc(${Math.sin(a) * d + 120}px - 50%)) rotate(${Math.random() * 720 - 360}deg)`,
            opacity: 0,
          },
        ],
        { duration: 1400, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
      )
      .finished.then(() => bit.remove());
  }

  pressBtn.classList.add("gone");
  pressBtn.disabled = true;
  pop(`BOOM! +${fmt(bonus)}`, true);
  draw();
  window.setTimeout(() => {
    broken = false;
    pressBtn.dataset["damage"] = "0";
    pressBtn.classList.remove("gone");
    pressBtn.disabled = false;
    pressBtn.classList.add("rebuilt");
    pressBtn.addEventListener("animationend", () => pressBtn.classList.remove("rebuilt"), { once: true });
  }, 2500);
}

// A spiky explosion shape.
function burst(points: number, outer: number, inner: number): string {
  let d = "";
  for (let k = 0; k < points * 2; k++) {
    const r = k % 2 === 0 ? outer * (0.85 + Math.random() * 0.15) : inner;
    const a = (k / (points * 2)) * Math.PI * 2;
    d += `${k === 0 ? "M" : "L"}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)} `;
  }
  return d + "Z";
}

// ---------- The Meteor ----------

let nextMeteor = performance.now() + meteorEvery(Math.max(1, save.wreck.meteor)) * 1000;
let meteorFalling = false;

function dropMeteor(): void {
  meteorFalling = true;
  const b = pressBtn.getBoundingClientRect();
  const x1 = b.left + b.width / 2;
  const y1 = b.top + b.height / 2;
  const x0 = Math.min(window.innerWidth + 120, x1 + 900);
  const y0 = y1 - 900;
  const done = () => {
    meteorFalling = false;
    if (!broken) blowUp();
  };
  if (calm) return done();
  const m = document.createElement("div");
  m.className = "meteor";
  m.innerHTML = `<svg viewBox="0 0 160 120" width="200" height="150"><path d="M70 50 L150 6 L120 40 L158 30 L110 70 Z" fill="#ffb020" stroke="#1d1d24" stroke-width="3" stroke-linejoin="round"/><path d="M70 52 L130 24 L108 48 Z" fill="#fff36b"/><circle cx="56" cy="70" r="40" fill="#7a6a62" stroke="#1d1d24" stroke-width="4"/><circle cx="44" cy="62" r="9" fill="#5a4c45"/><circle cx="66" cy="84" r="7" fill="#5a4c45"/><circle cx="70" cy="56" r="5" fill="#5a4c45"/></svg>`;
  document.body.append(m);
  const fall = m.animate(
    [
      { transform: `translate(${x0 - 56}px, ${y0 - 70}px) scale(0.6)` },
      { transform: `translate(${x1 - 56}px, ${y1 - 70}px) scale(1)` },
    ],
    { duration: 1100, easing: "ease-in" },
  );
  fall.onfinish = () => {
    m.remove();
    done();
  };
}

function shootAll(now: number): void {
  if (calm) return;
  for (const i of ITEM_ORDER) {
    const n = save.items[i];
    if (n <= 0 || now < nextShot[i]) continue;
    shoot(i);
    // More of them shoot more often, but never faster than 6 a second.
    nextShot[i] = now + Math.max(170, 900 / Math.sqrt(n));
  }
}

// ---------- Drawing ----------

let notice = "";
let noticeUntil = 0;

function draw(): void {
  cap();
  countEl.textContent = save.count >= MAX ? `${fmt(save.count)} MAX!` : fmt(save.count);
  const auto = autoTotal() * perPress();
  if (performance.now() < noticeUntil) rateEl.textContent = notice;
  else rateEl.textContent = `${fmt(perPress())} per press` + (auto > 0 ? `  •  ${fmt(auto)} a second` : "");
  const m = comboMult();
  comboEl.textContent = save.levels.combo > 0 && m > 1 ? `🔥 Combo ×${m.toFixed(1)}` : "";
  for (const btn of treeEl.querySelectorAll<HTMLButtonElement>("button[data-branch]")) {
    const b = btn.dataset["branch"] as Branch;
    const ready = save.count >= BRANCHES[b].cost(save.levels[b] + 1);
    btn.classList.toggle("ready", ready);
    btn.setAttribute("aria-disabled", String(!ready));
  }
  if (save.clicks < SHOP_AT) shopProgress.textContent = `${save.clicks} / ${SHOP_AT} clicks`;
  if (!save.mega) {
    if (save.count >= MEGA_AT) {
      save.mega = true;
      openMegaSpot(true);
    } else megaProgress.textContent = `${fmt(save.count)} / 5B presses`;
  }
  if (!save.giga) {
    if (save.count >= GIGA_AT) {
      save.giga = true;
      openGigaSpot(true);
    } else gigaProgress.textContent = `${fmt(save.count)} / ${fmt(GIGA_AT)} presses`;
  }
  const bm = boostMult();
  if (bm > 1) {
    const left = Math.ceil((Math.max(...save.boosts.map((b) => b.until)) - Date.now()) / 1000);
    boostEl.textContent = `⚡ Boost ×${fmt(bm)} for ${left}s`;
  } else boostEl.textContent = "";
  if (shopDialog.open || megaDialog.open || gigaDialog.open) drawShop();
}

// ---------- Robot fingers and combo cool-down ----------

let last = performance.now();
let autoFrac = 0;
function tick(now: number): void {
  const dt = Math.min((now - last) / 1000, 1);
  last = now;
  const rate = autoTotal();
  shootAll(now);
  if (rate > 0) {
    autoFrac += rate * dt;
    const whole = Math.floor(autoFrac);
    if (whole > 0) {
      autoFrac -= whole;
      save.count += whole * perPress() * boostMult();
      dirty = true;
    }
  }
  if (save.wreck.meteor > 0 && !broken && !meteorFalling && now >= nextMeteor) {
    nextMeteor = now + meteorEvery(save.wreck.meteor) * 1000;
    dropMeteor();
  }
  if (combo > 0 && now - lastPress > 600) combo = 0;
  draw();
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// While the page was closed the robot fingers kept pressing (up to 8 hours).
const AWAY_KEY = "press-me:last-seen";
const seen = Number(localStorage.getItem(AWAY_KEY));
if (seen > 0 && autoTotal() > 0) {
  const secs = Math.min((Date.now() - seen) / 1000, 8 * 3600);
  const earned = Math.floor(secs * autoTotal()) * perPress();
  if (earned > 0) {
    save.count += earned;
    notice = `Your helpers pressed ${fmt(earned)} while you were gone!`;
    noticeUntil = performance.now() + 5000;
  }
}
window.setInterval(() => {
  localStorage.setItem(AWAY_KEY, String(Date.now()));
  if (dirty) store();
}, 1000);
// Save the moment you leave: closing the page, going back to Games 8,
// switching tabs or hiding the window. (boot.ts then copies it to the save file.)
const saveOnExit = () => {
  localStorage.setItem(AWAY_KEY, String(Date.now()));
  store();
};
window.addEventListener("pagehide", saveOnExit);
window.addEventListener("beforeunload", saveOnExit);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") saveOnExit();
});

resetBtn.addEventListener("click", () => {
  if (!confirm("Start over? This erases all your presses and upgrades.")) return;
  Object.assign(save, fresh());
  combo = 0;
  store();
  location.reload();
});

buildShop();
buildMega();
buildGiga();
wearSkin();
if (save.clicks >= SHOP_AT) openShopSpot(false);
if (save.mega) openMegaSpot(false);
if (save.giga) openGigaSpot(false);
buildTree();
export {};
