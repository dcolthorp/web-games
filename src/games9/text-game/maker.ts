import { drawPieces, FLOOR, playMine, showMine, stillWins, STYLES, watchMine, type Tape, type Win } from "./dash";
import { ceilingOf, FAST, FINE_TICK, fromSpots, PORTALS, SIZES, UNIT, type Level, type Mode, type Spot } from "./level";
import { rehearse, type Rehearsal } from "./robot";

// The level maker. You get it by beating The Challenge. xaM promised.

type Glyph = (text: string, x: number, y: number, size: number, color: string, turn?: number, align?: CanvasTextAlign) => void;
type Button = (label: string, x: number, y: number, size: number, color: string, press: () => void) => void;

export interface MyLevel {
  /** Empty until you name it. */
  name: string;
  spots: Spot[];
  /** Which one of SPEEDS. */
  speed: number;
  /** The song and the colors, from STYLES. */
  style: number;
  best: number;
  /** Your last winning attempt. Changing the level throws it away. */
  win?: Win;
  /** 240 ticks a second instead of 120. */
  fine?: boolean;
  /** A perfect run for the showcase, for a level nobody has beaten yet. */
  demo?: Tape;
}

export const SPEEDS = [300, 340, 380, 420];
const SLOTS = 6;
const NAME_LONGEST = 16;
const TALL = 9;
/** The first few squares stay empty, so you don't start inside a spike. */
const FIRST = 6;
const LONGEST = 600;
/** How far apart things can go. A square is 10 units by 10 units. */
const SPACINGS: [name: string, size: number][] = [["FULL", 1], ["HALF", 1 / 2], ["UNIT", 1 / 10]];
const TOOLS: [kind: string, label: string][] = [["#", "##"], ["/", "/#"], ["\\", "#\\"], ["<", "#/"], [">", "\\#"], ["^", "/\\"], ["v", "\\/"], ["o", "(o)"], ["O", "(@)"], ["Q", "(^)"], ["_", "[_]"], ["", "ERASE"]];
const MODES: [kind: string, name: string][] = [...Object.entries(PORTALS), ["x", "mini"], ["X", "BIG"], ["F", "240"], ["T", "1000"]];
/** Anything you fly through: a new mode, a new size, or a faster FPS. */
const isPortal = (kind: string): boolean => !!PORTALS[kind] || !!SIZES[kind] || !!FAST[kind];

export const maker = {
  on: false,
  /** Is there a piece for the arrow keys to move? */
  get moving(): boolean {
    return tool === "move" && slot >= 0 && !!picked && !!myLevels[slot]?.spots.includes(picked);
  },
};
export let myLevels: MyLevel[] = [];
let slot = -1;
let tool = "#";
let spacing = 0;
/** The piece you're putting down right now, so it can show where it is. */
let placing: Spot | null = null;
/** The piece the arrows move: the last one you put down or touched with [MOVE]. */
let picked: Spot | null = null;
/** Where a drag with [MOVE] started. */
let grab: { px: number; py: number; x: number; y: number } | null = null;
let camera = 0;
let shown: Level = fromSpots([], 340);
let painting: "add" | "erase" | null = null;
let lastX = 0;
let lastY = 0;
// Swiping: the level slides along with your finger, and keeps gliding a bit when you let go.
let sliding = false;
let slid = 0;
let glide = 0;
/** What the level was like before this press, in case it turns out to be a swipe. */
let before: { spots: Spot[]; best: number; win?: Win; demo?: Tape; at: number } | null = null;
let sure = 0;
let clock = 0;
let keep: () => void = () => {};

const blank = (): MyLevel => ({ name: "", spots: [], speed: 1, style: 0, best: 0 });

const levelOf = (mine: MyLevel): Level => fromSpots(mine.spots, SPEEDS[mine.speed]!, mine.fine ? FINE_TICK : undefined);
const tidy = (name: string): string => [...name.replace(/\s+/g, " ").trim()].slice(0, NAME_LONGEST).join("");
const nameOf = (index: number): string => myLevels[index]?.name || `level ${index + 1}`;

/** Asks for a name, in a real text box so phones show their keyboard. */
function askName(index: number): void {
  const mine = myLevels[index];
  if (!mine || document.querySelector("dialog.name")) return;
  const box = document.createElement("dialog");
  box.className = "name";
  box.innerHTML = `<form method="dialog"><label for="level-name">what's your level called?</label><input id="level-name" maxlength="${NAME_LONGEST}" autocomplete="off" spellcheck="false" enterkeyhint="done" /><div><button value="save">[SAVE]</button><button type="button">[NEVER MIND]</button></div></form>`;
  const input = box.querySelector("input")!;
  input.value = mine.name;
  input.placeholder = `level ${index + 1}`;
  box.querySelector<HTMLButtonElement>("button[type=button]")!.onclick = () => box.close("");
  box.onclose = () => {
    if (box.returnValue === "save") {
      // A new name doesn't change the level, so it stays beaten.
      mine.name = tidy(input.value);
      keep();
    }
    box.remove();
  };
  document.body.append(box);
  // Wait for the press to finish, or it takes the typing away from the box.
  setTimeout(() => {
    box.showModal();
    input.select();
  }, 60);
}

/** Reads the saved levels, and skips anything that isn't a real piece. */
export function loadMine(saved: unknown): void {
  if (!Array.isArray(saved)) return;
  const inside = (value: unknown, least: number, most: number): value is number => Number.isInteger(value) && Number(value) >= least && Number(value) <= most;
  const real = (tape: unknown): tape is Tape => Array.isArray(tape) && tape.every((press) => Array.isArray(press) && Number.isInteger(press[0]) && (press[1] === 0 || press[1] === 1));
  myLevels = saved.slice(0, SLOTS).map((level) => {
    const spots: Spot[] = [];
    const fine = level?.fine === true;
    for (const [kind, x, y] of Array.isArray(level?.spots) ? level.spots : []) {
      if (typeof kind === "string" && (TOOLS.some(([k]) => k && k === kind) || isPortal(kind)) && x >= FIRST && x <= LONGEST && y >= 0 && y <= TALL - 1) spots.push([kind, x, y]);
    }
    const mine: MyLevel = {
      name: typeof level?.name === "string" ? tidy(level.name) : "",
      spots,
      speed: inside(level?.speed, 0, SPEEDS.length - 1) ? level.speed : 1,
      style: inside(level?.style, 0, STYLES.length - 1) ? level.style : 0,
      best: inside(level?.best, 0, 100) ? level.best : 0,
    };
    if (fine) mine.fine = true;
    const { win, demo } = level ?? {};
    if (real(win?.tape) && inside(win.attempt, 1, 1e9) && stillWins(levelOf(mine), win.tape)) mine.win = { attempt: win.attempt, tape: win.tape };
    if (real(demo) && stillWins(levelOf(mine), demo)) mine.demo = demo;
    return mine;
  });
}

export function openMaker(onSave: () => void): void {
  keep = onSave;
  maker.on = true;
  slot = -1;
}

function edit(index: number): void {
  myLevels[index] ??= blank();
  slot = index;
  picked = null;
  camera = 0;
  glide = 0;
  sure = 0;
  rebuild();
}

/** Escape and [X]: out of a level, then out of the maker. */
export function backMaker(): void {
  if (practice) {
    practice = null;
    return;
  }
  dropMaker();
  glide = 0;
  if (slot >= 0) slot = -1;
  else maker.on = false;
}

function rebuild(): void {
  const mine = myLevels[slot];
  if (mine) shown = levelOf(mine);
}

function changed(): void {
  const mine = myLevels[slot];
  // It's a different level now, so you have to beat it again.
  if (mine) {
    mine.best = 0;
    mine.win = undefined;
    mine.demo = undefined;
  }
  rebuild();
  keep();
}

let playing = 0;

/** Shows off a level. From the pause button, it's the one you were playing. */
export function showcase(index = playing): void {
  const mine = myLevels[index];
  if (!mine) return;
  const tape = mine.win?.tape ?? mine.demo;
  if (tape) showMine(levelOf(mine), mine.name, mine.style, tape);
  // Nobody has beaten it yet, so a robot has to learn how first.
  else practice = { mine, robot: rehearse(levelOf(mine)), far: 0 };
}

let practice: { mine: MyLevel; robot: Generator<number, Rehearsal>; far: number } | null = null;

/** Lets the robot practice for a little bit of every frame. */
function keepPracticing(): void {
  const until = performance.now() + 10;
  while (practice && performance.now() < until) {
    const { mine, robot } = practice;
    const { done, value } = robot.next();
    if (!done) {
      practice.far = value;
      continue;
    }
    practice = null;
    if (value.won) {
      mine.demo = value.tape;
      keep();
    }
    showMine(levelOf(mine), mine.name, mine.style, value.tape);
  }
}

function play(index: number): void {
  const mine = myLevels[index];
  if (!mine) return;
  playing = index;
  playMine(levelOf(mine), mine.name, mine.style, mine.best, (best, win) => {
    mine.best = best;
    if (win) mine.win = win;
    keep();
  });
}

// ---------- Drawing with your finger or the mouse ----------

/** The spot under your finger, lined up with the spacing. */
function spotAt(px: number, py: number): { x: number; y: number } {
  const size = SPACINGS[spacing]![1];
  // The piece goes with its middle on your finger.
  const line = (at: number): number => Math.round(Math.round((at - 0.5) / size) * size * 1e4) / 1e4;
  return { x: line((px + camera) / UNIT), y: Math.max(0, line((FLOOR - py) / UNIT)) };
}

/** Is this piece already in that spot? */
function isAt([, sx, sy]: Spot, x: number, y: number): boolean {
  const near = SPACINGS[spacing]![1] / 2;
  return Math.abs(sx - x) < near && Math.abs(sy - y) < near;
}

/** All the pieces under your finger, the closest one first. */
function touching(px: number, py: number): Spot[] {
  const away = ([, sx, sy]: Spot): number => Math.max(Math.abs((px + camera) / UNIT - sx - 0.5), Math.abs((FLOOR - py) / UNIT - sy - 0.5));
  return (myLevels[slot]?.spots ?? []).filter((spot) => away(spot) <= 0.5).sort((a, b) => away(a) - away(b));
}

function movePicked(toX: number, toY: number): void {
  const mine = myLevels[slot];
  if (!mine || !picked || !mine.spots.includes(picked)) return;
  const neat = (at: number, least: number, most: number): number => Math.max(least, Math.min(most, Math.round(at * 1e4) / 1e4));
  const moved: Spot = [picked[0], neat(toX, FIRST, LONGEST), neat(toY, 0, TALL - 1)];
  if (moved[1] === picked[1] && moved[2] === picked[2]) return;
  mine.spots = mine.spots.map((spot) => (spot === picked ? moved : spot));
  picked = moved;
  changed();
}

/** One press of an arrow is one step of the spacing. */
export function nudge(right: number, up: number): void {
  const size = SPACINGS[spacing]![1];
  if (tool === "move" && !practice && picked) movePicked(picked[1] + right * size, picked[2] + up * size);
}

function place(px: number, py: number): void {
  const mine = myLevels[slot];
  if (!mine) return;
  if (painting === "erase") {
    // Whatever your finger is touching. If there's a pile, it's the closest one.
    const here = touching(px, py)[0];
    if (!here) return;
    mine.spots = mine.spots.filter((spot) => spot !== here);
    changed();
    return;
  }
  const { x, y } = spotAt(px, py);
  if (x < FIRST || x > LONGEST || y > TALL - 1) return;
  if (placing && placing[1] === x && placing[2] === y) return;
  // Between squares, dragging moves the piece instead of making a long line of them.
  const others = spacing && before ? before.spots : mine.spots;
  if (!spacing && others.some((spot) => spot[0] === tool && spot[1] === x && spot[2] === y)) return;
  const gone = (spot: Spot): boolean => isAt(spot, x, y) || (isPortal(tool) && isPortal(spot[0]) && isAt(spot, x, spot[2]));
  placing = [tool, x, y];
  picked = placing;
  mine.spots = [...others.filter((spot) => !gone(spot)), placing];
  changed();
}

export function pressMaker(px: number, py: number): void {
  const mine = myLevels[slot];
  if (!mine || practice) return;
  glide = 0;
  lastX = px;
  lastY = py;
  // Grabbing the ground slides the level.
  if (py >= FLOOR) {
    startSlide();
    return;
  }
  before = { spots: mine.spots, best: mine.best, win: mine.win, demo: mine.demo, at: clock };
  if (tool === "move") {
    const here = touching(px, py);
    // The one you already picked wins, so you can move it out of a pile.
    picked = here.find((spot) => spot === picked) ?? here[0] ?? null;
    if (picked) grab = { px, py, x: picked[1], y: picked[2] };
    else startSlide();
    return;
  }
  const { x, y } = spotAt(px, py);
  // Pressing a piece with the same tool takes it away.
  const same = mine.spots.some((spot) => spot[0] === tool && isAt(spot, x, y));
  painting = !tool || same ? "erase" : "add";
  place(px, py);
}
function startSlide(): void {
  painting = null;
  placing = null;
  grab = null;
  sliding = true;
  slid = 0;
}
/** A second finger came down, so it's a swipe. The first finger didn't mean to put a piece there. */
export function twoFingers(): void {
  const mine = myLevels[slot];
  if (!mine || practice) return;
  if ((painting || grab) && before && clock - before.at < 0.3 && mine.spots !== before.spots) {
    mine.spots = before.spots;
    mine.best = before.best;
    mine.win = before.win;
    mine.demo = before.demo;
    rebuild();
    keep();
  }
  startSlide();
}
/** Swiping on a trackpad, or turning a mouse wheel. */
export function swipeMaker(distance: number): void {
  if (slot < 0) return;
  glide = 0;
  scroll(distance / UNIT);
}
export function dragMaker(px: number, py: number): void {
  if (sliding) {
    scroll((lastX - px) / UNIT);
    slid += lastX - px;
    lastX = px;
    lastY = py;
    return;
  }
  if (grab) {
    const size = SPACINGS[spacing]![1];
    const steps = (far: number): number => Math.round(far / UNIT / size) * size;
    movePicked(grab.x + steps(px - grab.px), grab.y + steps(grab.py - py));
    return;
  }
  // Portals go down one at a time, not in a smear.
  if (!painting || (painting === "add" && !spacing && isPortal(tool))) return;
  if (painting === "add" && spacing) {
    place(px, py);
    lastX = px;
    lastY = py;
    return;
  }
  // A fast drag jumps over squares, so fill in everything on the way.
  const steps = Math.ceil(Math.hypot(px - lastX, py - lastY) / (UNIT / 3));
  for (let i = 1; i <= steps; i++) place(lastX + ((px - lastX) * i) / steps, lastY + ((py - lastY) * i) / steps);
  lastX = px;
  lastY = py;
}
export function dropMaker(): void {
  grab = null;
  painting = null;
  placing = null;
  sliding = false;
  before = null;
}

function scroll(squares: number): void {
  camera = Math.max(0, Math.min((LONGEST - 6) * UNIT, camera + squares * UNIT));
}

export function updateMaker(dt: number, direction: number): void {
  clock += dt;
  sure = Math.max(0, sure - dt);
  if (practice) return keepPracticing();
  if (slot < 0) return;
  if (direction) scroll(direction * dt * 16);
  if (sliding) {
    // How fast your finger is going right now.
    glide += (slid / Math.max(dt, 0.004) - glide) * 0.4;
    // A super fast flick shouldn't throw you past the whole level.
    glide = Math.max(-2400, Math.min(2400, glide));
    slid = 0;
  } else if (glide) {
    scroll((glide * dt) / UNIT);
    glide *= Math.exp(-4 * dt);
    if (Math.abs(glide) < 8) glide = 0;
  }
}

// ---------- The screen ----------

/** Puts buttons side by side in the middle. */
function row(button: Button, width: number, y: number, size: number, list: [label: string, color: string, press: () => void][], left?: number): void {
  // This many tools only fit on a phone if they squeeze together.
  const least = width >= list.length * 48 ? 44 : list.length > 10 ? 27 : 35;
  const wide = list.map(([label]) => Math.max(least, label.length * size * 0.61 + 6));
  let x = left ?? (width - wide.reduce((a, b) => a + b, 0)) / 2;
  list.forEach(([label, color, press], i) => {
    button(label, x + wide[i]! / 2, y, size, color, press);
    x += wide[i]!;
  });
}

export function drawMaker(glyph: Glyph, button: Button, width: number): void {
  if (practice) {
    glyph("a robot is learning your level", width / 2, 210, Math.min(26, width / 19), "#ff9fd0");
    glyph(`[${".".repeat(1 + (Math.floor(clock * 4) % 3)).padEnd(3)}] ${Math.floor(practice.far * 100)}%`, width / 2, 260, 24, "#ffffff");
    button("[ NEVER MIND ]", width / 2, 320, 20, "#ff8f8f", backMaker);
  } else if (slot < 0) drawList(glyph, button, width);
  else drawEditor(glyph, button, width);
}

function drawList(glyph: Glyph, button: Button, width: number): void {
  button("[X]", 36, 66, 18, "#ff8f8f", backMaker);
  glyph("MY LEVELS", width / 2, 110, Math.min(46, width / 9), "#ffd75e", Math.sin(clock * 2) * 0.02);
  for (let i = 0; i < SLOTS; i++) {
    const y = 180 + i * 52;
    const mine = myLevels[i];
    if (!mine) {
      // Only the next empty one, so there aren't holes.
      if (i === myLevels.length) button("[ + MAKE A LEVEL ]", width / 2, y, 22, "#8dffb0", () => edit(i));
      continue;
    }
    const color = STYLES[mine.style]!.colors[0]!;
    const name = nameOf(i);
    glyph(name, width / 2 - 76, y, Math.min(20, (width / 2 - 84) / (name.length * 0.602)), color, 0, "right");
    const { win } = mine;
    if (win) button("[WATCH]", width / 2 - 38, y, 15, "#ffd75e", () => watchMine(levelOf(mine), mine.name, mine.style, win));
    else glyph(mine.best >= 100 ? "BEATEN" : `${mine.best}%`, width / 2 - 38, y, 15, mine.best >= 100 ? "#ffd75e" : "#8f9bc4");
    button("[PLAY]", width / 2 + 42, y, 20, "#8dffb0", () => play(i));
    button("[EDIT]", width / 2 + 126, y, 20, "#7fe0ff", () => edit(i));
  }
}

function drawEditor(glyph: Glyph, button: Button, width: number): void {
  const mine = myLevels[slot]!;
  const color = STYLES[mine.style]!.colors[0]!;

  // A dot in every square, so you can see where things go.
  const first = Math.floor(camera / UNIT);
  for (let x = first; x <= first + width / UNIT + 1; x++) {
    const left = x * UNIT - camera + UNIT / 2;
    for (let y = 0; y < TALL; y++) if (x >= FIRST) glyph(".", left, FLOOR - y * UNIT - UNIT / 2 - 4, 16, "#39415f");
    // Extra dots halfway between.
    if (SPACINGS[spacing]![0] === "HALF" && x >= FIRST) {
      for (let y = 0; y < TALL * 2 - 1; y++) {
        const high = FLOOR - (y * UNIT) / 2 - UNIT / 2 - 4;
        if (y % 2) glyph(".", left, high, 16, "#2c3350");
        glyph(".", left + UNIT / 2, high, 16, "#2c3350");
      }
    }
    glyph("====", left, FLOOR + 9, 17, color);
    if (x % 10 === 0 && x) glyph(String(x), left, FLOOR + 24, 12, "#8f9bc4");
  }
  if (camera < FIRST * UNIT) {
    glyph("[:)]", UNIT / 2 - camera + 20, FLOOR - UNIT / 2, 24, "#ffffff");
    glyph("start", UNIT * 3 - camera + 20, FLOOR - UNIT / 2, 16, "#8f9bc4");
  }
  if (!mine.spots.length) glyph("pick a piece, then press a square", width / 2, 200, Math.min(24, width / 21), "#ffd75e");
  if (!camera) glyph("swipe to move  >>>", width / 2, 90, 13, "#8f9bc4");
  glyph(nameOf(slot), width / 2, 66, 16, color);
  glyph("THE END", shown.length - camera, FLOOR - 120, 22, "#ffd75e");

  // Where the ceiling is, after each portal.
  const doors = mine.spots.filter(([kind]) => PORTALS[kind]).sort((a, b) => a[1] - b[1]);
  doors.forEach(([kind, x], i) => {
    const high = ceilingOf(PORTALS[kind] as Mode);
    const until = doors[i + 1]?.[1] ?? shown.length / UNIT;
    if (Number.isFinite(high)) for (let at = Math.max(x, first); at < Math.min(until, first + width / UNIT + 1); at++) glyph("--", at * UNIT - camera + 20, FLOOR - high - 6, 30, "#59566a");
  });
  drawPieces(glyph, shown, camera, width, color, 0);
  const chosen = tool === "move" && picked && mine.spots.includes(picked) ? picked : null;
  const spot = chosen ?? (spacing ? placing : null);
  if (spot) glyph(`across ${spot[1]}   up ${spot[2]}`, width / 2, chosen ? 148 : 114, 14, "#ffd75e");
  if (chosen) {
    const middle = chosen[1] * UNIT - camera + UNIT / 2;
    glyph("[", middle - 25, FLOOR - chosen[2] * UNIT - UNIT / 2, 44, "#ffd75e");
    glyph("]", middle + 25, FLOOR - chosen[2] * UNIT - UNIT / 2, 44, "#ffd75e");
    row(button, width, 118, 22, [["[<]", "#ffd75e", () => nudge(-1, 0)], ["[^]", "#ffd75e", () => nudge(0, 1)], ["[v]", "#ffd75e", () => nudge(0, -1)], ["[>]", "#ffd75e", () => nudge(1, 0)]]);
  } else if (tool === "move" && mine.spots.length) glyph("touch a piece to pick it", width / 2, 114, 14, "#ffd75e");

  row(button, width, 40, 15, [
    ["[X]", "#ff8f8f", backMaker],
    [width > 640 ? "[ PLAY IT ]" : "[PLAY]", "#8dffb0", () => play(slot)],
    ["[NAME]", "#ffd75e", () => askName(slot)],
    ["[SHOWCASE]", "#ff9fd0", () => showcase(slot)],
    ["[MOVE]", tool === "move" ? "#ffd75e" : "#ffffff", () => (tool = "move")],
    // On a small screen, stay out from under the Credits button.
  ], width <= 640 ? 8 : undefined);
  row(button, width, 470, 15, TOOLS.map(([kind, label]) => [label, tool === kind ? "#ffd75e" : "#ffffff", () => (tool = kind)]));
  row(button, width, 503, width < 480 ? 11 : 13, MODES.map(([kind, name]) => [name, tool === kind ? "#ffd75e" : "#c9a0ff", () => (tool = kind)]));
  row(button, width, 537, 13, [
    ["[<]", "#ffffff", () => scroll(-6)],
    ["[>]", "#ffffff", () => scroll(6)],
    [`[${SPACINGS[spacing]![0]}]`, "#8dffb0", () => (spacing = (spacing + 1) % SPACINGS.length)],
    [`[SPEED ${mine.speed + 1}]`, "#7fe0ff", () => {
      mine.speed = (mine.speed + 1) % SPEEDS.length;
      changed();
    }],
    [`[SONG ${mine.style + 1}]`, "#ff9fd0", () => {
      mine.style = (mine.style + 1) % STYLES.length;
      keep();
    }],
    [sure ? "[SURE?]" : "[CLEAR]", "#ff8f8f", () => {
      // It takes two presses, so you can't lose a level by accident.
      if (!sure) sure = 3;
      else {
        mine.spots = [];
        sure = 0;
        changed();
      }
    }],
  ]);
}
