// The maze builder's own picture of a maze, and how it turns into a real
// MazeMap the game can play. Kept apart from the builder's screen so it can be
// tested.
import {
  TERRAIN_OPEN,
  TERRAIN_WALL,
  type Axis,
  type MapFeature,
  type MazeConditions,
  type MazeMap,
  type Point,
  validateMazeMap,
} from "./model";

export const GROUP_COLORS = ["red", "blue", "green", "yellow"] as const;
export type GroupColor = (typeof GROUP_COLORS)[number];

export type BuilderItem =
  | { kind: "spin"; x: number; y: number; delta: number }
  | { kind: "reverse"; x: number; y: number }
  | { kind: "reset"; x: number; y: number }
  | { kind: "bridge"; x: number; y: number; underAxis: Axis }
  | { kind: "portal"; x: number; y: number; pair: number }
  | { kind: "switch"; x: number; y: number; color: GroupColor; seconds: number }
  | { kind: "well"; x: number; y: number; color: GroupColor };

export type BuilderItemKind = BuilderItem["kind"];

export interface BuilderMaze {
  id: string;
  name: string;
  cols: number;
  rows: number;
  /** One string per row, "#" for wall and "." for path. */
  cells: string[];
  start: Point;
  exit: Point;
  items: BuilderItem[];
  /** Missing in mazes saved before conditions existed. */
  conditions?: MazeConditions;
  updatedAt: number;
}

export interface BuilderProblem {
  message: string;
  x?: number;
  y?: number;
}

export const MIN_SIZE = 5;
export const MAX_SIZE = 41;

export function newMaze(cols: number, rows: number, name = "My Maze"): BuilderMaze {
  const cells: string[] = [];
  for (let y = 0; y < rows; y += 1) {
    let row = "";
    for (let x = 0; x < cols; x += 1) {
      const edge = x === 0 || y === 0 || x === cols - 1 || y === rows - 1;
      row += edge ? TERRAIN_WALL : TERRAIN_OPEN;
    }
    cells.push(row);
  }
  return {
    id: `maze-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    name,
    cols,
    rows,
    cells,
    start: { x: 1, y: 1 },
    exit: { x: cols - 2, y: rows - 2 },
    items: [],
    updatedAt: Date.now(),
  };
}

export function cloneMaze(maze: BuilderMaze): BuilderMaze {
  return JSON.parse(JSON.stringify(maze)) as BuilderMaze;
}

export function inBounds(maze: BuilderMaze, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

export function isWall(maze: BuilderMaze, x: number, y: number): boolean {
  return !inBounds(maze, x, y) || maze.cells[y]![x] === TERRAIN_WALL;
}

export function itemAt(maze: BuilderMaze, x: number, y: number): BuilderItem | null {
  return maze.items.find((item) => item.x === x && item.y === y) ?? null;
}

function isMarker(maze: BuilderMaze, x: number, y: number): boolean {
  return (
    (maze.start.x === x && maze.start.y === y) || (maze.exit.x === x && maze.exit.y === y)
  );
}

function writeCell(maze: BuilderMaze, x: number, y: number, tile: string): void {
  const row = maze.cells[y]!;
  maze.cells[y] = row.slice(0, x) + tile + row.slice(x + 1);
}

/** Removes whatever item is on the cell. Returns true if something was removed. */
export function eraseAt(maze: BuilderMaze, x: number, y: number): boolean {
  const before = maze.items.length;
  maze.items = maze.items.filter((item) => item.x !== x || item.y !== y);
  return maze.items.length !== before;
}

/** Paints wall or path. Start and exit can't be walled over. */
export function paintCell(maze: BuilderMaze, x: number, y: number, wall: boolean): boolean {
  if (!inBounds(maze, x, y)) return false;
  if (wall && isMarker(maze, x, y)) return false;
  const tile = wall ? TERRAIN_WALL : TERRAIN_OPEN;
  let changed = maze.cells[y]![x] !== tile;
  if (wall) changed = eraseAt(maze, x, y) || changed;
  writeCell(maze, x, y, tile);
  return changed;
}

export function setMarker(maze: BuilderMaze, which: "start" | "exit", x: number, y: number): boolean {
  if (!inBounds(maze, x, y)) return false;
  const other = which === "start" ? maze.exit : maze.start;
  if (other.x === x && other.y === y) return false;
  eraseAt(maze, x, y);
  writeCell(maze, x, y, TERRAIN_OPEN);
  maze[which] = { x, y };
  return true;
}

/** The pair a new portal joins: the first one still waiting for a partner. */
export function nextPortalPair(maze: BuilderMaze): number {
  const counts = new Map<number, number>();
  for (const item of maze.items) {
    if (item.kind === "portal") counts.set(item.pair, (counts.get(item.pair) ?? 0) + 1);
  }
  const waiting = [...counts.entries()].filter(([, n]) => n === 1).map(([pair]) => pair);
  if (waiting.length > 0) return Math.min(...waiting);
  let pair = 1;
  while (counts.has(pair)) pair += 1;
  return pair;
}

/** Puts an item on a cell (turning a wall into path). Not on start or exit. */
export function placeItem(maze: BuilderMaze, item: BuilderItem): boolean {
  const { x, y } = item;
  if (!inBounds(maze, x, y) || isMarker(maze, x, y)) return false;
  eraseAt(maze, x, y);
  writeCell(maze, x, y, TERRAIN_OPEN);
  maze.items.push(item);
  return true;
}

/** Makes the maze a new size, keeping everything that still fits. */
export function resizeMaze(maze: BuilderMaze, cols: number, rows: number): BuilderMaze {
  const fresh = newMaze(cols, rows, maze.name);
  fresh.id = maze.id;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (x < maze.cols && y < maze.rows) writeCell(fresh, x, y, maze.cells[y]![x]!);
    }
  }
  fresh.conditions = { ...maze.conditions };
  fresh.items = maze.items.filter((item) => item.x < cols && item.y < rows);
  const clamp = (p: Point): Point => ({
    x: Math.min(p.x, cols - 1),
    y: Math.min(p.y, rows - 1),
  });
  fresh.start = clamp(maze.start);
  fresh.exit = clamp(maze.exit);
  if (fresh.start.x === fresh.exit.x && fresh.start.y === fresh.exit.y) {
    fresh.start = { x: 1, y: 1 };
    fresh.exit = { x: cols - 2, y: rows - 2 };
  }
  setMarker(fresh, "start", fresh.start.x, fresh.start.y);
  setMarker(fresh, "exit", fresh.exit.x, fresh.exit.y);
  return fresh;
}

function featureId(item: BuilderItem, index: number): string {
  return `${item.kind}-${index}`;
}

/** Turns the builder's maze into the game's MazeMap format. */
export function toMazeMap(maze: BuilderMaze, mapId: number): MazeMap {
  const ids = maze.items.map(featureId);
  const features: MapFeature[] = maze.items.map((item, index) => {
    const id = ids[index]!;
    const position = { x: item.x, y: item.y };
    switch (item.kind) {
      case "spin":
        return { kind: "spin", id, position, props: { rotationQuarterDelta: item.delta } };
      case "reverse":
        return { kind: "reverse", id, position, props: {} };
      case "reset":
        return { kind: "reset", id, position, props: {} };
      case "bridge":
        return { kind: "bridge", id, position, props: { underAxis: item.underAxis } };
      case "portal": {
        const partner = maze.items.findIndex(
          (other, i) => i !== index && other.kind === "portal" && other.pair === item.pair
        );
        return {
          kind: "portal",
          id,
          position,
          props: { targetPortalId: partner >= 0 ? ids[partner]! : "" },
        };
      }
      case "switch": {
        const targetWellIds = maze.items
          .map((other, i) => (other.kind === "well" && other.color === item.color ? ids[i]! : null))
          .filter((wellId): wellId is string => wellId !== null);
        return {
          kind: "switch",
          id,
          position,
          props: { timeoutMs: Math.round(item.seconds * 1000), targetWellIds },
        };
      }
      case "well":
        return { kind: "well", id, position, props: {} };
    }
  });
  return {
    id: mapId,
    name: maze.name.trim() || "My Maze",
    terrain: [...maze.cells],
    markers: { start: { ...maze.start }, exit: { ...maze.exit } },
    features,
    conditions: { ...maze.conditions },
  };
}

const FRIENDLY: Partial<Record<BuilderItemKind, string>> = {
  bridge:
    "This bridge needs a straight path going under it, a path going over it, and walls on all four corners.",
  portal: "This portal needs a partner. Put another portal somewhere.",
  switch: "This switch has a problem.",
  spin: "This spin has a problem.",
};

/** Everything that would stop the maze from being played, in kid words. */
export function findProblems(maze: BuilderMaze): BuilderProblem[] {
  const problems: BuilderProblem[] = [];
  const seen = new Set<string>();
  const add = (problem: BuilderProblem) => {
    const key = `${problem.x},${problem.y},${problem.message}`;
    if (seen.has(key)) return;
    seen.add(key);
    problems.push(problem);
  };

  if (maze.start.x === maze.exit.x && maze.start.y === maze.exit.y) {
    add({ message: "Start and finish can't be on the same square." });
  }

  for (const item of maze.items) {
    if (item.kind === "switch" && !maze.items.some((o) => o.kind === "well" && o.color === item.color)) {
      add({
        message: `This ${item.color} switch has no ${item.color} wells to open.`,
        x: item.x,
        y: item.y,
      });
    }
  }

  const map = toMazeMap(maze, 0);
  for (const issue of validateMazeMap(map)) {
    const index = issue.featureId ? Number(issue.featureId.split("-").pop()) : -1;
    const item = index >= 0 ? maze.items[index] : undefined;
    if (item) {
      add({ message: FRIENDLY[item.kind] ?? issue.message, x: item.x, y: item.y });
    } else {
      add({ message: issue.message });
    }
  }
  return problems;
}

/**
 * The fewest steps from start to finish (ignoring wells, spins and other
 * conditions), or null if you can't get there. Going through a portal is free.
 */
export function shortestSteps(maze: BuilderMaze): number | null {
  const dist = new Map<string, number>();
  const key = (p: Point) => `${p.x},${p.y}`;
  const deque: Point[] = [maze.start];
  dist.set(key(maze.start), 0);
  while (deque.length > 0) {
    const p = deque.shift()!;
    const d = dist.get(key(p))!;
    if (p.x === maze.exit.x && p.y === maze.exit.y) return d;
    const here = itemAt(maze, p.x, p.y);
    if (here?.kind === "portal") {
      for (const other of maze.items) {
        if (other !== here && other.kind === "portal" && other.pair === here.pair) {
          const k = key(other);
          if (!dist.has(k) || dist.get(k)! > d) {
            dist.set(k, d);
            deque.unshift({ x: other.x, y: other.y });
          }
        }
      }
    }
    for (const n of [
      { x: p.x + 1, y: p.y },
      { x: p.x - 1, y: p.y },
      { x: p.x, y: p.y + 1 },
      { x: p.x, y: p.y - 1 },
    ]) {
      const k = key(n);
      if (isWall(maze, n.x, n.y) || (dist.has(k) && dist.get(k)! <= d + 1)) continue;
      dist.set(k, d + 1);
      deque.push(n);
    }
  }
  return null;
}

/** Can you walk from start to finish at all (ignoring wells and gadgets)? */
export function exitReachable(maze: BuilderMaze): boolean {
  const portals = maze.items.filter((i) => i.kind === "portal");
  const seen = new Set<string>();
  const queue: Point[] = [maze.start];
  seen.add(`${maze.start.x},${maze.start.y}`);
  while (queue.length > 0) {
    const p = queue.shift()!;
    if (p.x === maze.exit.x && p.y === maze.exit.y) return true;
    const next: Point[] = [
      { x: p.x + 1, y: p.y },
      { x: p.x - 1, y: p.y },
      { x: p.x, y: p.y + 1 },
      { x: p.x, y: p.y - 1 },
    ];
    const here = itemAt(maze, p.x, p.y);
    if (here?.kind === "portal") {
      for (const other of portals) {
        if (other !== here && other.kind === "portal" && other.pair === here.pair) {
          next.push({ x: other.x, y: other.y });
        }
      }
    }
    for (const n of next) {
      const key = `${n.x},${n.y}`;
      if (seen.has(key) || isWall(maze, n.x, n.y)) continue;
      seen.add(key);
      queue.push(n);
    }
  }
  return false;
}

// ---- Saving ----------------------------------------------------------------

export const SAVED_MAZES_KEY = "oumg-builder-mazes";

export function readSavedMazes(storage: Storage): BuilderMaze[] {
  try {
    const raw = storage.getItem(SAVED_MAZES_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? (list as BuilderMaze[]) : [];
  } catch {
    return [];
  }
}

export function writeSavedMaze(storage: Storage, maze: BuilderMaze): void {
  const list = readSavedMazes(storage).filter((m) => m.id !== maze.id);
  list.unshift({ ...cloneMaze(maze), updatedAt: Date.now() });
  storage.setItem(SAVED_MAZES_KEY, JSON.stringify(list));
}

export function deleteSavedMaze(storage: Storage, id: string): void {
  const list = readSavedMazes(storage).filter((m) => m.id !== id);
  storage.setItem(SAVED_MAZES_KEY, JSON.stringify(list));
}

/**
 * A version of the maze that can always be played, for testing: any piece
 * that's broken (a portal with no partner, a bridge in the wrong spot...) is
 * left out. Says how many pieces were left out.
 */
export function toPlayableMazeMap(maze: BuilderMaze, mapId: number): { map: MazeMap; leftOut: number } {
  const map = toMazeMap(maze, mapId);
  const total = map.features.length;
  for (let round = 0; round <= total; round += 1) {
    const ids = new Set(map.features.map((f) => f.id));
    for (const f of map.features) {
      if (f.kind === "switch") {
        f.props.targetWellIds = f.props.targetWellIds.filter((id) => ids.has(id));
      }
    }
    const broken = new Set(
      validateMazeMap(map)
        .map((issue) => issue.featureId)
        .filter((id): id is string => id !== undefined)
    );
    if (broken.size === 0) break;
    map.features = map.features.filter((f) => !broken.has(f.id));
  }
  return { map, leftOut: total - map.features.length };
}
