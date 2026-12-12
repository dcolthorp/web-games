// The ground under the town: a grid of tiles you dig through. Row 0 is the
// grass. Everything above it is sky; everything below is the bunker-to-be.

import { T } from "./data";

export const TS = 10; // pixels in a tile
export const W = 72; // tiles across
export const H = 110; // tiles down (row 0 is the grass)
export const HATCH_X = 36; // where the bunker door is

export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/** A number that's always the same for the same tile (for picking tile pictures). */
export const hash = (x: number, y: number): number => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export class World {
  tiles = new Uint8Array(W * H);
  ladders = new Uint8Array(W * H);

  get(x: number, y: number): number {
    if (y < 0) return T.AIR;
    if (x < 0 || x >= W || y >= H) return T.BEDROCK;
    return this.tiles[y * W + x] ?? T.BEDROCK;
  }
  set(x: number, y: number, t: number): void {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    this.tiles[y * W + x] = t;
    if (t !== T.AIR) this.ladders[y * W + x] = 0;
  }
  ladder(x: number, y: number): boolean {
    if (x < 0 || x >= W || y < 0 || y >= H) return false;
    return this.ladders[y * W + x] === 1;
  }
  setLadder(x: number, y: number, on: boolean): void {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    this.ladders[y * W + x] = on && this.get(x, y) === T.AIR ? 1 : 0;
  }

  /** Makes a brand new world. */
  generate(seed: number): void {
    const r = rng(seed);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let t: number;
        if (y === 0) t = T.GRASS;
        else if (y < 10) t = T.DIRT;
        else if (y < 14) t = r() < (y - 9) / 5 ? T.STONE : T.DIRT;
        else if (y < 55) t = T.STONE;
        else if (y < 62) t = r() < (y - 54) / 8 ? T.DEEP : T.STONE;
        else t = T.DEEP;
        if (y === H - 1 || x === 0 || x === W - 1) t = T.BEDROCK;
        this.tiles[y * W + x] = t;
      }
    }
    // Blobs of stuff: [tile, how many, top row, bottom row, size]
    const blobs: [number, number, number, number, number][] = [
      [T.CLAY, 14, 2, 14, 3],
      [T.DIRT, 18, 14, 50, 3],
      [T.COAL, 40, 4, 70, 2],
      [T.IRON, 34, 16, 100, 2],
      [T.GOLD, 26, 45, 107, 2],
      [T.CRYSTAL, 22, 68, 107, 1],
      [T.FOSSIL, 9, 12, 80, 1],
      [T.LAVA, 12, 66, 106, 3],
    ];
    for (const [t, n, top, bottom, size] of blobs) {
      for (let i = 0; i < n; i++) {
        let x = 2 + Math.floor(r() * (W - 4));
        let y = top + Math.floor(r() * (bottom - top));
        const len = 2 + Math.floor(r() * size * 3);
        for (let k = 0; k < len; k++) {
          const here = this.get(x, y);
          if (here !== T.BEDROCK && y > 1) this.tiles[y * W + x] = t;
          x += Math.floor(r() * 3) - 1;
          y += Math.floor(r() * 3) - 1;
          x = Math.max(1, Math.min(W - 2, x));
          y = Math.max(top, Math.min(Math.min(bottom, H - 2), y));
        }
      }
    }
    // The bunker door, a ladder down, and a little starter room.
    for (let y = 0; y <= 4; y++) this.set(HATCH_X, y, T.AIR);
    for (let y = 3; y <= 4; y++) for (let x = HATCH_X - 4; x <= HATCH_X + 4; x++) this.set(x, y, T.AIR);
    for (let x = HATCH_X - 4; x <= HATCH_X + 4; x++) if (this.get(x, 5) === T.AIR || this.get(x, 5) === T.LAVA) this.set(x, 5, T.DIRT);
    for (let y = 0; y <= 4; y++) this.setLadder(HATCH_X, y, true);
  }

  /** How many tiles you've dug out underground (room for people). */
  dugTiles(): number {
    let n = 0;
    for (let i = W; i < W * H; i++) if (this.tiles[i] === T.AIR) n++;
    return n;
  }

  save(): { tiles: string; ladders: string } {
    let tiles = "";
    for (const t of this.tiles) tiles += String.fromCharCode(65 + t);
    let ladders = "";
    for (let i = 0; i < this.ladders.length; i += 6) {
      let bits = 0;
      for (let k = 0; k < 6; k++) if (this.ladders[i + k] === 1) bits |= 1 << k;
      ladders += String.fromCharCode(48 + bits);
    }
    return { tiles, ladders };
  }

  load(data: { tiles: string; ladders: string }): boolean {
    if (data.tiles.length !== W * H) return false;
    for (let i = 0; i < W * H; i++) this.tiles[i] = data.tiles.charCodeAt(i) - 65;
    for (let i = 0; i < data.ladders.length; i++) {
      const bits = data.ladders.charCodeAt(i) - 48;
      for (let k = 0; k < 6; k++) if (i * 6 + k < W * H) this.ladders[i * 6 + k] = (bits >> k) & 1;
    }
    return true;
  }
}
