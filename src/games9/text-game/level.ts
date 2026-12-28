// Max's level. It's a map made of text, and it's the same every single time.
// The bottom row is the floor. One letter is one square.
//
//   #  block (land on top, don't hit the side)     ^  spike       v  spike on the ceiling
//   1 to 9  a floor spike nudged right a hair (a to n: left), for frame perfects       !  says 40 FPS   *  says NERFED
//   /  and  \  slopes with the floor under them        <  and  >  the same slopes, but with the ceiling over them
//   o  ring (press again in the air to jump)       _  bounce pad
//   O  black orb (press in the air to slam down)   Q  blue orb (press in the air to flip which way you fall)
//
// Capital letters are portals into the other game modes:
//   C  cube     jump                               S  ship    hold to fly up
//   B  ball     press to roll on the ceiling       U  UFO     press to hop in the air
//   W  wave     hold to zigzag up                  R  robot   hold longer to jump higher
//   P  spider   press to zap to the other side     G  swing   press to flip which way you fall

const NORMAL: string[][] = [
  // Warm up
  ["                    ^           ^            ^^            "],
  // Stairs. Oscar said they were extremely hard, so: long steps and small gaps.
  [
    "                      ######              ",
    "              ######  ######              ",
    "      ######^^######^^######^^            ",
  ],
  // Bounce up onto the roof
  [
    "              ^                       ",
    "        ##########                    ",
    "                                      ",
    "                                      ",
    "     _   ^^^^^^^^^^           ^^      ",
  ],
  // Rings
  [
    "                                          ",
    "           o               o              ",
    "                                          ",
    "         ^^^^^^          ^^^^^^           ",
  ],
  // Flying
  [
    "      vvvv#           #              ",
    "          #           #              ",
    "          #           #              ",
    "                      #    ##        ",
    "  S                        ##        ",
    "               #           ##        ",
    "               #                     ",
    "               #      ^              ",
    "               #    ^^^^             ",
  ],
  // Every other game mode, one at a time (Oscar wanted all of them)
  // Ball
  [
    "               vvvv          vvvv   ",
    "                                    ",
    "                                    ",
    " B                                  ",
    "                                    ",
    "        ^^^^          ^^^^          ",
  ],
  // UFO
  [
    "                    ##                ",
    "                    ##                ",
    "                    ##                ",
    "                                      ",
    " U                                    ",
    "                             ##       ",
    "           ##                ##       ",
    "           ##                ##       ",
    "           ## ^^^^^^^^^^^^^^ ##       ",
  ],
  // Robot: little hops through Oscar's squeezes (a one block gap), then a big jump
  [
    "            #          #                           #              ",
    "            #          #                           #              ",
    "            #          #                           #              ",
    " R          v          v          #######          v              ",
    "                                  #######                         ",
    "            ^          ^          #######^^        ^        ^^    ",
  ],
  // Spider
  [
    "               vvvv          vvvv     ",
    "                                      ",
    "                                      ",
    " P                                    ",
    "                                      ",
    "        ^^^^          ^^^^            ",
  ],
  // Wave
  [
    "                      ##                  ",
    "                      ##                  ",
    "                      ##                  ",
    "                      ##                  ",
    " W                                        ",
    "            ##                  ##        ",
    "            ##                  ##        ",
    "            ##                  ##        ",
    "            ##                  ##        ",
  ],
  // Swing
  [
    "                      ##         vvvv     ",
    "                      ##                  ",
    "                      ##                  ",
    "                                          ",
    " G                                        ",
    "                                          ",
    "            ##                  ##        ",
    "            ##                  ##        ",
    "            ##                  ##        ",
  ],
  // The hard part
  [
    "                                                                         ",
    " C                            ####                 o                     ",
    "                       ####   ####                                       ",
    "              ^^       ####^^^####^^        ^^    ^^^^^^        ^^       ",
  ],
  // The end
  ["          "],
];

// The buffed version: the same ideas, but faster, tighter, and all mixed up at the end.
const BUFFED: string[][] = [
  // Warm up? Nope. Every jump that is not a frame perfect is a triple spike (Oscar)
  [
    "                ^^^      ^^^       ^^^       ^^^          ",
  ],
  // Stairs
  [
    "                                                  ",
    "                                                  ",
    "                      #####        ^^^            ",
    "              #####   #####   ##########          ",
    "      #####^^^#####^^^#####^^^##########^^^       ",
  ],
  // The roof has more spikes now
  [
    "              ^^^     ^^^                         ",
    "        #####################                     ",
    "                                                  ",
    "                                                  ",
    "     _   ^^^^^^^^^^^^^^^^^^^^           ^^^       ",
  ],
  // Frame perfect! Four stretched out spikes, no low spikes
  [
    "                   !              ",
    "                                  ",
    "                                  ",
    "                                  ",
    "                  ^368            ",
  ],
  // Three rings in a row
  [
    "                                            ",
    "                                            ",
    "           o    o    o                      ",
    "                                            ",
    "         ^^^^^^^^^^^^^^^           ^^^      ",
  ],
  // This was a frame perfect, until Oscar said to nerf it
  [
    "                  *               ",
    "                                  ",
    "                                  ",
    "                                  ",
    "            ######^^^             ",
  ],
  // Ship
  [
    "           ##              ##vvvvvv         ",
    "           ##              ##               ",
    "           ##              ##               ",
    "           ##                               ",
    " S         ##                      ##       ",
    "                   ##              ##       ",
    "                   ##              ##       ",
    "                   ##      ##      ##       ",
    "                   ##      ##      ##       ",
  ],
  // Ball
  [
    "             vvvv        vvvv             ",
    "                                          ",
    "                                          ",
    " B                                        ",
    "                                          ",
    "       ^^^^        ^^^^        ^^^^       ",
  ],
  // UFO
  [
    "          ##              ##      ##        ",
    "          ##              ##      ##        ",
    "                          ##                ",
    "                          ##                ",
    " U                ##                        ",
    "                  ##                        ",
    "          ##      ##              ##        ",
    "          ##      ##              ##        ",
    "          ##^^^^^^##      ##      ##        ",
  ],
  // Robot: Oscar's squeezes, but wider and mixed with big jumps
  [
    "          #       ##                       ##       #               ",
    "          #       ##                       ##       #               ",
    "          #       ##                       ##       #               ",
    " R        v       vv        #####          vv       v       ####    ",
    "                            #####                           ####    ",
    "          ^       ^^        #####^^        ^^       ^       ####    ",
  ],
  // Spider
  [
    "            vvv       vvv       vvv     ",
    "                                        ",
    "                                        ",
    " P                                      ",
    "                                        ",
    "       ^^^       ^^^       ^^^          ",
  ],
  // Wave
  [
    "                  ##      ##                ",
    "                  ##      ##                ",
    "                  ##      ##                ",
    "                  ##                        ",
    " W        ##      ##              ##        ",
    "          ##                      ##        ",
    "          ##              ##      ##        ",
    "          ##              ##      ##        ",
    "          ##              ##      ##        ",
  ],
  // Swing
  [
    "                   ##      ##               ",
    "                   ##      ##               ",
    "                   ##      ##               ",
    "                   ##                       ",
    " G                                          ",
    "           ##                      ##       ",
    "           ##                      ##       ",
    "           ##              ##      ##       ",
    "           ##              ##      ##       ",
  ],
  // Everything at once
  [
    "                                                            ##                ",
    "                                                            ##                ",
    "                                                                              ",
    "                                                                              ",
    " S            B            U            P           W            G            ",
    "                                                                              ",
    "         ##                        ##                       ##           ##   ",
    "         ##                        ##                       ##           ##   ",
    "         ##         ^^^^           ##         ^^^           ##           ##   ",
  ],
  // The really hard part
  [
    "                                                                                                ",
    "                                                                                                ",
    " C                                                             o    o                           ",
    "                                 #####                                                          ",
    "              ^^^        #####^^^#####^^^        ^^^         ^^^^^^^^^^         ^^^      ^^^    ",
  ],
  // Frame perfect land
  [
    "                   !                       !                   !                       !                ",
    "                                                                                                        ",
    "                                                                                                        ",
    "                                                                                                        ",
    "                  ^368              ######^^^^^h              ^368              ######^^^^^h            ",
  ],
  // The end
  ["          "],
];

// The Challenge, by xaM. Really hard, but not as hard as the buffed one, and with
// no frame perfects: every press has at least a twelfth of a second (Oscar).
const CHALLENGE: string[][] = [
  // xaM says hello
  [
    "             ^^^    ^^     ^^    ^^^    ^^      ^^^     ",
  ],
  // Islands. The floor is all spikes
  [
    "                                                          ",
    "                         ####                             ",
    "                   ####         ####                      ",
    "             ####                      ####               ",
    "      ####^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^#######     ",
  ],
  // Robot squeezes, then a big one
  [
    "           #        #                     #        #                  ",
    "           #        #                     #        #                  ",
    "           #        #                     #        #                  ",
    " R         v        v        #####        v        v                  ",
    "                             #####                                    ",
    "           ^        ^        #####^       ^        ^        ^^^^      ",
  ],
  // Wave, with slopes (Oscar)
  [
    "       >#####<>####<>######<>####<>######<          ",
    "        >###<  >##<  >####<  >##<  >####<           ",
    "         >#<    ><    >##<    ><    >##<            ",
    "                       ><            ><             ",
    " W                                                  ",
    "             /\\    /\\      /\\    /\\                 ",
    "            /##\\  /##\\    /##\\  /##\\                ",
    "           /####\\/####\\  /####\\/####\\               ",
    "          /############\\/############\\              ",
  ],
  // Ball
  [
    "                vvv           vvv          vvv          ",
    "                                                        ",
    "                                                        ",
    " B                                                      ",
    "                                                        ",
    "         ^^^           ^^^           ^^^         ^^^    ",
  ],
  // UFO
  [
    "          ##      ##      ##      ##      ##        ",
    "          ##      ##      ##      ##      ##        ",
    "          ##      ##      ##              ##        ",
    "          ##              ##              ##        ",
    " U                                                  ",
    "                                                    ",
    "                                  ##                ",
    "                  ##              ##                ",
    "          ##^^^^^^##^^^^^^##^^^^^^##^^^^^^##^^      ",
  ],
  // Rings and a pad
  [
    "                                                                  ",
    "                                                                  ",
    "                                          ########                ",
    " C              o    o   o                                        ",
    "                                                                  ",
    "               ^^^^^^^^^^^^            _ ^^^^^^^^          ^^^    ",
  ],
  // Swing
  [
    "                       ##       ##       ##         ",
    "                       ##                ##         ",
    "                       ##                ##         ",
    "                                                    ",
    " G                                                  ",
    "                                                    ",
    "              ##                ##                  ",
    "              ##                ##                  ",
    "              ##                ##                  ",
  ],
  // Spider
  [
    "             vvv          vvv          vvv          ",
    "                                                    ",
    "                                                    ",
    " P                                                  ",
    "                                                    ",
    "       ^^^          ^^^          ^^^         ^^     ",
  ],
  // Ship
  [
    "          ##      ##       ##       ##       ##       ",
    "          ##      ##       ##       ##       ##       ",
    "          ##      ##                ##                ",
    "                  ##                                  ",
    " S                                                    ",
    "                                                      ",
    "                           ##                ##       ",
    "          ##               ##       ##       ##       ",
    "          ##      ##       ##       ##       ##       ",
  ],
  // A bit of everything
  [
    "                     ##                          ##            ##       ",
    "                     ##                          ##            ##       ",
    "                     ##                                                 ",
    "                                  vvv                                   ",
    " B            W            P             G             U                ",
    "                                                                        ",
    "                                                                        ",
    "                     ##                                        ##       ",
    "       ^^^           ##                          ##            ##       ",
  ],
  // The last jumps
  [
    "                                                                                      ",
    "                                                        o                             ",
    " C                                       ####   ####                                  ",
    "           ^^     ^^^    ^^       ####^^^    ^^^    ^^^^^^^         ^^     ^^^        ",
  ],
  // The end
  ["            "],
];

export const UNIT = 40;
export const TICK = 1 / 120;
/** Twice as fine, for levels with 240 FPS frame perfects. */
export const FINE_TICK = 1 / 240;
const GRAVITY = 2816;
const JUMP = 704;
const PAD = 1000;
const FLY = 1150;
const FLY_MOST = 300;
/** The nudges make every frame perfect exactly three ticks long, which is one frame at 40 FPS. */
const NUDGE = 1.8;
const HOP = 540;
const ROBOT_HOP = 380;
const HOP_GRAVITY = 1900;
/** How long a robot can hold its jump. */
const BOOST = 0.4;
/** The pad glitch: how fast a super jump goes, how long it keeps that speed, and how
 *  much it floats while you hold. It tops out almost 7 blocks up. */
/** How fast a black orb slams you down. */
const SLAM = 1100;
/** The little push a blue orb gives you when it flips you over. */
const FLIP = 300;
/** Falling up with no ceiling, this is as high as you can go. */
const SKY = 16 * UNIT;
const SUPER = { speed: 725, boost: 0.1, float: 0.5 };

export type Mode = "cube" | "ship" | "ball" | "ufo" | "wave" | "robot" | "spider" | "swing";
export const PORTALS: Record<string, Mode> = { C: "cube", S: "ship", B: "ball", U: "ufo", W: "wave", R: "robot", P: "spider", G: "swing" };

/** Portals that change how big you are. */
export const SIZES: Record<string, number> = { x: 0.6, X: 1 };

/** Portals that chop time up finer, so frame perfects get tighter: 240 FPS, and 1000 FPS (Oscar's idea). */
export const FAST: Record<string, number> = { F: 240, T: 1000 };

/** How high the ceiling is. Cubes and robots don't have one. */
export function ceilingOf(mode: Mode): number {
  if (mode === "cube" || mode === "robot") return Infinity;
  return (mode === "ball" || mode === "spider" ? 6 : 9) * UNIT;
}

export interface Piece {
  kind: string;
  x: number;
  y: number;
}

export interface Level {
  pieces: Piece[];
  columns: Map<number, Piece[]>;
  length: number;
  speed: number;
  /** How long one tick is. */
  tick: number;
}

function build(parts: string[][], speed: number): Level {
  const pieces: Piece[] = [];
  let end = 0;
  for (const part of parts) {
    part.forEach((row, i) => {
      [...row].forEach((kind, x) => {
        if (kind === " ") return;
        const nudge = Math.max(0, "123456789".indexOf(kind) + 1) * NUDGE - Math.max(0, "abcdefghijklmn".indexOf(kind) + 1) * NUDGE;
        pieces.push({ kind: nudge ? "^" : kind, x: (end + x) * UNIT + nudge, y: (part.length - 1 - i) * UNIT });
      });
    });
    end += Math.max(...part.map((row) => row.length));
  }
  return finish(pieces, end, speed);
}

function finish(pieces: Piece[], end: number, speed: number, tick = TICK): Level {
  const columns = new Map<number, Piece[]>();
  for (const piece of pieces) {
    const column = Math.round(piece.x / UNIT);
    columns.set(column, [...(columns.get(column) ?? []), piece]);
  }
  return { pieces, columns, length: end * UNIT, speed, tick };
}

/** Your own level, from the level maker. x and y are in squares. */
export type Spot = [kind: string, x: number, y: number];
export function fromSpots(spots: Spot[], speed: number, tick = TICK): Level {
  const pieces = spots.map(([kind, x, y]) => ({ kind, x: x * UNIT, y: y * UNIT }));
  return finish(pieces, Math.max(20, ...spots.map(([, x]) => Math.ceil(x) + 14)), speed, tick);
}

export type LevelName = "normal" | "buffed" | "challenge" | "mine";
/** mine is whichever of your own levels you're playing right now. */
export const LEVELS: Record<LevelName, Level> = {
  normal: build(NORMAL, 340),
  buffed: build(BUFFED, 420),
  challenge: build(CHALLENGE, 380),
  mine: fromSpots([], 340),
};

/** y is how high the bottom of the cube is. The floor is 0. */
export interface Runner {
  level: Level;
  /** How long one tick is. A 240 or 1000 FPS portal makes it shorter. */
  tick: number;
  x: number;
  y: number;
  vy: number;
  ground: boolean;
  mode: Mode;
  /** 1 is normal, 0.6 is mini. */
  size: number;
  /** Which way you fall: 1 is down, -1 is up. */
  pull: 1 | -1;
  /** On a slope right now: 1 going up, -1 going down, 0 for no slope. */
  slope: number;
  /** Seconds of robot jump left. */
  boost: number;
  /** How fast a glitched robot jump goes up, or 0 for a normal jump. */
  lift: number;
  /** A black orb is slamming you down. */
  slam: boolean;
  /** You pressed, and nothing has used it up yet. */
  pressed: boolean;
  /** Every black and blue orb you used. Each one only works once. */
  orbs: readonly Piece[];
  /** The last ring or pad you used, so one can't fire twice. */
  used: Piece | null;
  dead: boolean;
  won: boolean;
}

export function newRunner(level: Level): Runner {
  return { level, tick: level.tick, x: 0, y: 0, vy: 0, ground: true, mode: "cube", size: 1, pull: 1, slope: 0, boost: 0, lift: 0, slam: false, orbs: [], pressed: false, used: null, dead: false, won: false };
}

const MINI_HOP = 0.8;
const MINI_FLY = 1.3;
/** How far a wave reaches from its middle. A mini wave is super thin, so it fits
 *  through a gap of 4 units (a square is 10), even though it flies so steep. */
const thinOf = (size: number): number => (size < 1 ? 2 : 6);

/** Moves one tick. Always the same size of tick, so the level always plays the same. */
export function step(run: Runner, held: boolean): void {
  const before = run.y;
  const { tick } = run;
  run.x += run.level.speed * tick;
  if (run.pressed) useOrb(run);
  if (run.slam && slamming(run)) run.vy = -run.pull * SLAM;
  else move(run, held);
  run.y += run.vy * tick;
  run.ground = false;
  run.slope = 0;
  nearSlope = false;
  if (run.y <= 0) {
    run.y = 0;
    run.vy = Math.max(0, run.vy);
    run.ground = run.pull === 1;
  }
  const highest = ceilingOf(run.mode) - UNIT * run.size;
  if (run.y >= highest) {
    run.y = highest;
    run.vy = Math.min(0, run.vy);
    run.ground = run.pull === -1;
  }
  if (run.pull === -1 && run.y > SKY) run.dead = true;

  const middle = Math.floor(run.x / UNIT);
  // Slopes go first, so you can slide from one right onto a block.
  // Pieces can sit between squares, so the one you're in might be filed next door.
  for (let column = middle - 1; column <= middle + 1; column++) {
    for (const piece of run.level.columns.get(column) ?? []) {
      if (SLOPES[piece.kind] && run.x >= piece.x && run.x < piece.x + UNIT) slide(run, piece);
    }
  }
  // Rings reach the furthest, so look two squares each way.
  for (let column = middle - 2; column <= middle + 2; column++) {
    for (const piece of run.level.columns.get(column) ?? []) touch(run, piece, before);
  }
  if (run.x >= run.level.length) run.won = !run.dead;
}

const between = (value: number, most: number): number => Math.max(-most, Math.min(most, value));

function move(run: Runner, held: boolean): void {
  // Upside down, everything is the same but backwards. Balls, swings and spiders flip themselves.
  const flipped = run.pull === -1 && run.mode !== "ball" && run.mode !== "swing" && run.mode !== "spider";
  if (flipped) run.vy = -run.vy;
  drive(run, held);
  if (flipped) run.vy = -run.vy;
}

function drive(run: Runner, held: boolean): void {
  const press = run.pressed;
  const { tick } = run;
  const mini = run.size < 1;
  // Mini jumps are smaller and quicker, and a mini ship turns faster.
  const hop = mini ? MINI_HOP : 1;
  const fly = mini ? FLY * MINI_FLY : FLY;
  switch (run.mode) {
    case "ship":
      run.vy = between(run.vy + (held ? fly : -fly) * tick, FLY_MOST);
      return;
    case "swing":
      if (press) {
        run.pull = run.pull === 1 ? -1 : 1;
        run.pressed = false;
      }
      run.vy = between(run.vy - run.pull * fly * tick, FLY_MOST);
      return;
    case "wave":
      // A mini wave goes twice as steep.
      run.vy = (held ? run.level.speed : -run.level.speed) * (mini ? 2 : 1);
      return;
    case "ufo":
      if (press) {
        run.vy = HOP * hop;
        run.pressed = false;
      } else run.vy = Math.max(-600, run.vy - HOP_GRAVITY * tick);
      return;
    case "ball":
      if (press && run.ground) {
        run.pull = run.pull === 1 ? -1 : 1;
        run.pressed = false;
      }
      run.vy = between(run.vy - run.pull * GRAVITY * tick, 900);
      return;
    case "spider":
      if (press && run.ground) {
        run.pull = run.pull === 1 ? -1 : 1;
        run.pressed = false;
        run.y = farSide(run);
        run.vy = 0;
      }
      run.vy = between(run.vy - run.pull * GRAVITY * tick, 900);
      return;
    case "robot":
      if (run.ground && press) {
        run.boost = BOOST;
        run.lift = 0;
        run.pressed = false;
      }
      if (run.boost > 0 && held) {
        run.vy = run.lift || ROBOT_HOP * hop;
        run.boost -= tick;
        return;
      }
      run.boost = 0;
      run.vy = Math.max(-1100, run.vy - GRAVITY * (run.lift && held ? SUPER.float : 1) * tick);
      return;
    case "cube":
      if (run.ground && (held || press)) {
        run.vy = JUMP * hop;
        run.pressed = false;
      }
      run.vy = Math.max(-1100, run.vy - GRAVITY * tick);
  }
}

/** Press near a black or blue orb. It goes before anything else, or a UFO would use up
 *  the press to hop. One press is one orb, and the one furthest back goes first. */
function useOrb(run: Runner): void {
  if (run.mode === "wave") return;
  const middle = Math.floor(run.x / UNIT);
  let orb: Piece | null = null;
  for (let column = middle - 2; column <= middle + 2; column++) {
    for (const piece of run.level.columns.get(column) ?? []) {
      if ((piece.kind !== "O" && piece.kind !== "Q") || run.orbs.includes(piece)) continue;
      if (Math.abs(run.x - piece.x - UNIT / 2) >= 60 || Math.abs(run.y - (UNIT - UNIT * run.size) / 2 - piece.y) >= 60) continue;
      // In a pile, blue goes first, so blue and then black slams you up.
      if (!orb || piece.x < orb.x || (piece.x === orb.x && piece.kind === "Q" && orb.kind === "O")) orb = piece;
    }
  }
  if (!orb) return;
  run.slam = orb.kind === "O";
  if (!run.slam) run.pull = run.pull === 1 ? -1 : 1;
  run.vy = -run.pull * (run.slam ? SLAM : FLIP);
  run.boost = 0;
  run.ground = false;
  run.pressed = false;
  run.orbs = [...run.orbs, orb];
}

/** A black orb keeps slamming until you land. If you can fly, pressing again gets you out. */
function slamming(run: Runner): boolean {
  const flies = run.mode === "ufo" || run.mode === "swing" || run.mode === "ship";
  if (run.ground || (flies && run.pressed)) run.slam = false;
  return run.slam;
}

/** Which way each slope goes, and if it's a floor or a ceiling. */
export const SLOPES: Record<string, { up: 1 | -1; roof: boolean }> = {
  "/": { up: 1, roof: false },
  "\\": { up: -1, roof: false },
  "<": { up: 1, roof: true },
  ">": { up: -1, roof: true },
};

/** How high a slope is right where you are. */
function slopeAt(piece: Piece, x: number): number {
  const along = Math.max(0, Math.min(UNIT, x - piece.x));
  return piece.y + (SLOPES[piece.kind]!.up === 1 ? along : UNIT - along);
}

/** Right on a slope, or just above it, the blocks hiding under it can't hurt you. */
let nearSlope = false;

function slide(run: Runner, piece: Piece): void {
  const { up, roof } = SLOPES[piece.kind]!;
  const high = slopeAt(piece, run.x);
  const tall = UNIT * run.size;
  if (run.mode === "wave") {
    // Same as blocks: a wave is thin, but it can't touch anything.
    const middle = run.y + tall / 2;
    const thin = thinOf(run.size);
    if (roof ? middle + thin > high && middle - thin < piece.y + UNIT : middle - thin < high && middle + thin > piece.y) run.dead = true;
    return;
  }
  if (run.y >= piece.y + UNIT || run.y + tall <= piece.y) {
    // Sitting right on the very top still counts.
    if (roof ? run.y + tall < high - 24 : run.y > high + 24) return;
  }
  const deep = roof ? run.y + tall - high : high - run.y;
  if (deep > -24) nearSlope = true;
  const into = roof ? run.vy >= 0 : run.vy <= 0;
  if (deep < (into ? -6 : 0)) return;
  if (deep > 14 || (roof && run.pull === 1 && (run.mode === "cube" || run.mode === "robot"))) {
    if (deep > 8) run.dead = true;
    return;
  }
  run.y = roof ? high - tall : high;
  run.slope = up;
  if (into) {
    run.vy = 0;
    run.ground = run.pull === (roof ? -1 : 1);
  }
}

/** Where a spider lands when it zaps: the first block that way, or the floor or ceiling. */
function farSide(run: Runner): number {
  const tall = UNIT * run.size;
  let y = run.pull === 1 ? 0 : ceilingOf(run.mode) - tall;
  for (const piece of run.level.pieces) {
    const slope = SLOPES[piece.kind];
    if (slope && run.x >= piece.x && run.x < piece.x + UNIT) {
      const high = slopeAt(piece, run.x);
      if (run.pull === 1 && !slope.roof && high <= run.y + 6) y = Math.max(y, high);
      if (run.pull === -1 && slope.roof && high >= run.y + tall - 6) y = Math.min(y, high - tall);
    }
    if (piece.kind !== "#" || Math.abs(run.x - (piece.x + UNIT / 2)) >= UNIT / 2 + 12 * run.size) continue;
    if (run.pull === 1 && piece.y + UNIT <= run.y) y = Math.max(y, piece.y + UNIT);
    if (run.pull === -1 && piece.y >= run.y + tall) y = Math.min(y, piece.y - tall);
  }
  return y;
}

function touch(run: Runner, piece: Piece, before: number): void {
  const away = Math.abs(run.x - (piece.x + UNIT / 2));
  const { kind, y } = piece;
  const { size } = run;
  const tall = UNIT * size;
  if (kind === "#") {
    if (away >= UNIT / 2 + 16 * size) return;
    const top = y + UNIT;
    const inside = away < UNIT / 2 + 12 * size && run.y + 8 * size < top && run.y + tall - 8 * size > y;
    if (run.mode === "wave") {
      // A wave is thin, but it can't touch anything.
      const thin = thinOf(size);
      const edge = tall / 2 - thin;
      if (away < UNIT / 2 + thin && run.y + edge < top && run.y + tall - edge > y) run.dead = true;
    } else if (nearSlope && (Math.abs(top - run.y) < 24 || Math.abs(y - run.y - tall) < 24)) {
      // The slope is what you touch here, not this block.
      return;
    } else if (run.vy <= 0 && before >= top - 9 && run.y <= top) {
      run.y = top;
      run.vy = 0;
      run.ground = run.pull === 1;
    } else if ((run.pull === -1 || (run.mode !== "cube" && run.mode !== "robot")) && run.vy >= 0 && before + tall <= y + 9 && run.y + tall >= y) {
      run.y = y - tall;
      run.vy = 0;
      run.ground = run.pull === -1;
    } else if (inside) run.dead = true;
  } else if (kind === "^" || kind === "v") {
    // Spikes only hurt in the middle, to be nice.
    const low = kind === "^" ? y : y + 16;
    if (run.mode === "wave" && size < 1) {
      const middle = run.y + tall / 2;
      if (away < 6 + thinOf(size) && Math.abs(middle - low - 12) < 12 + thinOf(size)) run.dead = true;
    } else if (away < 6 + 15 * size && run.y + 4 * size < low + 24 && run.y + tall - 4 * size > low) run.dead = true;
  } else if (kind === "o") {
    if (run.pressed && run.used !== piece && away < 60 && Math.abs(run.y - (UNIT - tall) / 2 - y) < 60) {
      run.vy = size < 1 ? JUMP * MINI_HOP : JUMP;
      // Upside down, a cube or robot jumps down.
      if (run.pull === -1 && (run.mode === "cube" || run.mode === "robot")) run.vy = -run.vy;
      run.pressed = false;
      run.used = piece;
      run.slam = false;
    }
  } else if (kind === "_") {
    if (run.used !== piece && away < 28 && run.y < y + 12) {
      run.vy = size < 1 ? PAD * MINI_HOP : PAD;
      // The glitch: jump right when you hit the pad, and keep holding. It makes a super jump.
      if (run.mode === "robot" && run.boost > 0 && run.pull === 1) {
        run.lift = run.vy = SUPER.speed * (size < 1 ? MINI_HOP : 1);
        run.boost = SUPER.boost;
      }
      run.ground = false;
      run.used = piece;
    }
  } else if (away < 10 && PORTALS[kind] && run.mode !== PORTALS[kind]) {
    // A mini wave zigzags so fast that a ship would shoot straight into the next spike.
    if (run.mode === "wave" && size < 1) run.vy = between(run.vy, FLY_MOST) * 0.25;
    run.slam = false;
    run.mode = PORTALS[kind]!;
    run.pull = 1;
    run.boost = 0;
    run.pressed = false;
  } else if (FAST[kind]) {
    if (away < 10) run.tick = 1 / FAST[kind]!;
  } else if (away < 10 && SIZES[kind] && size !== SIZES[kind]) {
    // Your feet stay where they are. Flying things shrink around their middle.
    const extra = UNIT * (size - SIZES[kind]!);
    const flying = ["ship", "ufo", "wave", "swing"].includes(run.mode);
    run.size = SIZES[kind]!;
    const moved = run.y + (flying ? extra / 2 : run.pull === 1 ? 0 : extra);
    run.y = Math.max(0, Math.min(ceilingOf(run.mode) - UNIT * run.size, moved));
  }
}
