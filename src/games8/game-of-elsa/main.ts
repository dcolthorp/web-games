import avatar from "./eleven-avatar.svg?raw";
import { markFound } from "../../shared/bigGames";

markFound("game-of-elsa");

import { drawDinerTile, drawBenny } from "./diner";
import { act, chapters, newChapter } from "./escape";

const main = document.querySelector("main")!;
const intro = document.querySelector("section")!;
const play = document.querySelector("article")!;
const start = document.querySelector<HTMLButtonElement>("#start")!;
const medals = document.querySelector<HTMLButtonElement>("#medals")!;
const dialog = document.querySelector("dialog")!;
medals.onclick = () => dialog.showModal();

function award(id: string, earned: boolean) {
  const card = document.getElementById(id)!;
  const key = "game-of-elsa-medal-" + id;
  let unlocked = card.classList.contains("earned");
  try {
    unlocked ||= localStorage.getItem(key) === "true";
    if (earned) localStorage.setItem(key, "true");
  } catch {
    // Keep medals for this session when storage is unavailable.
  }
  card.classList.toggle("earned", earned || unlocked);
  card.querySelector("span")!.textContent = earned ? "Earned this run" : unlocked ? "Already earned" : "Locked";
}
const canvas = document.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;
const portrait = document.querySelector("img")!;
const blink = new Image();
const blinkingFace = avatar.replace('id="open"', 'id="open" display="none"')
  .replace('id="closed" display="none"', 'id="closed"');
blink.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(blinkingFace);
let index = 0;
let game = newChapter(index);
let waiting = false;

function circle(x: number, y: number, radius: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

const board = document.createElement("canvas");
board.width = canvas.width;
board.height = canvas.height;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let from = game.position;
let previousPeople: number[] = [];
let movedAt = -Infinity;
let powerAt = -Infinity;

function drawBoard() {
  const ctx = board.getContext("2d")!;
  const forest = index > 0 && !game.diner;
  ctx.fillStyle = forest ? "#132734" : "#192032";
  ctx.fillRect(0, 0, 910, 560);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  game.tiles.forEach((tile, i) => {
    ctx.save();
    ctx.translate(i % 13 * 70 + 35, Math.floor(i / 13) * 70 + 35);
    ctx.fillStyle = forest ? "#32504f" : "#35405b";
    ctx.fillRect(-34, -34, 68, 68);
    if (game.diner) drawDinerTile(ctx, i, tile);
    if (game.diner && tile !== "G") {
      ctx.restore();
      return;
    }
    if (tile === "#" && forest) {
      ctx.fillStyle = "#10232d";
      ctx.fillRect(-35, -35, 70, 70);
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = ["#275254", "#1d4146", "#14343b"][j]!;
        const w = 17 + j * 6;
        ctx.beginPath();
        ctx.moveTo(0, -34 + j * 13);
        ctx.lineTo(w, j * 13);
        ctx.lineTo(-w, j * 13);
        ctx.fill();
      }
    } else if (tile === "#") {
      ctx.fillStyle = "#121827";
      ctx.fillRect(-35, -35, 70, 70);
      ctx.fillStyle = "#252c40";
      ctx.fillRect(-32, -32, 64, 55);
      ctx.fillStyle = i % 5 === 0 ? "#ff6672" : "#45516c";
      ctx.fillRect(-28, -29, 56, 3);
      for (const y of [-11,-4,3]) ctx.fillRect(-14, y, 28, 3);
    } else if (tile === "W") {
      ctx.fillStyle = "#ab552a";
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffcd65";
      ctx.beginPath();
      ctx.arc(0, -2, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#cd7731";
      for (const x of [-12,-4,4,12]) for (const y of [-12,-4,4,12]) {
        if (Math.hypot(x, y) < 16) ctx.fillRect(x - 3, y - 5, 6, 6);
      }
    } else if (tile === "G") {
      ctx.fillStyle = "#111524";
      ctx.fillRect(-32, -32, 64, 64);
      for (let x = -26; x <= 26; x += 13) {
        ctx.fillStyle = "#8490ac";
        ctx.fillRect(x - 3, -32, 6, 64);
        ctx.fillStyle = "#ffd364";
        ctx.fill(new Path2D(`M${x-6} 9 l6 -18 h8 l-6 18Z`));
      }
    } else if (tile === "E") {
      ctx.shadowBlur = 22;
      ctx.shadowColor = ctx.fillStyle = "#67ffbe";
      ctx.font = "bold 20px monospace";
      ctx.fillText("EXIT", 0, 0);
    }
    ctx.restore();
  });
}

function animate(now: number) {
  if (play.hidden) return;
  ctx.drawImage(board, 0, 0);
  const still = reducedMotion.matches || game.status === "fainted";
  const step = still ? 1 : Math.min(1, Math.max(0, (now - movedAt) / 140));
  game.people.forEach((cell, i) => {
    const old = previousPeople[i] ?? cell;
    const px = (old % 13 * (1 - step) + cell % 13 * step) * 70 + 35;
    const py = (Math.floor(old / 13) * (1 - step) + Math.floor(cell / 13) * step) * 70 + 35;
    drawBenny(ctx, px, py, game.frozen > 0, still ? 0 : now);
  });
  const power = still ? 1 : Math.min(1, Math.max(0, (now - powerAt) / 650));
  const lift = still ? 0 : Math.sin(now / 380) * 2 + Math.sin(step * Math.PI) * 6 + Math.sin(power * Math.PI) * 9;
  const dx = game.position % 13 - from % 13;
  const dy = Math.floor(game.position / 13) - Math.floor(from / 13);
  const x = (from % 13 + dx * step) * 70 + 35;
  const y = (Math.floor(from / 13) + dy * step) * 70 + 35;
  ctx.save();
  ctx.translate(x, y);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#05082288";
  ctx.beginPath();
  ctx.ellipse(0, 29, 22 - lift / 2, 5, 0, 0, 2 * Math.PI);
  ctx.fill();
  if (power < 1) {
    ctx.beginPath();
    ctx.arc(0, 0, 30 + power * 68, 0, 2 * Math.PI);
    ctx.strokeStyle = `rgba(255, 105, 147, ${1 - power})`;
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ctx.translate(0, -lift);
  ctx.rotate(dx * Math.sin(step * Math.PI) * .16);
  ctx.shadowColor = "#ff407f";
  ctx.shadowBlur = power < 1 ? 22 : 6;
  if (game.status === "fainted") ctx.rotate(-Math.PI / 2);
  circle(0, 0, 30, "#ff7081");
  ctx.shadowBlur = 0;
  circle(0, 0, 26, "#180e1a");
  ctx.save();
  ctx.clip();
  const eyesClosed = game.status === "fainted" || (!still && (power < .45 || now % 3700 < 135));
  const face = eyesClosed && blink.naturalWidth ? blink : portrait;
  if (face.naturalWidth) ctx.drawImage(face, -26, -26, 52, 52);
  ctx.restore();
  circle(20, 20, 12, "#b51937");
  ctx.fillStyle = "white";
  ctx.font = "bold 14px monospace";
  ctx.fillText("11", 20, 21);
  ctx.restore();
  requestAnimationFrame(animate);
}

function draw() {
  drawBoard();
  const bar = document.querySelector<HTMLElement>(".meter span")!;
  bar.style.width = game.stamina + "%";
  bar.style.background = game.stamina <= 30 ? "#ff566d" : "#79f3cb";
  document.querySelector("output")!.textContent = "Stamina " + game.stamina;
  document.querySelector("#notice")!.textContent = game.message;
}


start.onclick = () => {
  index = 0;
  intro.hidden = true;
  play.hidden = false;
  main.classList.add("play");
  begin();
  requestAnimationFrame(animate);
};

function begin(stamina = 100, eggos = 0) {
  waiting = false;
  game = newChapter(index, stamina, eggos);
  canvas.setAttribute("aria-label", game.diner ? "Benny's Burger's. Avoid Benny. Enter the kitchen through the door below it and collect the fries in the top right." : "Move Eleven to the green exit.");
  previousPeople = [];
  const powerButton = document.querySelector<HTMLButtonElement>('[data-key="Space"]')!;
  powerButton.firstChild!.textContent = game.diner ? "Freeze" : "Lift gate";
  document.querySelector("footer")!.textContent = game.diner
    ? "Benny moves every two steps · Freeze him for six steps to slip past"
    : "Arrows or WASD to walk for free · Only powers use stamina · Waffles +35";
  from = game.position;
  movedAt = powerAt = -Infinity;
  document.querySelector("h2")!.textContent = `${index + 1} / ${chapters.length} · ${chapters[index]!.name}`;
  draw();
}

function input(key: string) {
  if (play.hidden || waiting) return;
  const previous = game.position;
  const stamina = game.stamina;
  const people = [...game.people];
  act(game, key);
  if (game.position !== previous) {
    previousPeople = people;
    from = previous;
    movedAt = performance.now();
  }
  if (key === "Space" && stamina > game.stamina) powerAt = performance.now();
  if (game.status === "escaped") game.message = game.diner ? "You got the fries!" : "You made it through!";
  draw();
  if (game.status === "playing") return;
  waiting = true;
  window.setTimeout(() => {
    if (game.status === "fainted" || game.status === "caught") {
      begin(100, game.eggos);
      return;
    }
    if (++index < chapters.length) {
      begin(game.stamina, game.eggos);
      return;
    }
    play.hidden = true;
    intro.hidden = false;
    main.classList.remove("play");
    document.querySelector("#story")!.textContent = "You made it! Your friends slide over to make room in the booth. The fries are hot, salty, and all yours.";
    award("no-eggos", game.eggos === 0);
    award("perfectionist", game.stamina === 100);
    document.querySelector("#run")!.textContent = `Eggos eaten · ${game.eggos}   |   Final stamina · ${game.stamina}`;
    medals.hidden = false;
    start.textContent = "Play again";
    start.focus();
  }, 1800);
}

window.addEventListener("keydown", event => {
  if (play.hidden || !/^(Arrow(Left|Right|Up|Down)|Key[WASDR]|Space)$/.test(event.code)) return;
  event.preventDefault();
  if (!event.repeat) input(event.code);
});
document.querySelectorAll<HTMLButtonElement>("[data-key]").forEach(button => {
  button.onclick = () => input(button.dataset["key"]!);
});
