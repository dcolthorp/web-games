import { drawRide, drawSchoolRoad } from "./ride";
import blondeUrl from "./blonde.svg";
import { drawFriends, faces } from "./friends";
import { drawRoom, drawSeated } from "./fort";
import { checkpoint, freshProgress, readProgress, type Checkpoint } from "./progress";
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
const dialog = document.querySelector<HTMLDialogElement>("#awards")!;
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
const originalUrl = portrait.src;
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

faces.onload = () => {
  if (index === 4) drawBoard();
};

function drawBoard() {
  const ctx = board.getContext("2d")!;
  const forest = index > 0 && !game.diner;
  ctx.fillStyle = forest ? "#132734" : "#192032";
  ctx.fillRect(0, 0, 910, 560);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (index === 6) return drawSchoolRoad(ctx, game.tiles);
  const fort = game.tiles.indexOf("T");
  if (fort >= 0) return drawRoom(ctx, fort);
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
  if (index === 4) drawFriends(ctx, game.tiles.indexOf("E"), game.status === "escaped");
}

function animate(now: number) {
  if (play.hidden) return;
  ctx.drawImage(board, 0, 0);
  const still = reducedMotion.matches || game.status === "fainted";
  const step = still ? 1 : Math.min(1, Math.max(0, (now - movedAt) / 140));
  if (index === 6) {
    drawRide(ctx, from, game.position, step, portrait);
    requestAnimationFrame(animate);
    return;
  }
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
  if (game.tiles[game.position] === "T" && step === 1) {
    drawSeated(ctx, portrait);
    ctx.restore();
    requestAnimationFrame(animate);
    return;
  }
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


const levels = document.querySelector<HTMLButtonElement>("#levels")!;
const selector = document.querySelector<HTMLDialogElement>("#selector")!;
const choices = document.querySelector<HTMLElement>("#choices")!;
const saveError = document.querySelector<HTMLElement>("#save-error")!;
const saveKey = "game-of-elsa-progress-v1";
let progress = freshProgress();
let slot: "run" | "replay" = "run";
try {
  const legacy = ["no-eggos", "perfectionist"].some(id => localStorage.getItem("game-of-elsa-medal-" + id) === "true");
  progress = readProgress(localStorage.getItem(saveKey), legacy);
} catch {
  saveError.hidden = false;
}

function save() {
  const next = slot === "replay" && game.status === "escaped" ? null : checkpoint(index, game);
  progress[slot] = next;
  progress.highest = Math.max(progress.highest, next?.index ?? index);
  progress.last = next ? slot : progress.run ? "run" : progress.replay ? "replay" : "run";
  if (!next && slot === "run") {
    progress.completed = true;
    award("no-eggos", !progress.partialRun && game.eggos === 0);
    award("perfectionist", !progress.partialRun && game.stamina === 100);
    delete progress.partialRun;
  }
  try {
    localStorage.setItem(saveKey, JSON.stringify(progress));
  } catch {
    saveError.hidden = false;
  }
  return next;
}

function showStart() {
  const current = progress[progress.last];
  start.textContent = current ? `Continue · Level ${current.index + 1}` : progress.completed ? "Play again" : "Run away →";
  medals.hidden = !progress.completed;
}
showStart();
if (progress.completed) {
  award("no-eggos", false);
  award("perfectionist", false);
}

function launch(mode: "run" | "replay", state: Checkpoint) {
  selector.close();
  levels.blur();
  slot = mode;
  if (play.hidden) requestAnimationFrame(animate);
  intro.hidden = true;
  play.hidden = false;
  main.classList.add("play");
  begin(state);
  save();
}

start.onclick = () => launch(progress.last, progress[progress.last] ?? { index: 0, game: newChapter(0) });
levels.onclick = () => {
  choices.replaceChildren();
  chapters.slice(0, progress.highest + 1).forEach((chapter, i) => {
    const button = document.createElement("button");
    const mode = progress.run?.index === i ? "run" : progress.replay?.index === i ? "replay" : i === 0 && !progress.run ? "run" : "replay";
    const saved = progress[mode]?.index === i ? progress[mode] : null;
    const label = saved ? "Resume" : mode === "run" ? "Start" : "Replay";
    button.textContent = `${i + 1}. ${chapter.name} · ${label}`;
    button.onclick = () => launch(mode, saved ?? { index: i, game: newChapter(i) });
    choices.append(button);
  });
  selector.showModal();
};

function begin(state: Checkpoint) {
  index = state.index;
  game = state.game;
  waiting = false;
  levels.disabled = false;
  const ride = index === 6;
  portrait.src = ride ? blondeUrl : originalUrl;
  const room = game.tiles.includes("T");
  canvas.setAttribute("aria-label", ride || room || index === 4 ? chapters[index]!.story : game.diner ? "Benny's Burger's. Avoid Benny. Enter the kitchen through the door below it and collect the fries in the top right." : "Move Eleven to the green exit.");
  previousPeople = [];
  const powerButton = document.querySelector<HTMLButtonElement>('[data-key="Space"]')!;
  powerButton.querySelector("small")!.textContent = room ? "Space" : "Space · −30";
  powerButton.hidden = ride || index === 4;
  powerButton.firstChild!.textContent = room ? "Next" : game.diner ? "Freeze" : "Lift gate";
  document.querySelector("footer")!.textContent = ride ? "Steer Mike and Eleven · Right to pedal · Up and down to change lanes" : index === 4 ? "Follow the path to your friends on the porch" : room ? "Walk into the fort to sit · Move to stand · Finish while seated" : game.diner
    ? "Benny moves every two steps · Freeze him for six steps to slip past"
    : "Arrows or WASD to walk for free · Only powers use stamina · Waffles +35";
  from = game.position;
  movedAt = powerAt = -Infinity;
  play.querySelector("h2")!.textContent = `${index + 1} / ${chapters.length} · ${chapters[index]!.name}`;
  draw();
}

function input(key: string) {
  if (play.hidden || waiting || selector.open) return;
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
  if (game.status === "escaped") game.message = index === 6 ? "All four of you made it to school!" : index === 4 ? "Your friends wave you inside!" : game.tiles.includes("T") ? "You’re safe in the pillow fort." : game.diner ? "You got the fries!" : "You made it through!";
  draw();
  const next = save();
  if (game.status === "playing") return;
  waiting = true;
  levels.disabled = true;
  window.setTimeout(() => {
    levels.disabled = false;
    if (next) {
      begin(next);
      return;
    }
    play.hidden = true;
    intro.hidden = false;
    main.classList.remove("play");
    document.querySelector("#story")!.textContent = slot === "replay"
      ? "Replay complete. Choose a level or continue your main run."
      : "You and your friends park your bikes just as the school bell rings.";
    if (slot === "run") document.querySelector("#run")!.textContent = `Eggos eaten · ${game.eggos}   |   Final stamina · ${game.stamina}`;
    showStart();
    start.focus();
  }, 1800);
}

window.addEventListener("keydown", event => {
  if (play.hidden || selector.open || (event.target === levels && event.code === "Space") || !/^(Arrow(Left|Right|Up|Down)|Key[WASDR]|Space)$/.test(event.code)) return;
  event.preventDefault();
  if (!event.repeat) input(event.code);
});
document.querySelectorAll<HTMLButtonElement>("[data-key]").forEach(button => {
  button.onclick = () => input(button.dataset["key"]!);
});
