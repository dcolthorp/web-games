import { installForceRefreshHotkey } from "../shared/forceRefreshHotkey";
import { installOofShortcut } from "../shared/oofShortcut";

installForceRefreshHotkey();
installOofShortcut();

const canvas = document.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;
const score = document.querySelector<HTMLElement>("#score")!;
const restart = document.querySelector<HTMLButtonElement>("#restart")!;
const floor = document.querySelector<HTMLButtonElement>(".trap-floor")!;
const oracle = document.querySelector<HTMLButtonElement>("#oracle")!;
const fortune = document.querySelector<HTMLElement>("#fortune")!;
const clue = "Ask again after eight shots.";
const answers = ["Absolutely. What could go wrong?", clue, "The floor is lying.", "Outlook slightly sideways."];
let answer = 0;
oracle.onclick = () => {
  if (shots >= 8 && fortune.textContent === clue) {
    window.location.assign("./game-of-elsa/index.html");
    return;
  }
  fortune.textContent = answers[answer++ % answers.length]!;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    oracle.animate([{ transform: "rotate(18deg)" }, { transform: "rotate(378deg)" }], 500);
  }
};

type Point = { x: number; y: number };
const ball = { x: 104, y: 180 };
const pocket = { x: 855, y: 180 };
const pegs: Point[] = [];
const radius = 22;
let round = 1;
let shots = 0;
let angle = 0;
let speed = 0;
let tilted = false;
let won = false;

function setup(): void {
  speed = 0;
  ball.x = 104;
  ball.y = 180;
  pocket.y = [180, 72, 290, 112, 245, 68, 285, 180][round - 1]!;
  angle = Math.atan2(pocket.y - ball.y, pocket.x - ball.x);
  pegs.length = 0;
  const rows = [92, 270, 180, 80, 260, 185, 95, 270];
  for (let i = 0; i < round; i++) {
    pegs.push({ x: 260 + Math.floor(i / 2) * 155, y: rows[i]! });
  }
  render();
}

function circle(x: number, y: number, r: number, color: string | CanvasGradient): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

const felt = ctx.createRadialGradient(480, 155, 20, 480, 155, 550);
felt.addColorStop(0, "#11966e");
felt.addColorStop(1, "#02544e");

function render(): void {
  const status = (won ? "All 8 cleared!" : "Round " + round + " / 8") + "  •  " + shots + (shots === 1 ? " shot" : " shots");
  if (score.textContent !== status) score.textContent = status;
  ctx.fillStyle = felt;
  ctx.fillRect(0, 0, 960, 360);
  ctx.strokeStyle = "#6efcd955";
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 936, 336);
  ctx.textAlign = "center";
  ctx.font = "bold 210px Arial";
  ctx.fillStyle = "#002e321f";
  ctx.fillText("8", 480, 255);
  for (let i = 1; i < 8; i++) {
    for (const y of [12, 348]) circle(i * 120, y, 4, "#b8fadd");
  }
  circle(pocket.x, pocket.y, 42, "#ffce55");
  circle(pocket.x, pocket.y, 35, "#09101d");
  for (const peg of pegs) {
    circle(peg.x, peg.y + 6, 29, "#09312f");
    circle(peg.x, peg.y, 29, "#ffb18d");
    circle(peg.x, peg.y, 24, "#e44954");
    circle(peg.x - 7, peg.y - 8, 7, "#ff9487");
  }
  if (won) {
    ctx.fillStyle = "#fff8dc";
    ctx.font = "64px Impact, sans-serif";
    ctx.fillText("TABLE CLEARED!", 480, 198);
    return;
  }
  if (!speed) {
    ctx.setLineDash([7, 11]);
    ctx.strokeStyle = "#fff8dcbb";
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y);
    ctx.lineTo(ball.x + Math.cos(angle) * 190, ball.y + Math.sin(angle) * 190);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  circle(ball.x, ball.y + 5, radius, "#003332");
  circle(ball.x, ball.y, radius, "#10101d");
  circle(ball.x, ball.y, 13, "#fff8dc");
  ctx.font = "bold 22px Arial";
  ctx.fillStyle = "#111124";
  ctx.fillText("8", ball.x, ball.y + 8);
}

// Short substeps keep a fast ball from jumping through a bumper.
function step(dt: number): void {
  let vx = Math.cos(angle) * speed;
  let vy = Math.sin(angle) * speed + (tilted ? 260 * dt : 0);
  ball.x += vx * dt;
  ball.y += vy * dt;
  if (ball.x < radius || ball.x > 960 - radius) {
    ball.x = Math.max(radius, Math.min(960 - radius, ball.x));
    vx *= -.92;
  }
  if (ball.y < radius || ball.y > 360 - radius) {
    ball.y = Math.max(radius, Math.min(360 - radius, ball.y));
    vy *= -.92;
  }
  for (const peg of pegs) {
    const dx = ball.x - peg.x;
    const dy = ball.y - peg.y;
    const distance = Math.hypot(dx, dy);
    if (distance >= radius + 29) continue;
    const nx = dx / distance;
    const ny = dy / distance;
    ball.x = peg.x + nx * (radius + 29);
    ball.y = peg.y + ny * (radius + 29);
    const normal = vx * nx + vy * ny;
    if (normal < 0) {
      vx -= 2 * normal * nx;
      vy -= 2 * normal * ny;
    }
  }
  angle = Math.atan2(vy, vx);
  speed = Math.max(0, Math.hypot(vx, vy) - 370 * dt);
  if (Math.hypot(ball.x - pocket.x, ball.y - pocket.y) < 33) {
    speed = 0;
    if (round === 8) {
      won = true;
      restart.textContent = "Play again";
    } else {
      round++;
      setup();
    }
  }
}

let frameId = 0;
let previous = 0;
function frame(now: number): void {
  let remaining = Math.min(.05, (now - previous) / 1000);
  previous = now;
  while (remaining > 0 && speed > 0) {
    const dt = Math.min(remaining, 1 / 180);
    step(dt);
    remaining -= dt;
  }
  render();
  if (speed) frameId = requestAnimationFrame(frame);
}

function shoot(): void {
  if (speed || won) return;
  shots++;
  if (shots === 8) {
    const link = document.createElement("a");
    link.href = "./game-of-elsa/index.html";
    link.textContent = clue;
    fortune.replaceChildren(link);
    oracle.classList.add("ready");
  }
  speed = 810;
  previous = performance.now();
  frameId = requestAnimationFrame(frame);
}

function aim(event: MouseEvent): void {
  if (speed || won) return;
  angle = Math.atan2(event.offsetY * 360 / canvas.clientHeight - ball.y, event.offsetX * 960 / canvas.clientWidth - ball.x);
  render();
}
canvas.onpointermove = aim;
canvas.onclick = event => {
  aim(event);
  shoot();
};
canvas.onkeydown = event => {
  if (!["ArrowLeft", "ArrowRight", "Space"].includes(event.code)) return;
  event.preventDefault();
  if (event.code === "Space") {
    if (!event.repeat) shoot();
  } else if (!speed && !won) {
    angle += event.code === "ArrowLeft" ? -.025 : .025;
    render();
  }
};
floor.onclick = () => {
  tilted = !tilted;
  floor.setAttribute("aria-pressed", String(tilted));
  floor.textContent = tilted ? "Gravity on! Tap to level the floor" : "Do not tilt the floor";
  canvas.style.transform = tilted ? "rotate(1deg)" : "";
};
restart.onclick = () => {
  cancelAnimationFrame(frameId);
  if (tilted) floor.click();
  shots = 0;
  oracle.classList.remove("ready");
  fortune.textContent = "Ask the 8 ball if you can trust the floor.";
  answer = 0;
  round = 1;
  won = false;
  restart.textContent = "Restart";
  setup();
};
setup();
