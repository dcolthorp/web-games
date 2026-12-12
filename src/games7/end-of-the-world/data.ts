// Everything in End of the World that's just numbers: the ground you dig,
// the stuff you can build in your bunker, and the upgrades you can buy.

export const WORLD_PEOPLE = 8_000_000_000;
export const RUN_MS = 60 * 60 * 1000; // one hour until the meteor hits

export type Res = "dirt" | "stone" | "coal" | "iron" | "gold" | "crystal" | "fossil";
export const RES: Res[] = ["dirt", "stone", "coal", "iron", "gold", "crystal", "fossil"];
export const RES_NAME: Record<Res, string> = {
  dirt: "Dirt",
  stone: "Stone",
  coal: "Coal",
  iron: "Iron",
  gold: "Gold",
  crystal: "Crystal",
  fossil: "Fossil",
};
export const RES_COLOR: Record<Res, string> = {
  dirt: "#9a6334",
  stone: "#8a8f98",
  coal: "#2b2b33",
  iron: "#d9a37a",
  gold: "#ffd23f",
  crystal: "#7df9ff",
  fossil: "#f1e6c8",
};
/** What the Supply Truck pays for one. Dirt is for building, so it's not for sale. */
export const SELL: Record<Res, number> = { dirt: 0, stone: 1, coal: 4, iron: 12, gold: 45, crystal: 160, fossil: 120 };

// ---- The ground ----

export const T = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  CLAY: 3,
  STONE: 4,
  DEEP: 5,
  COAL: 6,
  IRON: 7,
  GOLD: 8,
  CRYSTAL: 9,
  FOSSIL: 10,
  LAVA: 11,
  BEDROCK: 12,
  RUBBLE: 13,
  SCORCHED: 14,
} as const;

export interface TileInfo {
  name: string;
  hard: number; // how long it takes to dig (with power 1)
  power: number; // the digging power you need to dig it at all
  drop: Res | null;
  colors: [string, string, string]; // main, dark specks, light specks
  ore?: string; // ore tiles: the colour of the ore bits
}

export const TILES: Record<number, TileInfo> = {
  [T.GRASS]: { name: "Grass", hard: 0.8, power: 1, drop: "dirt", colors: ["#9a6334", "#7a4a24", "#b57a45"] },
  [T.DIRT]: { name: "Dirt", hard: 1, power: 1, drop: "dirt", colors: ["#8b5a2b", "#6e4420", "#a5703c"] },
  [T.CLAY]: { name: "Clay", hard: 1.6, power: 1, drop: "dirt", colors: ["#b0613f", "#8e4a2e", "#c97a55"] },
  [T.STONE]: { name: "Stone", hard: 3, power: 2, drop: "stone", colors: ["#6f7480", "#565a64", "#878c97"] },
  [T.DEEP]: { name: "Deep stone", hard: 7, power: 4, drop: "stone", colors: ["#3f3b4f", "#2d2a3a", "#55506a"] },
  [T.COAL]: { name: "Coal", hard: 2.5, power: 1, drop: "coal", colors: ["#6f7480", "#565a64", "#878c97"], ore: "#1d1d24" },
  [T.IRON]: { name: "Iron", hard: 4, power: 2, drop: "iron", colors: ["#6f7480", "#565a64", "#878c97"], ore: "#e0a57c" },
  [T.GOLD]: { name: "Gold", hard: 6, power: 4, drop: "gold", colors: ["#3f3b4f", "#2d2a3a", "#55506a"], ore: "#ffd23f" },
  [T.CRYSTAL]: { name: "Crystal", hard: 10, power: 8, drop: "crystal", colors: ["#3f3b4f", "#2d2a3a", "#55506a"], ore: "#7df9ff" },
  [T.FOSSIL]: { name: "Fossil", hard: 3, power: 2, drop: "fossil", colors: ["#6f7480", "#565a64", "#878c97"], ore: "#f1e6c8" },
  [T.LAVA]: { name: "Lava", hard: 999, power: 999, drop: null, colors: ["#ff5a1f", "#c22d0c", "#ffb347"] },
  [T.BEDROCK]: { name: "Bedrock", hard: 999, power: 999, drop: null, colors: ["#16141c", "#0b0a0f", "#24212d"] },
  [T.RUBBLE]: { name: "Rubble", hard: 0.7, power: 1, drop: "stone", colors: ["#7c7466", "#5d564b", "#9a9282"] },
  [T.SCORCHED]: { name: "Scorched", hard: 1.2, power: 1, drop: "dirt", colors: ["#2a1712", "#140a07", "#5a2414"] },
};

export const isSolid = (t: number): boolean => t !== T.AIR && t !== T.LAVA;

// ---- Things you build in the bunker ----

export type Cost = Partial<Record<Res | "coins", number>>;
export type Mount = "floor" | "ceiling" | "wall";

export interface ItemDef {
  id: string;
  name: string;
  w: number;
  h: number;
  mount: Mount;
  cost: Cost;
  cozy: number;
  food?: number; // meals a second
  meals?: number; // meals you get right away
  light?: number; // how far it lights up (tiles)
  beam?: boolean; // holds the ceiling up in earthquakes
  blurb: string;
  income?: number; // coins a second (oil drills), more the deeper it is
  tab: "cozy" | "food" | "money" | "other";
}

export const ITEMS: ItemDef[] = [
  // Cozy
  { id: "lamp", name: "Hanging Lamp", w: 1, h: 1, mount: "ceiling", cost: { coal: 2 }, cozy: 2, light: 6, blurb: "Lights up the dark. Cozy +2", tab: "cozy" },
  { id: "plant", name: "Potted Plant", w: 1, h: 1, mount: "floor", cost: { dirt: 6 }, cozy: 2, blurb: "A little green. Cozy +2", tab: "cozy" },
  { id: "bunk", name: "Bunk Bed", w: 2, h: 2, mount: "floor", cost: { dirt: 8, stone: 4 }, cozy: 3, blurb: "Comfy-ish. Cozy +3", tab: "cozy" },
  { id: "rug", name: "Fluffy Rug", w: 2, h: 1, mount: "floor", cost: { coins: 25 }, cozy: 3, blurb: "Warm toes. Cozy +3", tab: "cozy" },
  { id: "beanbag", name: "Beanbag", w: 1, h: 1, mount: "floor", cost: { coins: 40 }, cozy: 3, blurb: "Flop! Cozy +3", tab: "cozy" },
  { id: "shelf", name: "Bookshelf", w: 1, h: 2, mount: "floor", cost: { stone: 10, coins: 20 }, cozy: 4, blurb: "Stories for later. Cozy +4", tab: "cozy" },
  { id: "painting", name: "Painting", w: 1, h: 1, mount: "wall", cost: { coins: 60 }, cozy: 4, blurb: "A picture of the sky. Cozy +4", tab: "cozy" },
  { id: "couch", name: "Couch", w: 3, h: 1, mount: "floor", cost: { coins: 90, iron: 2 }, cozy: 6, blurb: "Big squishy couch. Cozy +6", tab: "cozy" },
  { id: "fireplace", name: "Fireplace", w: 2, h: 2, mount: "floor", cost: { stone: 20, coal: 8 }, cozy: 8, light: 5, blurb: "Crackle crackle. Cozy +8", tab: "cozy" },
  { id: "tv", name: "Big TV", w: 2, h: 1, mount: "wall", cost: { iron: 6, coins: 150 }, cozy: 8, blurb: "Cartoons forever. Cozy +8", tab: "cozy" },
  { id: "cat", name: "Bunker Cat", w: 1, h: 1, mount: "floor", cost: { coins: 400 }, cozy: 15, blurb: "Purrrr. Cozy +15", tab: "cozy" },
  { id: "hottub", name: "Hot Tub", w: 3, h: 1, mount: "floor", cost: { iron: 12, gold: 4 }, cozy: 20, blurb: "Bubbly! Cozy +20", tab: "cozy" },
  { id: "disco", name: "Disco Ball", w: 1, h: 1, mount: "ceiling", cost: { crystal: 3 }, cozy: 25, light: 7, blurb: "Party in the bunker. Cozy +25", tab: "cozy" },
  { id: "arcade", name: "Arcade Machine", w: 1, h: 2, mount: "floor", cost: { gold: 6, crystal: 2 }, cozy: 35, light: 3, blurb: "Beep boop. Cozy +35", tab: "cozy" },
  { id: "fossildisplay", name: "Dino Skeleton", w: 3, h: 2, mount: "floor", cost: { fossil: 8 }, cozy: 60, blurb: "A whole dinosaur! Cozy +60", tab: "cozy" },
  // Food
  { id: "cans", name: "Canned Food Shelf", w: 1, h: 2, mount: "floor", cost: { coins: 30 }, cozy: 0, meals: 50_000, blurb: "50,000 meals right away", tab: "food" },
  { id: "mushrooms", name: "Mushroom Farm", w: 2, h: 1, mount: "floor", cost: { dirt: 10, coal: 3 }, cozy: 1, food: 60, blurb: "Grows 60 meals a second", tab: "food" },
  { id: "fishtank", name: "Fish Tank", w: 2, h: 2, mount: "floor", cost: { iron: 8, stone: 10 }, cozy: 4, food: 900, blurb: "900 meals a second. Cozy +4", tab: "food" },
  { id: "greenhouse", name: "Grow-Lamp Garden", w: 3, h: 2, mount: "floor", cost: { iron: 15, gold: 3 }, cozy: 5, food: 20_000, light: 4, blurb: "20,000 meals a second. Cozy +5", tab: "food" },
  { id: "pizza", name: "Pizza Oven", w: 2, h: 2, mount: "floor", cost: { stone: 40, gold: 6 }, cozy: 10, food: 90_000, light: 3, blurb: "90,000 meals a second. Cozy +10", tab: "food" },
  { id: "duplicator", name: "Food Duplicator", w: 2, h: 2, mount: "floor", cost: { gold: 8, crystal: 5 }, cozy: 3, food: 2_000_000, light: 3, blurb: "2 million meals a second", tab: "food" },
  { id: "infinityfridge", name: "Infinity Fridge", w: 2, h: 2, mount: "floor", cost: { crystal: 20, gold: 10, fossil: 2 }, cozy: 5, food: 60_000_000, light: 3, blurb: "60 million meals a second!!", tab: "food" },
  // Money: oil drills pump coins all the time, even while you're digging.
  { id: "oildrill", name: "Oil Pump", w: 2, h: 2, mount: "floor", cost: { stone: 12, iron: 4 }, cozy: 0, income: 2, blurb: "Pumps oil: 2 coins a second. Deeper = more!", tab: "money" },
  { id: "bigoil", name: "Oil Derrick", w: 2, h: 3, mount: "floor", cost: { iron: 15, gold: 4 }, cozy: 0, income: 20, light: 2, blurb: "20 coins a second. Deeper = more!", tab: "money" },
  { id: "megaoil", name: "Mega Oil Rig", w: 3, h: 3, mount: "floor", cost: { gold: 10, crystal: 6 }, cozy: 0, income: 250, light: 3, blurb: "250 coins a second!! Deeper = more!", tab: "money" },
  // Other
  { id: "beam", name: "Support Beam", w: 1, h: 1, mount: "wall", cost: { stone: 3 }, cozy: 0, beam: true, blurb: "Earthquakes can't drop rubble near it (4 tiles)", tab: "other" },
];
export const ITEM = new Map(ITEMS.map((i) => [i.id, i]));

// ---- Upgrades ----

export interface UpgradeDef {
  id: string;
  name: string;
  cost: Cost;
  blurb: string;
  needs?: string;
  power?: number; // digging power
  space?: number; // multiplies how many people fit in each tile
  food?: number; // multiplies every farm
  boots?: boolean;
  helmet?: boolean;
}

export const UPGRADES: UpgradeDef[] = [
  { id: "pickaxe", name: "Pickaxe", cost: { coins: 40 }, power: 2, blurb: "Dig stone and iron. Digs twice as fast." },
  { id: "drill", name: "Power Drill", cost: { coins: 300, iron: 8 }, power: 4, needs: "pickaxe", blurb: "Dig deep stone and gold." },
  { id: "megadrill", name: "Mega Drill", cost: { coins: 2000, gold: 10 }, power: 8, needs: "drill", blurb: "Dig crystals. Super fast." },
  { id: "laser", name: "Laser Digger", cost: { coins: 9000, crystal: 12 }, power: 20, needs: "megadrill", blurb: "Pew. Everything melts." },

  { id: "stack", name: "Stacking Beds", cost: { coins: 60 }, space: 4, blurb: "4x more people fit in every tile." },
  { id: "hammocks", name: "Hammock Nets", cost: { coins: 500, iron: 10 }, space: 5, needs: "stack", blurb: "5x more people fit in every tile." },
  { id: "shrink", name: "Shrink Ray", cost: { coins: 4000, gold: 12 }, space: 100, needs: "hammocks", blurb: "Everybody gets tiny. 100x more people fit!" },
  { id: "pocket", name: "Pocket Dimensions", cost: { coins: 15000, crystal: 15 }, space: 1000, needs: "shrink", blurb: "Every tile is bigger on the inside. 1000x!" },
  { id: "closet", name: "Infinity Closet", cost: { coins: 60000, crystal: 40, fossil: 4 }, space: 10, needs: "pocket", blurb: "10x more on top of all that." },

  { id: "fertilizer", name: "Super Fertilizer", cost: { coins: 250, coal: 20 }, food: 5, blurb: "Every farm makes 5x more food." },
  { id: "spaceseeds", name: "Space Seeds", cost: { coins: 6000, crystal: 6 }, food: 20, needs: "fertilizer", blurb: "Every farm makes 20x more food." },

  { id: "boots", name: "Rocket Boots", cost: { coins: 150, iron: 4 }, boots: true, blurb: "Jump way higher and climb ladders fast." },
  { id: "helmet", name: "Mega Headlamp", cost: { coins: 120, coal: 10 }, helmet: true, blurb: "See much farther underground." },
];
export const UPGRADE = new Map(UPGRADES.map((u) => [u.id, u]));

export const BASE_PER_TILE = 5; // people that fit in one dug tile, before upgrades

export const ROCKET_COST: Cost = { coins: 8000, iron: 40, gold: 15, crystal: 10 };
export const GROCERY = { coins: 50, meals: 150_000 };

/** Big numbers with words, like "8 billion". */
export function big(n: number): string {
  n = Math.floor(n);
  if (n < 1_000_000) return n.toLocaleString("en-US");
  const names: [number, string][] = [
    [1e18, "quintillion"],
    [1e15, "quadrillion"],
    [1e12, "trillion"],
    [1e9, "billion"],
    [1e6, "million"],
  ];
  for (const [v, name] of names) {
    if (n >= v) {
      const x = n / v;
      return `${x >= 100 ? Math.floor(x) : x.toFixed(x >= 10 ? 1 : 2).replace(/\.?0+$/, "")} ${name}`;
    }
  }
  return String(n);
}

export function costText(c: Cost): string {
  const parts: string[] = [];
  if (c.coins) parts.push(`${c.coins.toLocaleString("en-US")} coins`);
  for (const r of RES) if (c[r]) parts.push(`${c[r]} ${RES_NAME[r].toLowerCase()}`);
  return parts.join(" + ") || "Free";
}
