// Shrink Ray: a first-person puzzle game. You walk around a lab with a ray
// gun. The SHRINK ray makes things tiny and the GROW ray makes them huge.
// You can shrink yourself too, to fit through mouse holes. Find the exit!
//
// The 3D view is a raycaster drawn pixel by pixel into a small 320x200
// picture, then blown up to fill the canvas so it looks chunky and pixelly.

export {};

const SAVE_KEY = "shrink-ray:unlocked";
const W = 320;
const H = 200;
const HZ = H / 2; // the horizon line
const T = 64; // texture size
const DW = 960;
const DH = 600;

// ---------- Levels ----------
// # wall   . floor   S start   E exit   m mouse hole (only when you're tiny)
// b boulder (big)   k giant cat   c tiny box on a button   s tiny strawberry in a pit
// ~ pit   D door (opens when every box on a button is big)
// r robot guard going left-right   u robot guard going up-down
// y giant key   L locked door (needs a key)   l tiny lamp (a level with a lamp starts dark)

type Level = { name: string; hint: string; map: string[]; face?: number };

const LEVELS: Level[] = [
  {
    name: "Rock in the Way",
    hint: "A boulder is blocking the door. Point at it and zap it with the SHRINK ray!",
    map: [
      "##########",
      "#....#...#",
      "#.S..b.E.#",
      "#....#...#",
      "##########",
    ],
  },
  {
    name: "Mouse Hole",
    hint: "You're too big to fit through! Press F to shrink YOURSELF.",
    map: [
      "##########",
      "#....#...#",
      "#.S..m.E.#",
      "#....#...#",
      "##########",
    ],
  },
  {
    name: "Strawberry Bridge",
    hint: "Press Q to switch to the GROW ray. Grow the strawberry to make a bridge.",
    map: [
      "###########",
      "#....~....#",
      "#.S..s..E.#",
      "#....~....#",
      "###########",
    ],
  },
  {
    name: "Heavy Button",
    hint: "That tiny box is too light to push the button down. Make it heavier!",
    map: [
      "##########",
      "#..c#....#",
      "#.S.D..E.#",
      "#...#....#",
      "##########",
    ],
  },
  {
    name: "Everything!",
    hint: "A giant cat, a pit, a button and a mouse hole. Good luck!",
    map: [
      "##########################",
      "#....#....~...c#....#....#",
      "#.S..k....s....D....m..E.#",
      "#....#....~....#....#....#",
      "##########################",
    ],
  },
  {
    name: "Boulder Alley",
    hint: "Boulders everywhere! Find a way through the maze.",
    map: [
      "############",
      "#S.b...#...#",
      "####.#.#.#.#",
      "#....#b..#E#",
      "#.####.###.#",
      "#......b...#",
      "############",
    ],
  },
  {
    name: "Two Buttons",
    hint: "Two buttons this time. BOTH boxes have to be heavy to open the door!",
    map: [
      "############",
      "#S...~..c..#",
      "#....s.....#",
      "#c...~..####",
      "#....~..D.E#",
      "############",
    ],
  },
  {
    name: "Tiny Tour",
    hint: "Squeeze through, open the door, cross the pit. You can zap while you're tiny!",
    map: [
      "##############",
      "#...#..c#..~.#",
      "#.S.m..kD..sE#",
      "#...#...#..~.#",
      "##############",
    ],
  },
  {
    name: "Berry Hop",
    hint: "A whole field of pits! Grow the right strawberries to make a path.",
    map: [
      "#############",
      "#S.~~~~~~s..#",
      "#..ss~sss~..#",
      "#..~sss~ss.E#",
      "#..s~~~s~~..#",
      "#############",
    ],
  },
  {
    name: "Cat Castle",
    hint: "The final castle! Two boxes, two cats, a mouse hole and a pit. Use everything!",
    map: [
      "#########################",
      "#....#..c.#..~.#....#...#",
      "#.S..b....m..s.k..k.D.E.#",
      "#....#....#c.~.#....#...#",
      "#########################",
    ],
  },
  {
    name: "Robot Patrol",
    hint: "A robot guard! If it bonks you, you go back to the start. Shrink it!",
    map: [
      "############",
      "#S...#######",
      "#......r..E#",
      "#....#######",
      "############",
    ],
  },
  {
    name: "Key Too Big",
    hint: "That key is too big to carry! Shrink it, then walk over it to pick it up.",
    map: [
      "############",
      "#S..#....#.#",
      "#...y....LE#",
      "#...#....#.#",
      "############",
    ],
  },
  {
    name: "Lights Out",
    hint: "It's so dark! There's a tiny lamp right in front of you. GROW it!",
    face: Math.PI / 2,
    map: [
      "############",
      "#S..#......#",
      "#l#.#.####.#",
      "#.#...#..#.#",
      "#.#####.##.#",
      "#.......#.E#",
      "############",
    ],
  },
  {
    name: "Night Shift",
    hint: "Lights out, a robot, a giant key, a pit and a mouse hole. Good luck!",
    face: Math.PI / 2,
    map: [
      "####################",
      "#...#..u..#..~.#...#",
      "#S..y.....L..s.m.E.#",
      "#l..#.....#..~.#...#",
      "####################",
    ],
  },
];

// ---------- Things in the world ----------

type Kind = "boulder" | "cat" | "crate" | "berry" | "exit" | "robot" | "key" | "lamp";
type Obj = { kind: Kind; x: number; y: number; big: boolean; size: number; dx?: number; dy?: number };

// [tiny size, big size], in wall heights
const SIZE: Record<Kind, [number, number]> = {
  boulder: [0.14, 0.95],
  cat: [0.3, 0.95],
  crate: [0.16, 0.9],
  berry: [0.22, 0.9],
  exit: [0.75, 0.75],
  robot: [0.25, 0.85],
  key: [0.18, 0.9],
  lamp: [0.18, 0.75],
};
const STARTS_BIG: Record<Kind, boolean> = {
  boulder: true, cat: true, crate: false, berry: false, exit: true, robot: true, key: true, lamp: false,
};

// ---------- Game state ----------

let mapW = 0;
let mapH = 0;
let cells: string[] = [];
let bridge = new Uint8Array(0); // 1 where a giant strawberry fills a pit
let objs: Obj[] = [];
let px = 0;
let py = 0;
let ang = 0;
let small = false;
let eye = 0.5; // how high your eyes are (0.5 = normal, low = tiny)
let doorOpen = false;
let mode: "shrink" | "grow" = "shrink";
let levelIndex = 0;
let playing = false;
let beam = 0;
let beamMode: "shrink" | "grow" = "shrink";
let msg = "";
let msgT = 0;
let bob = 0;
let keysHeld = 0;
let startX = 0;
let startY = 0;
let bonkT = 0; // red flash after a robot bonks you
let darkNow = false;
let time = 0;
const keys = new Set<string>();

const RAY_COLOR = { shrink: "#4fd8ff", grow: "#ff5fb4" };

// ---------- Canvas setup ----------

const view = document.querySelector<HTMLCanvasElement>("#view")!;
const vctx = view.getContext("2d")!;
const overlay = document.querySelector<HTMLDivElement>("#overlay")!;
const low = document.createElement("canvas");
low.width = W;
low.height = H;
const lctx = low.getContext("2d")!;
const img = lctx.createImageData(W, H);
const buf = new Uint32Array(img.data.buffer);
const zbuf = new Float32Array(W);

// ---------- Textures (drawn once with the canvas, then read as pixels) ----------

function makeTex(draw: (c: CanvasRenderingContext2D) => void): Uint32Array {
  const cv = document.createElement("canvas");
  cv.width = cv.height = T;
  const c = cv.getContext("2d")!;
  draw(c);
  return new Uint32Array(c.getImageData(0, 0, T, T).data.buffer);
}

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function bricks(c: CanvasRenderingContext2D): void {
  c.fillStyle = "#2a2244";
  c.fillRect(0, 0, T, T);
  const colors = ["#5d4d96", "#54458a", "#6656a3", "#5a4b91"];
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 4; col++) {
      const x = col * 16 + (row % 2 ? 8 : 0);
      c.fillStyle = colors[Math.floor(rand() * colors.length)]!;
      c.fillRect(x + 1, row * 8 + 1, 14, 6);
      c.fillStyle = "#ffffff14";
      c.fillRect(x + 1, row * 8 + 1, 14, 1);
    }
  }
}

const wallTex = makeTex(bricks);

const holeTex = makeTex((c) => {
  bricks(c);
  c.fillStyle = "#06040c";
  c.beginPath();
  c.moveTo(21, 64);
  c.lineTo(21, 52);
  c.arc(32, 52, 11, Math.PI, 0);
  c.lineTo(43, 64);
  c.fill();
  c.strokeStyle = "#1b1530";
  c.lineWidth = 2;
  c.stroke();
});

const doorTex = makeTex((c) => {
  c.fillStyle = "#76808f";
  c.fillRect(0, 0, T, T);
  c.fillStyle = "#5f6876";
  c.fillRect(6, 6, 52, 22);
  c.fillRect(6, 32, 52, 18);
  for (let i = -2; i < 8; i++) {
    c.fillStyle = i % 2 ? "#ffcc1a" : "#1d1d24";
    c.beginPath();
    c.moveTo(i * 10, 64);
    c.lineTo(i * 10 + 10, 64);
    c.lineTo(i * 10 + 20, 52);
    c.lineTo(i * 10 + 10, 52);
    c.fill();
  }
  c.fillStyle = "#c9d0da";
  for (const [x, y] of [[3, 3], [60, 3], [3, 48], [60, 48]] as const) c.fillRect(x - 1, y - 1, 3, 3);
  c.fillStyle = "#ff3355";
  c.beginPath();
  c.arc(32, 17, 5, 0, Math.PI * 2);
  c.fill();
});

const floorTex = makeTex((c) => {
  c.fillStyle = "#3a3d55";
  c.fillRect(0, 0, T, T);
  c.fillStyle = "#33364c";
  c.fillRect(0, 0, 32, 32);
  c.fillRect(32, 32, 32, 32);
  c.fillStyle = "#26283a";
  c.fillRect(0, 0, T, 1);
  c.fillRect(0, 0, 1, T);
  c.fillRect(0, 32, T, 1);
  c.fillRect(32, 0, 1, T);
});

const plateTex = makeTex((c) => {
  c.drawImage(texCanvas(floorTex), 0, 0);
  c.fillStyle = "#7a5b00";
  c.beginPath();
  c.arc(32, 32, 26, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#ffcc1a";
  c.beginPath();
  c.arc(32, 32, 22, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#e8264a";
  c.fillRect(29, 18, 6, 18);
  c.fillRect(29, 40, 6, 6);
});

const exitFloorTex = makeTex((c) => {
  c.drawImage(texCanvas(floorTex), 0, 0);
  c.fillStyle = "#1f7f74";
  c.beginPath();
  c.arc(32, 32, 28, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#52ffd8";
  c.beginPath();
  c.arc(32, 32, 20, 0, Math.PI * 2);
  c.fill();
});

const pitTex = makeTex((c) => {
  c.fillStyle = "#1a1626";
  c.fillRect(0, 0, T, T);
  c.fillStyle = "#05030a";
  c.fillRect(5, 5, 54, 54);
});

const berryFloorTex = makeTex((c) => {
  c.fillStyle = "#b8213a";
  c.fillRect(0, 0, T, T);
  c.fillStyle = "#e8364f";
  c.fillRect(3, 3, 58, 58);
  c.fillStyle = "#ffd85a";
  for (let y = 6; y < 64; y += 12) {
    for (let x = (y / 12) % 2 ? 6 : 12; x < 64; x += 12) c.fillRect(x, y, 3, 4);
  }
});

const ceilTex = makeTex((c) => {
  c.fillStyle = "#1b1830";
  c.fillRect(0, 0, T, T);
  c.fillStyle = "#24203f";
  c.fillRect(4, 4, 56, 56);
  c.fillStyle = "#8ee0ff";
  c.fillRect(24, 28, 16, 8);
});

// Sprites: transparent background, standing on the bottom edge.

const boulderTex = makeTex((c) => {
  c.fillStyle = "#4a4652";
  c.beginPath();
  c.ellipse(32, 40, 31, 24, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#77737f";
  c.beginPath();
  c.ellipse(30, 38, 27, 20, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#938f9c";
  c.beginPath();
  c.ellipse(25, 32, 17, 11, -0.3, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#c4c0cc";
  c.beginPath();
  c.ellipse(20, 27, 6, 4, -0.3, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#4a4652";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(40, 24);
  c.lineTo(44, 34);
  c.lineTo(41, 42);
  c.moveTo(44, 34);
  c.lineTo(52, 37);
  c.stroke();
});

const catTex = makeTex((c) => {
  // tail
  c.strokeStyle = "#d9772a";
  c.lineWidth = 6;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(46, 58);
  c.quadraticCurveTo(62, 54, 58, 38);
  c.stroke();
  // body
  c.fillStyle = "#f39a3b";
  c.beginPath();
  c.ellipse(32, 47, 19, 17, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#ffe1b8";
  c.beginPath();
  c.ellipse(32, 51, 10, 12, 0, 0, Math.PI * 2);
  c.fill();
  // ears
  c.fillStyle = "#f39a3b";
  c.beginPath();
  c.moveTo(17, 18);
  c.lineTo(19, 1);
  c.lineTo(30, 11);
  c.moveTo(47, 18);
  c.lineTo(45, 1);
  c.lineTo(34, 11);
  c.fill();
  c.fillStyle = "#ff9fb0";
  c.beginPath();
  c.moveTo(20, 13);
  c.lineTo(21, 5);
  c.lineTo(26, 10);
  c.moveTo(44, 13);
  c.lineTo(43, 5);
  c.lineTo(38, 10);
  c.fill();
  // head
  c.fillStyle = "#f39a3b";
  c.beginPath();
  c.arc(32, 21, 15, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#d9772a";
  c.fillRect(30, 6, 4, 7);
  c.fillRect(23, 8, 3, 6);
  c.fillRect(38, 8, 3, 6);
  // eyes
  c.fillStyle = "#7dff6a";
  c.fillRect(23, 17, 6, 6);
  c.fillRect(35, 17, 6, 6);
  c.fillStyle = "#111";
  c.fillRect(25, 17, 2, 6);
  c.fillRect(37, 17, 2, 6);
  // nose, mouth, whiskers
  c.fillStyle = "#ff6f8a";
  c.fillRect(30, 25, 4, 3);
  c.strokeStyle = "#3a1d08";
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(32, 28);
  c.lineTo(29, 31);
  c.moveTo(32, 28);
  c.lineTo(35, 31);
  c.moveTo(22, 26);
  c.lineTo(10, 24);
  c.moveTo(22, 28);
  c.lineTo(10, 30);
  c.moveTo(42, 26);
  c.lineTo(54, 24);
  c.moveTo(42, 28);
  c.lineTo(54, 30);
  c.stroke();
});

const crateTex = makeTex((c) => {
  c.fillStyle = "#6d4520";
  c.fillRect(4, 6, 56, 58);
  c.fillStyle = "#b5793c";
  c.fillRect(8, 10, 48, 50);
  c.fillStyle = "#9c652f";
  for (let y = 22; y < 60; y += 12) c.fillRect(8, y, 48, 2);
  c.strokeStyle = "#6d4520";
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(8, 10);
  c.lineTo(56, 60);
  c.moveTo(56, 10);
  c.lineTo(8, 60);
  c.stroke();
});

const berryTex = makeTex((c) => {
  c.fillStyle = "#e8364f";
  c.beginPath();
  c.moveTo(32, 63);
  c.bezierCurveTo(10, 52, 2, 26, 18, 18);
  c.bezierCurveTo(26, 14, 38, 14, 46, 18);
  c.bezierCurveTo(62, 26, 54, 52, 32, 63);
  c.fill();
  c.fillStyle = "#ffd85a";
  for (const [x, y] of [[20, 28], [32, 26], [44, 28], [16, 38], [27, 37], [38, 37], [48, 38], [22, 47], [33, 48], [43, 47], [30, 56]] as const) {
    c.fillRect(x, y, 3, 4);
  }
  c.fillStyle = "#38c45a";
  c.beginPath();
  c.moveTo(32, 20);
  c.lineTo(14, 14);
  c.lineTo(24, 10);
  c.lineTo(32, 2);
  c.lineTo(40, 10);
  c.lineTo(50, 14);
  c.fill();
});

const exitTex = makeTex((c) => {
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.35, "#52ffd8");
  g.addColorStop(0.7, "#7b4dff");
  g.addColorStop(1, "#2a1a6e");
  c.fillStyle = g;
  c.beginPath();
  c.arc(32, 32, 31, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#ffffff";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(32, 32, 22, 0.3, 2.4);
  c.stroke();
});

const lockTex = makeTex((c) => {
  c.fillStyle = "#c9971c";
  c.fillRect(0, 0, T, T);
  c.fillStyle = "#7a4a1e";
  c.fillRect(5, 5, 54, 59);
  c.fillStyle = "#94592a";
  for (let x = 7; x < 58; x += 13) c.fillRect(x, 7, 10, 57);
  c.fillStyle = "#ffcc1a";
  c.beginPath();
  c.arc(32, 34, 10, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#1d1d24";
  c.beginPath();
  c.arc(32, 31, 4, 0, Math.PI * 2);
  c.fill();
  c.fillRect(30, 32, 4, 9);
});

const robotTex = makeTex((c) => {
  c.strokeStyle = "#1d1d24";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(32, 12);
  c.lineTo(32, 3);
  c.stroke();
  c.fillStyle = "#ff3355";
  c.beginPath();
  c.arc(32, 4, 4, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#9aa4b4";
  c.fillRect(14, 12, 36, 24);
  c.fillStyle = "#1d1d24";
  c.fillRect(18, 18, 28, 9);
  c.fillStyle = "#ff3355";
  c.fillRect(21, 20, 22, 5);
  c.fillStyle = "#7b8597";
  c.fillRect(10, 37, 44, 18);
  c.fillStyle = "#ffcc1a";
  c.fillRect(26, 41, 12, 8);
  c.fillStyle = "#5b6475";
  c.fillRect(2, 38, 8, 14);
  c.fillRect(54, 38, 8, 14);
  c.fillStyle = "#1d1d24";
  c.fillRect(12, 55, 14, 9);
  c.fillRect(38, 55, 14, 9);
});

const keyTex = makeTex((c) => {
  c.fillStyle = "#b8860b";
  c.beginPath();
  c.arc(32, 16, 15, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#ffcc1a";
  c.beginPath();
  c.arc(32, 16, 12, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#00000000";
  c.globalCompositeOperation = "destination-out";
  c.beginPath();
  c.arc(32, 16, 5, 0, Math.PI * 2);
  c.fill();
  c.globalCompositeOperation = "source-over";
  c.fillStyle = "#ffcc1a";
  c.fillRect(28, 28, 8, 36);
  c.fillRect(36, 46, 10, 6);
  c.fillRect(36, 56, 14, 6);
  c.fillStyle = "#fff3b0";
  c.fillRect(29, 30, 2, 30);
});

const lampTex = makeTex((c) => {
  const g = c.createRadialGradient(32, 18, 2, 32, 18, 18);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.5, "#fff07a");
  g.addColorStop(1, "#ffb31a");
  c.fillStyle = g;
  c.beginPath();
  c.arc(32, 18, 16, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#c9d0da";
  c.fillRect(26, 32, 12, 6);
  c.fillStyle = "#5b6475";
  c.fillRect(29, 38, 6, 20);
  c.fillRect(18, 58, 28, 6);
});

const SPRITE_TEX: Record<Kind, Uint32Array> = {
  boulder: boulderTex,
  cat: catTex,
  crate: crateTex,
  berry: berryTex,
  exit: exitTex,
  robot: robotTex,
  key: keyTex,
  lamp: lampTex,
};

function texCanvas(tex: Uint32Array): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = cv.height = T;
  const c = cv.getContext("2d")!;
  const data = c.createImageData(T, T);
  new Uint32Array(data.data.buffer).set(tex);
  c.putImageData(data, 0, 0);
  return cv;
}

// ---------- Sound ----------

let audio: AudioContext | undefined;
function sound(from: number, to: number, dur: number, type: OscillatorType = "square", vol = 0.06): void {
  try {
    audio ??= new AudioContext();
    const t = audio.currentTime;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {
    // no sound is fine
  }
}

// ---------- The map ----------

function cellAt(x: number, y: number): string {
  if (x < 0 || y < 0 || x >= mapW || y >= mapH) return "#";
  return cells[y * mapW + x]!;
}

function objAt(x: number, y: number): Obj | undefined {
  return objs.find(
    (o) => o.kind !== "exit" && o.kind !== "berry" && o.kind !== "robot" && o.big && Math.floor(o.x) === x && Math.floor(o.y) === y,
  );
}

function blocked(x: number, y: number, who: "you" | "kitten"): boolean {
  const ch = cellAt(x, y);
  if (ch === "#" || ch === "L") return true;
  if (ch === "D" && !doorOpen) return true;
  if (ch === "m") return who === "you" && !small;
  if (ch === "~" && !bridge[y * mapW + x]) return true;
  return objAt(x, y) !== undefined;
}

const R = 0.2; // how wide you are
function canStand(x: number, y: number): boolean {
  return (
    !blocked(Math.floor(x - R), Math.floor(y - R), "you") &&
    !blocked(Math.floor(x + R), Math.floor(y - R), "you") &&
    !blocked(Math.floor(x - R), Math.floor(y + R), "you") &&
    !blocked(Math.floor(x + R), Math.floor(y + R), "you")
  );
}

function seeThrough(ch: string): boolean {
  return !(ch === "#" || ch === "m" || ch === "L" || (ch === "D" && !doorOpen));
}

function loadLevel(i: number): void {
  levelIndex = i;
  const level = LEVELS[i]!;
  mapH = level.map.length;
  mapW = level.map[0]!.length;
  cells = [];
  objs = [];
  small = false;
  eye = 0.5;
  doorOpen = false;
  mode = "shrink";
  beam = 0;
  bonkT = 0;
  keysHeld = 0;
  ang = level.face ?? 0;
  level.map.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const add = (kind: Kind) =>
        objs.push({ kind, x: x + 0.5, y: y + 0.5, big: STARTS_BIG[kind], size: SIZE[kind][STARTS_BIG[kind] ? 1 : 0] });
      let cell = ch;
      if (ch === "S") {
        px = startX = x + 0.5;
        py = startY = y + 0.5;
        cell = ".";
      } else if (ch === "r" || ch === "u") {
        add("robot");
        objs[objs.length - 1]!.dx = ch === "r" ? 1 : 0;
        objs[objs.length - 1]!.dy = ch === "u" ? 1 : 0;
        cell = ".";
      } else if (ch === "y") {
        add("key");
        cell = ".";
      } else if (ch === "l") {
        add("lamp");
        cell = ".";
      } else if (ch === "E") {
        add("exit");
        cell = "e";
      } else if (ch === "b") {
        add("boulder");
        cell = ".";
      } else if (ch === "k") {
        add("cat");
        cell = ".";
      } else if (ch === "c") {
        add("crate");
        cell = "p";
      } else if (ch === "s") {
        add("berry");
        cell = "~";
      }
      cells.push(cell);
    });
  });
  bridge = new Uint8Array(mapW * mapH);
  say(level.hint, 7);
  playing = true;
  overlay.hidden = true;
  view.focus();
}

function say(text: string, seconds = 3): void {
  msg = text;
  msgT = seconds;
}

// ---------- Zapping ----------

function camera() {
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  return { dx, dy, plx: -dy * 0.66, ply: dx * 0.66 };
}

// Where a thing shows up on screen: x across, and how far away it is.
function project(o: Obj) {
  const { dx, dy, plx, ply } = camera();
  const sx = o.x - px;
  const sy = o.y - py;
  const inv = 1 / (plx * dy - dx * ply);
  const tx = inv * (dy * sx - dx * sy);
  const depth = inv * (-ply * sx + plx * sy);
  return { screenX: (W / 2) * (1 + tx / depth), depth };
}

function aimed(): Obj | undefined {
  let best: Obj | undefined;
  let bestDepth = Infinity;
  for (const o of objs) {
    if (o.kind === "exit") continue;
    if (o.kind === "berry" && o.big) continue;
    const { screenX, depth } = project(o);
    if (depth < 0.2 || depth > 9 || depth > zbuf[W / 2]! + 0.6) continue;
    const half = Math.max((o.size * H) / depth / 2, 7);
    if (Math.abs(screenX - W / 2) > half) continue;
    if (depth < bestDepth) {
      best = o;
      bestDepth = depth;
    }
  }
  return best;
}

const NAMES: Record<Kind, string> = {
  boulder: "boulder", cat: "cat", crate: "box", berry: "strawberry", exit: "exit", robot: "robot", key: "key", lamp: "lamp",
};

function zap(): void {
  if (!playing) return;
  beam = 0.2;
  beamMode = mode;
  const o = aimed();
  if (!o) {
    sound(220, 110, 0.15, "sawtooth", 0.03);
    return;
  }
  if (mode === "shrink") {
    if (!o.big) {
      say(`That ${NAMES[o.kind]} is already tiny!`);
      sound(300, 280, 0.1);
      return;
    }
    o.big = false;
    sound(900, 120, 0.45);
    if (o.kind === "cat") say("Aww, a tiny kitten! It wants to follow you.", 4);
    else if (o.kind === "robot") say("The robot is tiny now. It can't bonk you anymore!", 4);
    else if (o.kind === "key") say("The key is tiny! Walk over it to pick it up.", 4);
    else if (o.kind === "lamp") say("Lights out!");
    else say(`Zap! The ${NAMES[o.kind]} is tiny now.`);
    return;
  }
  if (o.big) {
    say(`That ${NAMES[o.kind]} can't get any bigger!`);
    sound(300, 280, 0.1);
    return;
  }
  if (o.kind === "robot") {
    if (Math.hypot(o.x - px, o.y - py) < 1.3 || cellAt(Math.floor(o.x), Math.floor(o.y)) === "m") {
      say("Too close! Back up before you make it big.");
      sound(300, 200, 0.15, "sawtooth", 0.04);
      return;
    }
  } else if (o.kind !== "berry") {
    // Big things fill their whole square, so make sure there's room.
    const cx = Math.floor(o.x);
    const cy = Math.floor(o.y);
    const ch = cellAt(cx, cy);
    const onYou = Math.abs(cx + 0.5 - px) < 0.5 + R && Math.abs(cy + 0.5 - py) < 0.5 + R;
    if ((ch !== "." && ch !== "p") || onYou) {
      say("No room to grow it here! Back up a little.");
      sound(300, 200, 0.15, "sawtooth", 0.04);
      return;
    }
    o.x = cx + 0.5;
    o.y = cy + 0.5;
  }
  o.big = true;
  sound(120, 900, 0.45);
  if (o.kind === "berry") say("A GIANT strawberry! Now it's a bridge.", 4);
  else if (o.kind === "cat") say("MEOW! The cat is giant again.");
  else if (o.kind === "robot") say("Uh oh. The robot is BIG again!");
  else if (o.kind === "key") say("That key is way too heavy to carry now.");
  else if (o.kind === "lamp") say("Lights on! Now you can see.", 4);
  else say(`Zap! The ${NAMES[o.kind]} is huge now.`);
}

function switchMode(): void {
  if (!playing) return;
  mode = mode === "shrink" ? "grow" : "shrink";
  sound(mode === "grow" ? 500 : 700, mode === "grow" ? 700 : 500, 0.08, "triangle", 0.08);
}

function shrinkSelf(): void {
  if (!playing) return;
  if (small) {
    if (cellAt(Math.floor(px), Math.floor(py)) === "m") {
      say("You can't grow inside a mouse hole! Crawl out first.");
      sound(300, 200, 0.15, "sawtooth", 0.04);
      return;
    }
    small = false;
    sound(150, 700, 0.4, "triangle", 0.1);
    say("Back to normal size!");
  } else {
    small = true;
    sound(700, 150, 0.4, "triangle", 0.1);
    say("Whoa, you're TINY now!");
  }
}

// ---------- Update ----------

// Robot guards walk back and forth. A big one bonks you back to the start.
function moveRobot(o: Obj, dt: number): void {
  const dx = o.dx ?? 0;
  const dy = o.dy ?? 0;
  const step = (o.big ? 1.6 : 1) * dt;
  const aheadX = Math.floor(o.x + dx * (step + 0.3));
  const aheadY = Math.floor(o.y + dy * (step + 0.3));
  const wall = blocked(aheadX, aheadY, "kitten") || (o.big && cellAt(aheadX, aheadY) === "m");
  if (wall) {
    o.dx = -dx;
    o.dy = -dy;
  } else {
    o.x += dx * step;
    o.y += dy * step;
  }
  if (o.big && o.size > 0.6 && bonkT <= 0 && Math.hypot(o.x - px, o.y - py) < 0.6) {
    bonkT = 1.2;
    px = startX;
    py = startY;
    say("BONK! The robot sent you back to the start.", 3);
    sound(200, 60, 0.4, "sawtooth", 0.1);
  }
}

function update(dt: number): void {
  time += dt;
  if (msgT > 0) msgT -= dt;
  if (bonkT > 0) bonkT -= dt;
  if (beam > 0) beam -= dt;
  if (!playing) return;

  const turn = (keys.has("ArrowLeft") ? -1 : 0) + (keys.has("ArrowRight") ? 1 : 0);
  ang += turn * 2.4 * dt;
  const fwd = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
  const side = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
  if (fwd || side) {
    const len = Math.hypot(fwd, side);
    const speed = (small ? 1.7 : 2.6) * dt;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const mx = ((c * fwd - s * side) / len) * speed;
    const my = ((s * fwd + c * side) / len) * speed;
    if (canStand(px + mx, py)) px += mx;
    if (canStand(px, py + my)) py += my;
    bob += dt * (small ? 14 : 9);
  }

  eye += ((small ? 0.13 : 0.5) - eye) * Math.min(1, dt * 6);

  for (const o of objs) {
    const target = SIZE[o.kind][o.big ? 1 : 0];
    o.size += (target - o.size) * Math.min(1, dt * 7);
    // Tiny kittens follow you around.
    if (o.kind === "cat" && !o.big) {
      const ddx = px - o.x;
      const ddy = py - o.y;
      const d = Math.hypot(ddx, ddy);
      if (d > 1) {
        const step = Math.min(d - 1, 2 * dt);
        const nx = o.x + (ddx / d) * step;
        const ny = o.y + (ddy / d) * step;
        if (!blocked(Math.floor(nx), Math.floor(o.y), "kitten")) o.x = nx;
        if (!blocked(Math.floor(o.x), Math.floor(ny), "kitten")) o.y = ny;
      }
    }
    if (o.kind === "robot") moveRobot(o, dt);
  }

  // Tiny keys get picked up when you walk over them.
  for (const o of objs) {
    if (o.kind === "key" && !o.big && o.size < 0.4 && Math.hypot(o.x - px, o.y - py) < 0.55) {
      objs = objs.filter((k) => k !== o);
      keysHeld++;
      say("You got the key! Now find the locked door.", 4);
      sound(800, 1600, 0.25, "triangle", 0.1);
      break;
    }
  }

  // Locked doors open when you walk up to them with a key.
  const cx = Math.floor(px);
  const cy = Math.floor(py);
  for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]] as const) {
    if (cellAt(nx, ny) !== "L" || Math.hypot(nx + 0.5 - px, ny + 0.5 - py) > 0.95) continue;
    if (keysHeld > 0) {
      keysHeld--;
      cells[ny * mapW + nx] = ".";
      say("Click! The key opened the lock.", 3);
      sound(600, 300, 0.3, "square", 0.08);
    } else if (msgT <= 0) {
      say("It's locked. You need a key!");
    }
  }

  const lamps = objs.filter((o) => o.kind === "lamp");
  darkNow = lamps.length > 0 && !lamps.some((o) => o.big && o.size > 0.5);

  bridge.fill(0);
  for (const o of objs) {
    if (o.kind === "berry" && o.big && o.size > 0.6) bridge[Math.floor(o.y) * mapW + Math.floor(o.x)] = 1;
  }

  if (!doorOpen) {
    const onButtons = objs.filter((o) => o.kind === "crate" && cellAt(Math.floor(o.x), Math.floor(o.y)) === "p");
    if (onButtons.length > 0 && onButtons.every((o) => o.big && o.size > 0.8)) {
      doorOpen = true;
      say("CLUNK! The heavy box pushed the button. The door opened!", 4);
      sound(80, 60, 0.5, "sawtooth", 0.08);
    }
  }

  if (cellAt(Math.floor(px), Math.floor(py)) === "e") winLevel();
}

// ---------- Drawing the 3D view ----------

function shade(c: number, s: number): number {
  const r = ((c & 255) * s) | 0;
  const g = (((c >> 8) & 255) * s) | 0;
  const b = (((c >> 16) & 255) * s) | 0;
  return 0xff000000 | (b << 16) | (g << 8) | r;
}

function fog(d: number): number {
  if (darkNow) return Math.max(0.02, Math.min(1, 1.1 / (1 + 0.8 * d * d)));
  return Math.max(0.16, Math.min(1, 1.4 / (1 + 0.35 * d)));
}

function render3d(): void {
  const { dx, dy, plx, ply } = camera();

  // Floor and ceiling, one row at a time.
  const r0x = dx - plx;
  const r0y = dy - ply;
  const r1x = dx + plx;
  const r1y = dy + ply;
  for (let y = 0; y < H; y++) {
    const isFloor = y >= HZ;
    const p = isFloor ? y - HZ + 0.5 : HZ - y - 0.5;
    const dist = ((isFloor ? eye : 1 - eye) * H) / p;
    const s = fog(dist);
    let fx = px + dist * r0x;
    let fy = py + dist * r0y;
    const sx = (dist * (r1x - r0x)) / W;
    const sy = (dist * (r1y - r0y)) / W;
    const row = y * W;
    for (let x = 0; x < W; x++) {
      const cx = Math.floor(fx);
      const cy = Math.floor(fy);
      const tx = ((fx - cx) * T) & 63;
      const ty = ((fy - cy) * T) & 63;
      let tex = ceilTex;
      if (isFloor) {
        const ch = cellAt(cx, cy);
        if (ch === "~") tex = bridge[cy * mapW + cx] ? berryFloorTex : pitTex;
        else if (ch === "p") tex = plateTex;
        else if (ch === "e") tex = exitFloorTex;
        else tex = floorTex;
      }
      buf[row + x] = shade(tex[ty * T + tx]!, s);
      fx += sx;
      fy += sy;
    }
  }

  // Walls: one ray per column.
  const mx0 = Math.floor(px);
  const my0 = Math.floor(py);
  for (let x = 0; x < W; x++) {
    const camX = (2 * x) / W - 1;
    const rdx = dx + plx * camX;
    const rdy = dy + ply * camX;
    let mapX = mx0;
    let mapY = my0;
    const ddx = Math.abs(1 / rdx);
    const ddy = Math.abs(1 / rdy);
    const stepX = rdx < 0 ? -1 : 1;
    const stepY = rdy < 0 ? -1 : 1;
    let sideX = rdx < 0 ? (px - mapX) * ddx : (mapX + 1 - px) * ddx;
    let sideY = rdy < 0 ? (py - mapY) * ddy : (mapY + 1 - py) * ddy;
    let side = 0;
    let ch = "#";
    for (let i = 0; i < 64; i++) {
      if (sideX < sideY) {
        sideX += ddx;
        mapX += stepX;
        side = 0;
      } else {
        sideY += ddy;
        mapY += stepY;
        side = 1;
      }
      ch = cellAt(mapX, mapY);
      if (!seeThrough(ch)) break;
    }
    const perp = Math.max(0.0001, side === 0 ? sideX - ddx : sideY - ddy);
    zbuf[x] = perp;
    let wallX = side === 0 ? py + perp * rdy : px + perp * rdx;
    wallX -= Math.floor(wallX);
    let tx = Math.floor(wallX * T);
    if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) tx = T - tx - 1;
    const tex = ch === "m" ? holeTex : ch === "D" ? doorTex : ch === "L" ? lockTex : wallTex;
    const lineH = H / perp;
    const top = HZ - (1 - eye) * lineH;
    const bottom = HZ + eye * lineH;
    const s = fog(perp) * (side ? 0.75 : 1);
    const y0 = Math.max(0, Math.ceil(top));
    const y1 = Math.min(H, Math.ceil(bottom));
    for (let y = y0; y < y1; y++) {
      const ty = Math.min(T - 1, Math.floor(((y - top) / (bottom - top)) * T));
      buf[y * W + x] = shade(tex[ty * T + tx]!, s);
    }
  }

  // Things, farthest first.
  const shown = objs
    .filter((o) => !(o.kind === "berry" && o.big && o.size > 0.6))
    .map((o) => ({ o, ...project(o) }))
    .filter((p) => p.depth > 0.1)
    .sort((a, b) => b.depth - a.depth);
  for (const { o, screenX, depth } of shown) {
    const tex = SPRITE_TEX[o.kind];
    let lift = 0;
    if (o.kind === "exit") lift = 0.1 + Math.sin(time * 2.5) * 0.05;
    if (o.kind === "cat" && !o.big) lift = Math.abs(Math.sin(time * 8)) * 0.04;
    if (o.kind === "robot") lift = Math.abs(Math.sin(time * 10)) * 0.02;
    if (o.kind === "berry") lift = -0.05; // sitting down in the pit
    const size = o.kind === "exit" ? o.size * (1 + Math.sin(time * 4) * 0.04) : o.size;
    const sh = (size * H) / depth;
    const bottom = HZ + ((eye - lift) * H) / depth;
    const top = bottom - sh;
    const left = screenX - sh / 2;
    const s = fog(depth);
    const x0 = Math.max(0, Math.floor(left));
    const x1 = Math.min(W, Math.ceil(left + sh));
    const y0 = Math.max(0, Math.floor(top));
    const y1 = Math.min(H, Math.ceil(bottom));
    for (let x = x0; x < x1; x++) {
      if (depth >= zbuf[x]!) continue;
      const tx = Math.min(T - 1, Math.floor(((x - left) / sh) * T));
      if (tx < 0) continue;
      for (let y = y0; y < y1; y++) {
        const ty = Math.min(T - 1, Math.floor(((y - top) / sh) * T));
        if (ty < 0) continue;
        const c = tex[ty * T + tx]!;
        if (c >>> 24 < 128) continue;
        buf[y * W + x] = o.kind === "exit" || o.kind === "lamp" ? c : shade(c, s);
      }
    }
  }

  lctx.putImageData(img, 0, 0);
}

// ---------- The ray gun and words on screen ----------

function drawGun(): void {
  const color = RAY_COLOR[mode];
  const walking = keys.has("KeyW") || keys.has("KeyS") || keys.has("KeyA") || keys.has("KeyD") || keys.has("ArrowUp") || keys.has("ArrowDown");
  const gx = DW - 150 + (walking ? Math.cos(bob) * 8 : 0);
  const gy = DH - 70 + (walking ? Math.abs(Math.sin(bob)) * 10 : 0) + (beam > 0 ? beam * 40 : 0);
  const rot = 0.42;
  const muzzleX = gx - Math.cos(rot) * 190;
  const muzzleY = gy - Math.sin(rot) * 190;

  if (beam > 0) {
    const a = Math.min(1, beam / 0.2);
    const beamColor = RAY_COLOR[beamMode];
    vctx.save();
    vctx.globalAlpha = a;
    vctx.lineCap = "round";
    vctx.strokeStyle = beamColor;
    vctx.shadowColor = beamColor;
    vctx.shadowBlur = 30;
    vctx.lineWidth = 18;
    vctx.beginPath();
    vctx.moveTo(muzzleX, muzzleY);
    vctx.lineTo(DW / 2, DH / 2);
    vctx.stroke();
    vctx.strokeStyle = "#fff";
    vctx.lineWidth = 5;
    vctx.stroke();
    vctx.beginPath();
    vctx.fillStyle = beamColor;
    vctx.arc(DW / 2, DH / 2, 22 * a + 6, 0, Math.PI * 2);
    vctx.fill();
    vctx.restore();
  }

  vctx.save();
  vctx.translate(gx, gy);
  vctx.rotate(rot);
  vctx.lineJoin = "round";
  vctx.strokeStyle = "#0c0a18";
  vctx.lineWidth = 5;
  // handle
  vctx.fillStyle = "#3d3a52";
  vctx.beginPath();
  vctx.moveTo(-10, 10);
  vctx.lineTo(30, 10);
  vctx.lineTo(48, 120);
  vctx.lineTo(10, 120);
  vctx.closePath();
  vctx.fill();
  vctx.stroke();
  // body
  vctx.fillStyle = "#cfd6e6";
  vctx.beginPath();
  vctx.roundRect(-120, -34, 170, 58, 22);
  vctx.fill();
  vctx.stroke();
  // glowing rings
  vctx.fillStyle = color;
  vctx.shadowColor = color;
  vctx.shadowBlur = 16;
  for (const rx of [-95, -70, -45]) {
    vctx.beginPath();
    vctx.roundRect(rx, -38, 12, 66, 5);
    vctx.fill();
  }
  vctx.shadowBlur = 0;
  // dish at the front
  vctx.fillStyle = "#8d96ad";
  vctx.beginPath();
  vctx.moveTo(-120, -20);
  vctx.lineTo(-170, -50);
  vctx.lineTo(-170, 40);
  vctx.lineTo(-120, 10);
  vctx.closePath();
  vctx.fill();
  vctx.stroke();
  // tip
  vctx.fillStyle = color;
  vctx.shadowColor = color;
  vctx.shadowBlur = 24;
  vctx.beginPath();
  vctx.arc(-182, -5, 13 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
  vctx.fill();
  vctx.restore();
}

function drawHud(): void {
  const color = RAY_COLOR[mode];
  // crosshair
  vctx.strokeStyle = color;
  vctx.lineWidth = 3;
  vctx.beginPath();
  vctx.arc(DW / 2, DH / 2, 12, 0, Math.PI * 2);
  vctx.moveTo(DW / 2 - 24, DH / 2);
  vctx.lineTo(DW / 2 - 16, DH / 2);
  vctx.moveTo(DW / 2 + 16, DH / 2);
  vctx.lineTo(DW / 2 + 24, DH / 2);
  vctx.moveTo(DW / 2, DH / 2 - 24);
  vctx.lineTo(DW / 2, DH / 2 - 16);
  vctx.moveTo(DW / 2, DH / 2 + 16);
  vctx.lineTo(DW / 2, DH / 2 + 24);
  vctx.stroke();

  vctx.font = "bold 22px system-ui, sans-serif";
  vctx.textBaseline = "top";
  pill(`Level ${levelIndex + 1}: ${LEVELS[levelIndex]!.name}`, 16, 16, "#efeaff", "left");
  pill(mode === "shrink" ? "SHRINK RAY  (Q to switch)" : "GROW RAY  (Q to switch)", 16, DH - 52, color, "left");
  if (small) pill("You are TINY  (F to grow)", 16, DH - 96, "#ffd85a", "left");
  if (keysHeld > 0) pill(`🔑 Key x${keysHeld}`, DW - 16, DH - 52, "#ffcc1a", "right");
  if (bonkT > 0) {
    vctx.fillStyle = `rgba(255, 40, 60, ${Math.min(0.5, bonkT * 0.4)})`;
    vctx.fillRect(0, 0, DW, DH);
  }

  if (msgT > 0 && msg) {
    vctx.save();
    vctx.globalAlpha = Math.min(1, msgT * 2);
    vctx.font = "bold 24px system-ui, sans-serif";
    const w = Math.min(DW - 80, vctx.measureText(msg).width + 40);
    vctx.fillStyle = "#0c0a18cc";
    vctx.beginPath();
    vctx.roundRect(DW / 2 - w / 2, 70, w, 46, 12);
    vctx.fill();
    vctx.fillStyle = "#fff";
    vctx.textAlign = "center";
    vctx.fillText(msg, DW / 2, 81, DW - 100);
    vctx.restore();
  }
}

function pill(text: string, x: number, y: number, color: string, align: "left" | "right"): void {
  const w = vctx.measureText(text).width + 24;
  const left = align === "left" ? x : x - w;
  vctx.fillStyle = "#0c0a18bb";
  vctx.beginPath();
  vctx.roundRect(left, y, w, 36, 10);
  vctx.fill();
  vctx.fillStyle = color;
  vctx.textAlign = "left";
  vctx.fillText(text, left + 12, y + 7);
}

function draw(): void {
  if (mapW === 0) return;
  render3d();
  vctx.imageSmoothingEnabled = false;
  vctx.drawImage(low, 0, 0, DW, DH);
  if (!playing) return;
  drawGun();
  drawHud();
}

// ---------- Menus ----------

function unlocked(): number {
  const n = Number(localStorage.getItem(SAVE_KEY));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, LEVELS.length) : 1;
}

function button(text: string, onClick: () => void, disabled = false): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.disabled = disabled;
  b.addEventListener("click", () => {
    sound(500, 800, 0.08, "triangle", 0.06);
    onClick();
  });
  return b;
}

function showMenu(): void {
  playing = false;
  document.exitPointerLock?.();
  overlay.replaceChildren();
  const h1 = document.createElement("h1");
  h1.textContent = "SHRINK RAY";
  const p = document.createElement("p");
  p.textContent = "Zap things to make them tiny. Zap them again to make them HUGE. Shrink yourself to sneak through mouse holes. Find the glowing exit!";
  const levels = document.createElement("div");
  levels.className = "levels";
  const open = unlocked();
  LEVELS.forEach((level, i) => {
    const b = button(i < open ? `${i + 1}. ${level.name}` : `${i + 1}. 🔒`, () => loadLevel(i), i >= open);
    levels.append(b);
  });
  overlay.append(h1, p, levels);
  overlay.hidden = false;
  (levels.querySelector("button:not(:disabled):last-of-type") as HTMLButtonElement | null)?.focus();
}

function winLevel(): void {
  playing = false;
  document.exitPointerLock?.();
  sound(400, 1200, 0.5, "triangle", 0.1);
  const next = levelIndex + 1;
  // Not capped at the level count, so levels added later unlock in order.
  const saved = Number(localStorage.getItem(SAVE_KEY)) || 1;
  localStorage.setItem(SAVE_KEY, String(Math.max(saved, next + 1)));
  overlay.replaceChildren();
  const h2 = document.createElement("h2");
  const p = document.createElement("p");
  const row = document.createElement("div");
  row.className = "levels";
  if (next < LEVELS.length) {
    h2.textContent = `Level ${levelIndex + 1} cleared!`;
    p.textContent = `Next up: ${LEVELS[next]!.name}`;
    row.append(button("Next level →", () => loadLevel(next)), button("All levels", showMenu));
  } else {
    h2.textContent = "You beat SHRINK RAY! 🎉";
    p.textContent = "Every boulder shrunk, every strawberry grown, every kitten adopted.";
    row.append(button("All levels", showMenu));
  }
  overlay.append(h2, p, row);
  overlay.hidden = false;
  row.querySelector("button")?.focus();
}

// ---------- Controls ----------

const GAME_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);

addEventListener("keydown", (e) => {
  if (!playing) return;
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === "Space") zap();
  if (e.code === "KeyQ") switchMode();
  if (e.code === "KeyF") shrinkSelf();
  if (e.code === "KeyR") loadLevel(levelIndex);
  if (e.code === "Escape") showMenu();
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());

view.addEventListener("contextmenu", (e) => e.preventDefault());
view.addEventListener("mousedown", (e) => {
  if (!playing) return;
  view.focus();
  if (document.pointerLockElement !== view) {
    try {
      void Promise.resolve(view.requestPointerLock()).catch(() => {});
    } catch {
      // the mouse just won't steer; arrow keys still work
    }
  }
  if (e.button === 2) switchMode();
  else if (e.button === 0) zap();
});
document.addEventListener("mousemove", (e) => {
  if (playing && document.pointerLockElement === view) ang += e.movementX * 0.0025;
});

// ---------- Go! ----------

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

loadLevel(0);
showMenu();
requestAnimationFrame(frame);
