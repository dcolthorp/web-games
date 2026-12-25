// What's for sale. A Number Finder costs exactly enough that buying all 20 for
// Nightmare uses up the 5000 gold you'd win, so it can't be a gold machine.

export const FINDER_PRICE = 250;

export interface Paint {
  id: string;
  label: string;
  price: number;
  tint: string;
  crack: string;
}

export const PAINTS: Paint[] = [
  { id: "ice", label: "Ice Rock", price: 500, tint: "#7fdcffa6", crack: "#e9fbff" },
  { id: "lava", label: "Lava Rock", price: 1000, tint: "#4a0d08c4", crack: "#ff9a1f" },
  { id: "gold", label: "Solid Gold Rock", price: 3000, tint: "#ffc21fb8", crack: "#a56a00" },
];
