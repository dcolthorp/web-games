import { ceilingOf, FAST, LEVELS, newRunner, PORTALS, SIZES, SLOPES, step, UNIT, type Level, type LevelName, type Mode, type Runner } from "./level";

// Totally Not Geometry Dash: Max's level, drawn with nothing but text.

type Glyph = (text: string, x: number, y: number, size: number, color: string, turn?: number, align?: CanvasTextAlign) => void;

export const dash = {
  on: false,
  name: "normal" as LevelName,
  run: newRunner(LEVELS.normal) as Runner,
  held: false,
  paused: false,
  /** You're watching a recording, not playing. */
  watching: false,
  /** Showing off one of your levels: just the level, with nothing in the way. */
  showing: false,
  attempt: 1,
  best: 0,
  /** Seconds since you crashed or won. */
  over: 0,
};

const GROUND = 430;
export const FLOOR = GROUND;
/** Where the small words at the very bottom go. */
const BOTTOM = 546;
/** What the floor says. xaM's is backwards, like xaM. */
const FLOOR_WORDS: Record<LevelName, string> = {
  normal: "totally not geometry dash. ",
  buffed: "BUFFED. totally not geometry dash. ",
  challenge: ".hsad yrtemoeg ton yllatot .EGNELLAHC EHT ",
  mine: "i made this level. ",
};
const WON: Record<LevelName, string> = {
  normal: "LEVEL COMPLETE!",
  buffed: "BUFFED LEVEL COMPLETE!",
  challenge: "CHALLENGE COMPLETE!",
  mine: "YOU BEAT YOUR LEVEL!",
};
/** Which song and colors your own level has. */
let mineStyle = 0;
const style = (): Style => STYLES[dash.name === "mine" ? mineStyle : dash.name === "challenge" ? 2 : dash.name === "buffed" ? 1 : 0]!;
let extra = 0;
let turn = 0;
let clock = 0;
/** A recording is just when you pressed (1) and let go (0), counted in ticks. The level
 *  always plays the same, so pressing at the same ticks makes the same run. */
export type Tape = [tick: number, down: 0 | 1][];
export interface Win {
  attempt: number;
  tape: Tape;
}
let tape: Tape = [];
let tick = 0;
let played = 0;
export const recording = (): Tape => tape;

/** Seconds since you went through a portal. */
let modeTime = 99;
/** You just got mini or big, instead of a new mode. */
let sizeNews = false;
/** Seconds since you went through a 240 or 1000 FPS portal. */
let fastTime = 99;
/** How big you look. It shrinks and grows smoothly. */
let look = 1;

const HOW: Record<Mode, string> = {
  cube: "CUBE! press to jump",
  ship: "SHIP! hold to fly up",
  ball: "BALL! press to roll on the other side",
  ufo: "UFO! press to hop in the air",
  wave: "WAVE! hold to zigzag up",
  robot: "ROBOT! hold longer to jump higher",
  spider: "SPIDER! press to zap to the other side",
  swing: "SWING! press to flip which way you fall",
};
const PORTAL_COLORS: Record<Mode, string> = {
  cube: "#8dffb0", ship: "#ff9fd0", ball: "#ff7f7f", ufo: "#ffb35c",
  wave: "#7fe0ff", robot: "#ffffff", spider: "#c9a0ff", swing: "#ffd75e",
};
const FAST_COLORS: Record<string, string> = { F: "#ff4d4d", T: "#ff1f8f" };
const SIZE_COLORS: Record<string, string> = { x: "#ff6fdc", X: "#7dff5c" };
let leave: (won: boolean) => void = () => {};
let keep: () => void = () => {};

export const percent = (): number => Math.min(100, Math.floor((dash.run.x / dash.run.level.length) * 100));

function restart(): void {
  dash.run = newRunner(LEVELS[dash.name]);
  // Still holding the button from last time doesn't count as a jump.
  dash.held = false;
  dash.paused = false;
  presses = [];
  // Every new try throws away the last recording.
  if (!dash.watching) tape = [];
  tick = 0;
  played = 0;
  dash.over = 0;
  extra = 0;
  turn = 0;
  modeTime = 99;
  fastTime = 99;
  look = 1;
  showTime = 0;
  startMusic();
}

export function startDash(name: LevelName, best: number, onSave: () => void, onLeave: (won: boolean) => void): void {
  dash.on = true;
  dash.name = name;
  dash.watching = false;
  dash.best = best;
  dash.attempt = 1;
  keep = onSave;
  leave = onLeave;
  restart();
}

/** Gets one of your own levels ready to play or watch. */
function useMine(level: Level, name: string, look: number): void {
  LEVELS.mine = level;
  FLOOR_WORDS.mine = `${name ? `${name}. ` : ""}i made this level. `;
  WON.mine = name ? `YOU BEAT ${name}!` : "YOU BEAT YOUR LEVEL!";
  mineStyle = look;
}

/** Plays one of your own levels. onDone gets the recording too, if you won. */
export function playMine(level: Level, name: string, look: number, best: number, onDone: (best: number, win?: Win) => void): void {
  useMine(level, name, look);
  startDash("mine", best, () => onDone(dash.best, dash.run.won ? { attempt: dash.attempt, tape: [...tape] } : undefined), () => {});
}

/** The showcase: just the level, and somebody playing it. It starts over at the end,
 *  until you press something. */
export function showMine(level: Level, name: string, look: number, tape: Tape): void {
  useMine(level, name, look);
  showName = name || "MY LEVEL";
  document.body.classList.add("showing");
  dash.showing = true;
  watchDash({ name: "mine", attempt: 1, tape }, () => {});
}
let showName = "";
/** Seconds since this showcase started. */
let showTime = 0;

export function watchMine(level: Level, name: string, look: number, win: Win): void {
  useMine(level, name, look);
  watchDash({ name: "mine", ...win }, () => {});
}

/** Plays a recording back. Without one, it's the run you just won. */
export function watchDash(saved?: { name: LevelName; attempt: number; tape: Tape }, onLeave?: () => void): void {
  if (saved) {
    dash.name = saved.name;
    dash.attempt = saved.attempt;
    tape = saved.tape;
    dash.on = true;
  }
  if (onLeave) leave = onLeave;
  dash.watching = true;
  restart();
}

/** Does this recording still win? If the level got changed since, it might not. */
export function stillWins(level: Level, saved: Tape): boolean {
  const run = newRunner(level);
  let held = false;
  let next = 0;
  for (let i = 0; !run.dead && !run.won; i++) {
    for (; next < saved.length && saved[next]![0] <= i; next++) held = run.pressed = saved[next]![1] === 1;
    step(run, held);
  }
  return run.won;
}

export function leaveDash(): void {
  if (!dash.on) return;
  const won = dash.run.won;
  dash.on = false;
  dash.showing = false;
  document.body.classList.remove("showing");
  dash.paused = false;
  dash.held = false;
  stopMusic();
  leave(won);
}

/** Freezes everything, even the song, right where it is. */
export function pauseDash(pause: boolean): void {
  if (!dash.on || dash.showing || dash.run.won || dash.paused === pause) return;
  dash.paused = pause;
  // Whatever you were holding, you have to press it again.
  if (!dash.watching) {
    if (dash.held) tape.push([tick, 0]);
    dash.held = false;
    dash.run.pressed = false;
  }
  presses = [];
  if (pause) void audio?.suspend();
  else void audio?.resume();
}

// Presses wait here with the exact time they happened, so one that lands between
// two frames still counts at the right moment. That's what makes a 120 FPS frame
// perfect possible on a 60 FPS screen.
let presses: { down: boolean; time: number }[] = [];

/** Uses up every press that happened before this moment. */
function usePresses(until: number): void {
  let pressed = false;
  while (presses.length && presses[0]!.time <= until) {
    const { down } = presses[0]!;
    // A super quick tap still gets one tick of being pressed.
    if (!down && pressed) return;
    presses.shift();
    if (down !== dash.held) tape.push([tick, down ? 1 : 0]);
    if (down && !dash.held) {
      dash.run.pressed = true;
      pressed = true;
    }
    if (!down) dash.run.pressed = false;
    dash.held = down;
  }
}

export function pressDash(down: boolean, time = performance.now()): void {
  if (dash.showing) {
    if (down) leaveDash();
    return;
  }
  if (down && dash.run.won) {
    if (dash.over > 1) leaveDash();
    return;
  }
  if (dash.run.dead || dash.paused || dash.watching) return;
  presses.push({ down, time });
}

/** now is when this frame started, on the same clock as the presses. */
export function updateDash(dt: number, now: number): void {
  if (dash.paused) return;
  clock += dt;
  const { run } = dash;
  showTime += dt;
  if (run.dead || run.won) {
    dash.over += dt;
    if (dash.showing && dash.over > (run.dead ? 3 : 1.6)) return restart();
    if (run.dead && !dash.showing && dash.over > 0.8) {
      // A recording always wins, so this one is broken.
      if (dash.watching) return leaveDash();
      dash.attempt++;
      restart();
    }
    return;
  }
  extra += dt;
  modeTime += dt;
  fastTime += dt;
  const { mode, size } = run;
  const slow = run.tick;
  while (extra >= run.tick && !run.dead && !run.won) {
    const small = run.tick;
    if (dash.watching) {
      for (; played < tape.length && tape[played]![0] <= tick; played++) dash.held = run.pressed = tape[played]![1] === 1;
    } else usePresses(now - (extra - small) * 1000);
    step(run, dash.held);
    tick++;
    extra -= small;
  }
  if (run.tick !== slow) fastTime = 0;
  look += (run.size - look) * Math.min(1, dt * 16);
  if (run.size !== size) {
    modeTime = 0;
    sizeNews = true;
  }
  if (run.mode !== mode) {
    modeTime = 0;
    sizeNews = false;
    turn = 0;
  }
  if (run.mode === "ship" || run.mode === "swing") turn = -run.vy / 700;
  else if (run.mode === "wave") turn = -Math.atan2(run.vy, run.level.speed);
  else if (run.mode === "ball") turn += dt * 9 * run.pull;
  else if (run.mode !== "cube") turn = 0;
  else if (run.ground) turn = (-run.slope * Math.PI) / 4;
  else turn += dt * 6.5;
  playMusic();
  if (run.dead || run.won) {
    const got = run.won ? 100 : Math.min(99, percent());
    newBest = !dash.watching && got > dash.best;
    if (newBest) dash.best = got;
    if (!dash.watching) keep();
    stopMusic();
    if (dash.showing) return;
    if (run.won) [523, 659, 784, 1047].forEach((note, i) => beep(note, i * 0.12, 0.3, 0.12, "square"));
    else beep(90, 0, 0.35, 0.25, "sawtooth");
  }
}
let newBest = false;

// ---------- Drawing ----------

/** Every block, spike, ring, pad and portal. The level maker uses this too. */
export function drawPieces(glyph: Glyph, level: Level, camera: number, width: number, color: string, beat: number): void {
  for (const piece of level.pieces) {
    const x = piece.x + UNIT / 2 - camera;
    if (x < -60 || x > width + 60) continue;
    const y = GROUND - piece.y - UNIT / 2;
    if (piece.kind === "#") {
      // Blocks with a spike hanging off them are [], the way Oscar drew them.
      const hanging = level.columns.get(piece.x / UNIT)?.some((other) => other.kind === "v" && other.y < piece.y);
      glyph(hanging ? "[]" : "##", x, y, 33, color);
    }
    // A slope is an equal sign, leaning over.
    else if (SLOPES[piece.kind]) glyph("==", x, y, 46, color, (-SLOPES[piece.kind]!.up * Math.PI) / 4);
    else if (piece.kind === "^") glyph("/\\", x, y, 33, "#ffffff");
    else if (piece.kind === "v") glyph("\\/", x, y, 33, "#ffffff");
    else if (piece.kind === "!") glyph("40 FPS FRAME PERFECT", x + UNIT / 2, y, 18 + beat * 3, "#ffd75e");
    else if (piece.kind === "*") glyph("NERFED FRAME PERFECT", x + UNIT / 2, y, 18, "#8dffb0");
    else if (piece.kind === "o") glyph("(o)", x, y, 26 + beat * 6, "#ffd75e");
    else if (piece.kind === "O") glyph("(@)", x, y, 28 + beat * 6, "#8f9bc4");
    else if (piece.kind === "Q") glyph("(^)", x, y, 28 + beat * 6, "#4da3ff");
    else if (piece.kind === "_") glyph("[__]", x, GROUND - piece.y - 6, 22, "#ffd75e");
    else if (SIZES[piece.kind]) {
      const mini = SIZES[piece.kind]! < 1;
      for (let i = 0; i < 5; i++) glyph(")", x, y - 70 + i * 36, mini ? 26 : 58, SIZE_COLORS[piece.kind]!);
      glyph(mini ? "mini" : "BIG", x, y - 104, mini ? 13 : 22, SIZE_COLORS[piece.kind]!);
    } else if (FAST[piece.kind]) {
      for (let i = 0; i < 5; i++) glyph("|", x, y - 70 + i * 36, 40, FAST_COLORS[piece.kind]!);
      glyph(`${FAST[piece.kind]} FPS`, x, y - 104, 18 + beat * 3, FAST_COLORS[piece.kind]!);
    } else {
      const mode = PORTALS[piece.kind];
      if (!mode) continue;
      for (let i = 0; i < 5; i++) glyph(")", x, y - 70 + i * 36, 44, PORTAL_COLORS[mode]);
      glyph(mode, x, y - 104, 18, PORTAL_COLORS[mode]);
    }
  }
}

export function drawDash(glyph: Glyph, width: number): void {
  const { run } = dash;
  const start = width * 0.28;
  const camera = run.x - start;
  // The color changes as you get further.
  const { length } = run.level;
  const { colors } = style();
  const color = colors[Math.min(colors.length - 1, Math.floor((run.x / length) * colors.length))]!;
  const words = FLOOR_WORDS[dash.name];
  const beat = Math.max(0, 1 - ((clock * style().bps) % 1) * 2);

  for (let i = 0; i < 9; i++) {
    const loop = 9 * 260;
    const x = ((((i * 260 - camera * 0.2) % loop) + loop) % loop) - 200;
    glyph(["[ ]", "/\\", "( )", "<>"][i % 4]!, x, 120 + ((i * 97) % 220), 90 + beat * 6, "#1d2238");
  }

  const long = words.length * 15 * 0.602;
  for (let row = 0; row < 7; row++) {
    const shift = row * 60;
    for (let i = Math.floor((camera - shift) / long); i * long + shift < camera + width; i++) {
      glyph(words, i * long + shift - camera, GROUND + 10 + row * 19, 15, row ? "#3a4266" : color, 0, "left");
    }
  }
  const ceiling = ceilingOf(run.mode);
  if (Number.isFinite(ceiling)) {
    const dashes = 24;
    const first = Math.floor(camera / dashes);
    for (let i = first; i < first + width / dashes + 2; i++) glyph("=", i * dashes - camera, GROUND - ceiling - 8, 34, color);
  }

  const attemptX = 330 - camera;
  if (attemptX > -300 && !dash.paused && !dash.showing) glyph(`attempt ${dash.attempt}`, attemptX, 200, 40, "#ffffff");

  drawPieces(glyph, run.level, camera, width, color, beat);
  if (modeTime < 2.2 && !dash.showing && !run.dead && !run.won && !dash.paused) {
    const [words, tint] = !sizeNews ? [HOW[run.mode], PORTAL_COLORS[run.mode]] : run.size < 1 ? [run.mode === "wave" ? "mini wave! you zigzag twice as steep" : "mini! you're tiny now", SIZE_COLORS["x"]!] : ["BIG! back to normal", SIZE_COLORS["X"]!];
    glyph(words, width / 2, 255, Math.min(24, width / 24), tint);
  }
  if (fastTime < 2.2 && !dash.showing && !run.dead && !run.won && !dash.paused) {
    const fps = Math.round(1 / run.tick);
    glyph(fps > 240 ? `${fps} FPS! good luck. you need it` : `${fps} FPS! every click is twice as tight`, width / 2, 225, Math.min(24, width / 24), fps > 240 ? FAST_COLORS["T"]! : FAST_COLORS["F"]!);
  }

  const y = GROUND - run.y - (UNIT * run.size) / 2;
  if (run.dead) {
    // You fall apart into letters.
    [..."[:)]*x*"].forEach((letter, i) => {
      const angle = (i / 7) * Math.PI * 2;
      const far = dash.over * 190;
      glyph(letter, start + Math.cos(angle) * far, y + Math.sin(angle) * far, 26, "#ffffff", angle + dash.over * 5);
    });
  } else {
    drawPlayer(glyph, start, y);
    // A gigantic jump goes right off the top, so point to where you are.
    if (y < 0) {
      glyph("^", start, 26 + beat * 4, 34, "#ffd75e");
      glyph(`${Math.round(run.y / UNIT)} blocks up!`, start, 50, 14, "#ffd75e");
    }
  }

  if (dash.showing) {
    // The name goes by at the start, and after that there's only the level.
    if (showTime < 2) glyph(showName, width / 2 - showTime * 60, 110, Math.min(54, width / (showName.length * 0.68)), "#ffd75e");
    if (showTime < 2) glyph("press anything to go back", width / 2, BOTTOM, 13, "#8f9bc4");
    if (run.dead) {
      glyph("EVEN THE ROBOT CAN'T BEAT IT!", width / 2, 140, Math.min(34, width / 19), "#ffd75e");
      glyph(`it got to ${percent()}%`, width / 2, 185, 20, "#ffffff");
    }
    return;
  }

  if (dash.watching && !run.won) glyph("YOUR WINNING ATTEMPT", width / 2, 100, 18, "#8dffb0");
  if (dash.paused) glyph("PAUSED", width / 2, 160, Math.min(64, width / 7), "#ffffff");

  const done = run.won ? 100 : percent();
  const bars = Math.round(done / 5);
  glyph(`[${"#".repeat(bars)}${"-".repeat(20 - bars)}] ${done}%`, width / 2, 36, 16, color);
  if (run.dead) glyph(newBest ? `NEW BEST! ${dash.best}%` : `${done}%`, width / 2, 150, newBest ? 34 : 44, "#ffd75e");
  if (run.won) {
    const words = WON[dash.name];
    glyph(words, width / 2, 170, Math.min(56, width / (words.length * 0.65)), "#ffd75e", Math.sin(clock * 4) * 0.04);
    if (dash.name === "challenge") glyph("NOW YOU CAN MAKE YOUR OWN LEVELS!", width / 2, 110, Math.min(24, width / 21), "#8dffb0");
    glyph(`attempts: ${dash.attempt}`, width / 2, 230, 24, "#ffffff");
    if (dash.over > 1) glyph("or press space to go back", width / 2, 330, 18, "#8f9bc4");
  }
}

// Every game mode is the same little :) in a different ride.
function drawPlayer(glyph: Glyph, x: number, y: number): void {
  const { mode, pull, boost, ground } = dash.run;
  const at = (text: string, dx: number, dy: number, size: number, spin = 0) =>
    glyph(text, x + (Math.cos(turn) * dx - Math.sin(turn) * dy) * look, y + (Math.sin(turn) * dx + Math.cos(turn) * dy) * look, size * look, "#ffffff", turn + spin);
  const step = Math.sin(clock * 22);
  switch (mode) {
    case "cube":
      at("[", -12, 0, 40);
      at("]", 12, 0, 40);
      at(":)", 0, 0, 17);
      break;
    case "ship":
      at(dash.held ? "=[:)]>" : "-[:)]>", -8, 0, 26);
      break;
    case "ball":
      at("(", -11, 0, 40);
      at(")", 11, 0, 40);
      at(":)", 0, 0, 17);
      break;
    case "ufo":
      at("(:)", 0, pull * -7, 20);
      at("<===>", 0, pull * 9, 20);
      break;
    case "wave":
      for (let i = 1; i < 5; i++) at("-", -i * 13, 0, 20);
      at(">", 0, 0, 34);
      break;
    case "robot":
      at("[:)]", 0, pull * -7, 20);
      at(pull > 0 ? "/" : "\\", -7 + (ground ? step * 4 : 0), pull * 11, 18);
      at(pull > 0 ? "\\" : "/", 7 - (ground ? step * 4 : 0), pull * 11, 18);
      if (boost > 0) at("*", 0, pull * 26, 22);
      break;
    case "spider":
      at("(:)", 0, pull * -5, 20);
      for (const leg of [-18, -7, 7, 18]) at(leg * pull < 0 ? "/" : "\\", leg + step * 2, pull * 10, 17);
      break;
    case "swing":
      at("[:)]", 0, 0, 22);
      at(step > 0 ? "---" : "-", 0, pull * -17, 20);
      break;
  }
}

// ---------- Music ----------
// Little songs made here, not the real ones. They start over when you do.

interface Style {
  colors: string[];
  /** Beats every second. */
  bps: number;
  /** Two notes a beat, or four in a fast song. 0 is quiet. */
  tune: number[];
  split?: number;
  bass: number[];
  lead: OscillatorType;
  /** Which notes of every 8 get a big drum, and which get a snap. */
  drum: number[];
  snap: number[];
}
const MAX_TUNE = [57, 0, 64, 0, 60, 64, 69, 0, 55, 0, 62, 0, 59, 62, 67, 0, 53, 0, 60, 0, 57, 60, 65, 0, 55, 0, 62, 0, 59, 62, 67, 71];
export const STYLES: Style[] = [
  // Max's song
  { colors: ["#7fe0ff", "#ff9fd0", "#8dffb0", "#ffb35c", "#c9a0ff", "#ff7f7f"], bps: 140 / 60, tune: MAX_TUNE, bass: [33, 31, 29, 31], lead: "square", drum: [0, 2, 4, 6], snap: [] },
  // The buffed one is the same song, but faster, lower and angry
  { colors: ["#ff7f7f", "#ffb35c", "#ff6fae", "#ff5c5c", "#ffd75e", "#ff4040"], bps: 173.6 / 60, tune: MAX_TUNE.map((key) => key && key - 3), bass: [30, 28, 26, 28], lead: "square", drum: [0, 2, 4, 6], snap: [] },
  // xaM's song: sneaky, with the notes in odd places
  {
    colors: ["#b06cff", "#5cf0c0", "#7a8cff", "#5ce08a", "#e07cff", "#ff7a3c"], bps: 156 / 60,
    tune: [64, 0, 0, 65, 0, 0, 64, 0, 59, 0, 0, 60, 0, 0, 59, 0, 57, 0, 0, 59, 0, 60, 0, 64, 0, 65, 64, 0, 60, 0, 59, 0, 64, 0, 0, 65, 0, 0, 71, 0, 69, 0, 0, 65, 0, 0, 64, 0, 72, 71, 0, 69, 0, 65, 0, 64, 0, 60, 0, 59, 0, 56, 59, 0],
    bass: [28, 28, 33, 33, 28, 29, 33, 32], lead: "sawtooth", drum: [0, 3, 6], snap: [4],
  },
  // The Human Limit's song. Ten notes a second, and every click in the level lands on one.
  {
    colors: ["#ff3b5c", "#ff9a3c", "#ffe23c", "#5cffb0", "#5cc8ff", "#c77dff"], bps: 2.5, split: 4,
    tune: [
      60, 63, 67, 72, 67, 63, 60, 0, 72, 0, 75, 0, 74, 72, 0, 67, 56, 60, 63, 68, 63, 60, 56, 0, 68, 0, 72, 0, 75, 72, 0, 68,
      53, 56, 60, 65, 60, 56, 53, 0, 72, 0, 68, 0, 67, 65, 0, 63, 55, 59, 62, 67, 62, 59, 55, 0, 71, 0, 74, 0, 77, 74, 71, 67,
      79, 0, 0, 79, 0, 77, 75, 0, 74, 0, 72, 0, 75, 0, 74, 72, 72, 0, 0, 75, 0, 74, 72, 0, 68, 0, 72, 0, 75, 0, 80, 0,
      71, 0, 74, 0, 77, 0, 80, 0, 83, 0, 80, 0, 77, 0, 74, 71, 67, 71, 74, 79, 71, 74, 79, 83, 74, 79, 83, 86, 83, 79, 74, 71,
    ],
    bass: [36, 36, 32, 32, 29, 29, 31, 31, 36, 36, 32, 32, 35, 35, 31, 31], lead: "sawtooth", drum: [0, 4, 6], snap: [4],
  },
];
let audio: AudioContext | null = null;
let songGain: GainNode | null = null;
let songStart = 0;
let note = 0;

function beep(pitch: number, wait: number, long: number, loud: number, type: OscillatorType, to?: AudioNode): void {
  if (!audio) return;
  const at = audio.currentTime + wait;
  const wave = audio.createOscillator();
  const gain = audio.createGain();
  wave.type = type;
  wave.frequency.value = pitch;
  gain.gain.setValueAtTime(loud, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + long);
  wave.connect(gain).connect(to ?? audio.destination);
  wave.start(at);
  wave.stop(at + long);
}

function startMusic(): void {
  stopMusic();
  try {
    audio ??= new AudioContext();
    void audio.resume();
    songGain = audio.createGain();
    songGain.connect(audio.destination);
    songStart = audio.currentTime + 0.05;
    note = 0;
  } catch {
    // No sound here. The level still works.
  }
}

function stopMusic(): void {
  songGain?.disconnect();
  songGain = null;
}

// Lines up the next few notes a moment before they're needed.
function playMusic(): void {
  if (!audio || !songGain) return;
  const { bps, tune, split = 2, bass, lead, drum, snap } = style();
  const each = 1 / bps / split;
  const hertz = (key: number) => 440 * 2 ** ((key - 69) / 12);
  while (songStart + note * each < audio.currentTime + 0.12) {
    const wait = Math.max(0, songStart + note * each - audio.currentTime);
    const key = tune[note % tune.length]!;
    if (key) beep(hertz(key + 12), wait, 0.18, lead === "square" ? 0.05 : 0.04, lead, songGain);
    beep(hertz(bass[Math.floor(note / 8) % bass.length]! + (note % 2 ? 12 : 0)), wait, 0.16, 0.1, "triangle", songGain);
    if (drum.includes(note % 8)) beep(70, wait, 0.09, 0.16, "sine", songGain);
    if (snap.includes(note % 8)) for (const pitch of [1130, 1730, 2470]) beep(pitch, wait, 0.06, 0.03, "square", songGain);
    note++;
  }
}
