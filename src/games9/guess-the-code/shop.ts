// What's for sale. A Number Finder costs exactly enough that buying all 20 for
// Nightmare uses up the 5000 gold you'd win, so it can't be a gold machine.

export const FINDER_PRICE = 250;
export const DUD_PRICE = 75;

/** Things you buy once and keep. You can have one of each kind on at a time. */
export type Kind = "paint" | "hat" | "mustache" | "pet";
export interface Good {
  id: string;
  kind: Kind;
  label: string;
  price: number;
  // Colors, left to right. Rock paint is see-through, so the rock shows.
  colors: string[];
  crack?: string;
  // Extra things to draw on the rock.
  look?: "stars" | "bread" | "shine";
  icon?: string;
  about?: string;
}

// Pebbles' jobs: a bit of extra gold on every win, and sometimes a free Dud
// Detector. (Sniffing out one number per rock is the third.)
export const LUCKY_GOLD = 0.1;
export const TREASURE_CHANCE = 0.25;

export const GOODS: Good[] = [
  { id: "bread", kind: "paint", label: "Bread Rock", price: 400, colors: ["#ecc68a"], crack: "#a8682c", look: "bread", icon: "🍞", about: "You can eat it!" },
  { id: "ice", kind: "paint", label: "Ice Rock", price: 500, colors: ["#7fdcffa6"], crack: "#e9fbff" },
  { id: "lava", kind: "paint", label: "Lava Rock", price: 1000, colors: ["#4a0d08c4"], crack: "#ff9a1f" },
  { id: "rainbow", kind: "paint", label: "Rainbow Rock", price: 2000, colors: ["#ff4d4db8", "#ffa62eb8", "#ffe83bb8", "#3fdc6ab8", "#3f9dffb8", "#b05cffb8"], crack: "#ffffff" },
  { id: "gold", kind: "paint", label: "Solid Gold Rock", price: 3000, colors: ["#ffdf5ecc", "#fff6b8d9", "#ffc21fcc", "#e39a08cc", "#fff0a0d9", "#ffc21fcc", "#cf8705cc"], crack: "#a56a00", look: "shine" },
  { id: "galaxy", kind: "paint", label: "Galaxy Rock", price: 5000, colors: ["#140a3ff0", "#5a1c9ce6", "#b0308fd9", "#122a75f0"], crack: "#8fe9ff", look: "stars" },

  { id: "party", kind: "hat", label: "Party Hat", price: 300, colors: ["#ff5fa2"], icon: "🥳" },
  { id: "cowboy", kind: "hat", label: "Cowboy Hat", price: 600, colors: ["#8a5a30"], icon: "🤠" },
  { id: "crown", kind: "hat", label: "Royal Crown", price: 2500, colors: ["#ffcd48"], icon: "👑" },

  { id: "pink-stache", kind: "mustache", label: "Bubblegum Mustache", price: 200, colors: ["#ff8fc4"] },
  { id: "rainbow-stache", kind: "mustache", label: "Rainbow Mustache", price: 1500, colors: ["#ff5a5a", "#ffb02e", "#fff04a", "#45dd70", "#4aa3ff", "#b566ff"] },
  { id: "gold-stache", kind: "mustache", label: "Solid Gold Mustache", price: 3000, colors: ["#ffe58a", "#e9a91f"] },

  { id: "pebbles", kind: "pet", label: "Pebbles the Cat", price: 1000, colors: ["#8d8a96"], icon: "🐱", about: "Finds a little extra gold when you win, sniffs out one right number on every rock, and sometimes digs up a Dud Detector." },
];

export const SHELVES: { kind: Kind; title: string; on: string; off: string }[] = [
  { kind: "paint", title: "Rock paint", on: "Put it on", off: "Take it off" },
  { kind: "hat", title: "Hats for Rashley", on: "Wear it", off: "Take it off" },
  { kind: "mustache", title: "Mustaches for Rashley", on: "Wear it", off: "Take it off" },
  { kind: "pet", title: "A friend", on: "Come here!", off: "Nap time" },
];

/** One color, or a stripe of them from `from` to `to`. */
export function fillOf(ctx: CanvasRenderingContext2D, colors: string[], from: number, to: number): string | CanvasGradient {
  if (colors.length === 1) return colors[0]!;
  const blend = ctx.createLinearGradient(from, 0, to, 0);
  colors.forEach((color, i) => blend.addColorStop(i / (colors.length - 1), color));
  return blend;
}
