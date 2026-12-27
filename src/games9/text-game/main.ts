import { installForceRefreshHotkey } from "../../shared/forceRefreshHotkey";
import { installOofShortcut } from "../../shared/oofShortcut";
import { chats, people, PHOBOS, type Chat, type PersonId, type Reply } from "./people";
import { dash, drawDash, leaveDash, pauseDash, pressDash, recording, startDash, stillWins, updateDash, watchDash, type Tape } from "./dash";
import { LEVELS, type LevelName } from "./level";
import { backMaker, dragMaker, drawMaker, dropMaker, loadMine, maker, myLevels, nudge, openMaker, pressMaker, showcase, swipeMaker, twoFingers, updateMaker } from "./maker";
import phobosPicture from "./phobos-92.png";

installOofShortcut();
installForceRefreshHotkey();

// The big rule of this game: EVERYTHING is text, drawn with glyph(). No boxes,
// no circles, no lines, no images. The one exception is the Phobos 92 emoji.

const canvas = document.querySelector<HTMLCanvasElement>("#view")!;
const ctx = canvas.getContext("2d")!;
const heard = document.querySelector<HTMLElement>("#heard")!;

const FONT = "Menlo, Consolas, 'DejaVu Sans Mono', monospace";
const SKY = "#10131f";
const HEIGHT = 560;
const GROUND = 430;
const WORLD = 2600;
let width = 960;
let scale = 1;

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  // Always at least 380 wide, so the phone fits on a real phone.
  scale = Math.min(window.innerHeight / HEIGHT, window.innerWidth / 380);
  width = window.innerWidth / scale;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  // On tall screens the extra room goes on top, as sky.
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, (window.innerHeight - HEIGHT * scale) * dpr);
}
window.addEventListener("resize", resize);
resize();

function glyph(text: string, x: number, y: number, size: number, color: string, turn = 0, align: CanvasTextAlign = "center", font = FONT): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.font = `700 ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

const phobos = new Image();
phobos.src = phobosPicture;

// Just the face, as a square, like an emoji. x and y are the middle.
function drawPhobos(x: number, y: number, size: number): void {
  if (!phobos.complete || !phobos.naturalWidth) return;
  const unit = phobos.naturalWidth / 335;
  ctx.drawImage(phobos, 40 * unit, 62 * unit, 270 * unit, 270 * unit, x - size / 2, y - size / 2, size, size);
}

const readable = (text: string): string => text.replaceAll(PHOBOS, "(Phobos 92 face)");

// ---------- People ----------

type Trick = "none" | "dance";

interface Person {
  sad: boolean;
  name: string;
  hat: string;
  home: number;
  air: boolean;
  x: number;
  y: number;
  vy: number;
  facing: 1 | -1;
  walk: number;
  walking: boolean;
  color: string;
  trick: Trick;
  trickTime: number;
}

function person(name: string, color: string, hat: string, home: number): Person {
  return { name, color, hat, home, sad: false, air: false, x: home, y: 0, vy: 0, facing: 1, walk: 0, walking: false, trick: "none", trickTime: 0 };
}

const you = person("you", "#ffffff", "", 420);
const cast = Object.fromEntries(
  Object.entries(people).map(([id, look]) => [id, person(look.name, look.color, look.hat, look.home)])
) as Record<PersonId, Person>;
// xaM isn't one of these, because you never see xaM in person.
const everybody = (Object.keys(people) as PersonId[]).filter((id) => !("unseen" in people[id])).map((id) => cast[id]);

// A limb is one letter that swings from its top end, like a real arm or leg.
function limb(letter: string, x: number, y: number, size: number, color: string, swing: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swing);
  glyph(letter, 0, size * 0.4, size, color);
  ctx.restore();
}

function drawPerson(who: Person, time: number): void {
  const inAir = who.air;
  const swing = who.walking ? Math.sin(who.walk) * 0.6 : 0;
  const dancing = who.trick === "dance";
  const beat = Math.sin(time * 11);
  ctx.save();
  ctx.translate(who.x, GROUND + who.y - (who.walking && !inAir ? Math.abs(Math.sin(who.walk)) * 3 : 0));
  if (dancing) ctx.rotate(beat * 0.14);

  // Legs: |  |
  const legs = inAir ? 0.5 : dancing ? beat * 0.35 : swing;
  limb("|", -7, -34, 34, who.color, legs);
  limb("|", 7, -34, 34, who.color, -legs);
  // Body: an equal sign, turned on its side
  glyph("=", 0, -52, 52, who.color, Math.PI / 2);
  // Arms: |  |
  const up = 2.6;
  const left = inAir ? up : dancing ? 1.6 + beat : 0.4 - swing;
  const right = inAir ? -up : dancing ? -1.6 + beat : -0.4 - swing;
  limb("|", -12, -66, 28, who.color, left);
  limb("|", 12, -66, 28, who.color, right);
  // Head: O, with : for eyes and ) for a smile
  glyph("O", 0, -97, 58, who.color, 0, "center", "Arial, Helvetica, sans-serif"); // a rounder O, so it isn't a zero
  glyph(":", who.facing * 2, -100, 17, who.color, Math.PI / 2);
  glyph(who.sad ? "(" : ")", who.facing * 2, -91, 13, who.color, Math.PI / 2, "center", "Arial, Helvetica, sans-serif");
  if (who.hat) glyph(who.hat, 0, -124, who.hat.length > 1 ? 24 : 32, who.color);
  ctx.restore();
}

// ---------- The world ----------

interface Thing {
  x: number;
  color: string;
  size: number;
  rows: string[];
}

const TREE = ["  leaf  ", " leaves ", "leafleaf", "leavesle", "  ||||  ", "  ||||  ", "  ||||  "];
const things: Thing[] = [
  { x: 150, color: "#58c77a", size: 24, rows: TREE },
  { x: 860, color: "#e98f6b", size: 22, rows: ["     /\\     ", "    /  \\    ", "   /roof\\   ", "  /roofro\\  ", " /________\\ ", " |  _  [+]| ", " | |.|    | ", " |_|_|____| "] },
  { x: 1120, color: "#ff8fc0", size: 24, rows: ["@  @", "|/\\|"] },
  { x: 1330, color: "#58c77a", size: 28, rows: TREE },
  { x: 1560, color: "#c9a27a", size: 22, rows: ["|--|--|--|--|", "|--|--|--|--|"] },
  { x: 1800, color: "#b6bccf", size: 22, rows: [" /\\_/\\ ", "( o.o )", " > ^ < "] },
  { x: 2080, color: "#58c77a", size: 24, rows: TREE },
  { x: 2380, color: "#ffef9e", size: 22, rows: [".---------.", "| THE END |", "| (so far)|", "'---------'", "    | |    "] },
];

function drawThing(thing: Thing): void {
  const step = thing.size * 0.95;
  thing.rows.forEach((row, i) => {
    glyph(row, thing.x, GROUND - (thing.rows.length - i - 0.5) * step, thing.size, row.includes("||||") ? "#a97b50" : thing.color);
  });
}

function drawSky(time: number, camera: number): void {
  // The sun is the word sun.
  const sunX = width * 0.6 - camera * 0.03;
  glyph("sun", sunX, 90, 34, "#ffd75e");
  for (let i = 0; i < 10; i++) {
    const turn = (i / 10) * Math.PI * 2 + time * 0.15;
    glyph("--", sunX + Math.cos(turn) * 58, 90 + Math.sin(turn) * 58, 22, "#ffb347", turn);
  }
  for (let i = 0; i < 7; i++) {
    const loop = 7 * 330;
    const x = ((((i * 330 + time * 9 - camera * 0.25) % loop) + loop) % loop) - 200;
    const y = 80 + ((i * 67) % 130);
    glyph("cloud", x, y - 17, 21, "#55618c");
    glyph("cloudcloud", x, y, 21, "#6876a6");
  }
}

function drawGround(camera: number): void {
  const word = 15 * 0.602 * 6;
  const first = Math.floor(camera / word) - 1;
  for (let i = first; i < first + width / word + 3; i++) {
    glyph("grass ", i * word, GROUND + 9, 15, "#58c77a", 0, "left");
    for (let row = 0; row < 6; row++) {
      glyph(row % 3 === 2 ? "stone " : "dirt. ", i * word + (row % 2) * 20, GROUND + 29 + row * 19, 15, row % 3 === 2 ? "#59566a" : "#735540", 0, "left");
    }
  }
}

// ---------- Texting ----------

interface Bubble {
  mine: boolean;
  text: string;
}

// The chat on the phone right now, and its three replies in a mixed-up order.
let chat: Chat | null = null;
let texter: Person | null = null;
let bubbles: Bubble[] = [];
let options: Reply[] = [];
let picked = false;
let won = 0;
let typing = false;
let phoneOpen = false;
let unread = 0;
let clock = 0;

// ---------- Stars ----------

const SAVE = "text-game-stars";
let stars = 0;
let seen: string[] = [];
// How far you got in Max's level, and how many tries it took. -1 means you haven't played.
type Made = Exclude<LevelName, "mine">;
const best: Record<Made, number> = { normal: -1, buffed: -1, challenge: -1 };
const tries: Record<Made, number> = { normal: 0, buffed: 0, challenge: 0 };
// The recording of your last win on each level. Attempts that crash don't get kept.
const wins: Partial<Record<Made, { attempt: number; tape: Tape }>> = {};
try {
  const saved = JSON.parse(localStorage.getItem(SAVE) ?? "null");
  if (Number.isFinite(saved?.stars)) stars = saved.stars;
  if (Array.isArray(saved?.seen)) seen = saved.seen;
  if (Number.isFinite(saved?.levelBest)) best.normal = saved.levelBest;
  if (Number.isFinite(saved?.levelTries)) tries.normal = saved.levelTries;
  if (Number.isFinite(saved?.buffedBest)) best.buffed = saved.buffedBest;
  if (Number.isFinite(saved?.buffedTries)) tries.buffed = saved.buffedTries;
  if (Number.isFinite(saved?.challengeBest)) best.challenge = saved.challengeBest;
  if (Number.isFinite(saved?.challengeTries)) tries.challenge = saved.challengeTries;
  loadMine(saved?.myLevels);
  for (const name of ["normal", "buffed", "challenge"] as const) {
    const win = saved?.wins?.[name];
    if (Array.isArray(win?.tape) && stillWins(LEVELS[name], win.tape)) wins[name] = win;
  }
} catch {
  // No save, or a broken one: start from zero.
}
// The number on the screen goes up when the stars land on you.
let shownStars = stars;
let starPop = 0;

function save(): void {
  try {
    localStorage.setItem(SAVE, JSON.stringify({ stars, seen, levelBest: best.normal, levelTries: tries.normal, buffedBest: best.buffed, buffedTries: tries.buffed, challengeBest: best.challenge, challengeTries: tries.challenge, wins, myLevels }));
  } catch {
    // No storage, so the stars only last until the page closes.
  }
}

// ---------- Sending ----------

// Texts really fly through the air, one letter behind the other.
interface Flying {
  text: string;
  color: string;
  from: Person;
  to: Person;
  age: number;
  land: () => void;
}
let flying: Flying[] = [];

function fly(text: string, color: string, from: Person, to: Person, land: () => void): void {
  flying.push({ text, color, from, to, age: 0, land });
}

// Things that happen a little later, on the game's own clock.
let later: { at: number; run: () => void }[] = [];
function after(seconds: number, run: () => void): void {
  later.push({ at: clock + seconds, run });
}

function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function nextChat(): void {
  // Max only makes the buffed level once you've beaten the normal one.
  // xaM waits until you've tried the buffed one, and never comes right after Max.
  const ready = chats.filter((c) => {
    if (c.prize) return best.challenge >= 100;
    if (c.level === "challenge") return best.buffed >= 0 && best.challenge < 100 && chat?.from !== "max";
    return c.level !== "buffed" || best.normal >= 100;
  });
  let left = ready.filter((c) => !seen.includes(c.id));
  if (!left.length) {
    // You've answered everybody! They all start texting again.
    seen = seen.filter((id) => id === "xam-prize");
    left = ready.filter((c) => !seen.includes(c.id));
  }
  // Somebody different each time, if there is anybody different.
  const others = left.filter((c) => c.from !== chat?.from);
  const next = left.find((c) => c.first) ?? others.find((c) => c.level) ?? shuffle(others.length ? others : left)[0]!;
  const from = cast[next.from];
  if (texter) texter.sad = false;
  texter = from;
  hideUnseen();
  fly(next.text, from.color, from, you, () => {
    chat = next;
    picked = false;
    played = false;
    won = 0;
    options = shuffle([next.good, ...next.bad]);
    bubbles = [{ mine: false, text: next.text }];
    if (!phoneOpen) unread = 1;
    heard.textContent = `${from.name}: ${readable(next.text)} Replies: ${options.map((o, i) => `${i + 1}, ${readable(o.text)}`).join(". ")}`;
  });
}

/** xaM is always somewhere up in the dark, past the edge of the screen. */
function hideUnseen(): void {
  cast.xam.x = you.x + width;
  cast.xam.y = -330;
}

function choose(index: number): void {
  const reply = options[index];
  const from = texter;
  if (!phoneOpen || !chat || !from || picked || !reply) return;
  if (chat.level && !played) {
    playLevel(chat.level);
    return;
  }
  const good = reply === chat.good;
  const prize = reply.stars ?? (good ? 2 : 1);
  picked = true;
  // Count the stars right away, so closing the game can't lose them.
  stars += prize;
  seen.push(chat.id);
  save();
  bubbles.push({ mine: true, text: reply.text });
  fly(reply.text, "#8dffb0", you, from, () => {
    from.sad = !good;
    if (good) {
      from.trick = "dance";
      from.trickTime = 3;
      from.vy = -420;
    }
    typing = true;
    after(1.1, () => {
      fly(reply.back, from.color, from, you, () => {
        typing = false;
        won = prize;
        bubbles.push({ mine: false, text: reply.back });
        heard.textContent = `${from.name}: ${readable(reply.back)} You ${prize < 0 ? "lost" : "got"} ${Math.abs(prize)} ${prize === 1 ? "star" : "stars"}.`;
        // Losing stars? Then they fly away from you.
        const lost = prize < 0;
        fly("★".repeat(lost ? 10 : prize), lost ? "#ff7f7f" : "#ffd75e", lost ? you : from, lost ? from : you, () => {
          shownStars += prize;
          starPop = 0.4;
        });
        after(4, nextChat);
      });
    });
  });
}

// Max's text takes you right into his level. When you come back, you can reply.
let played = false;
function playLevel(name: Made): void {
  const fromChat = phoneOpen;
  keys.clear();
  held.clear();
  openPhone(false);
  startDash(
    name,
    Math.max(0, best[name]),
    () => {
      best[name] = dash.best;
      tries[name]++;
      if (dash.run.won) wins[name] = { attempt: dash.attempt, tape: recording() };
      save();
    },
    () => {
      best[name] = Math.max(best[name], 0);
      save();
      if (fromChat) {
        played = true;
        openPhone(true);
      }
    }
  );
}

function openPhone(open: boolean): void {
  phoneOpen = open;
  if (open) unread = 0;
}

const COLUMNS = 28;

function wrap(text: string, columns: number): string[] {
  const rows: string[] = [];
  let row = "";
  for (let word of text.split(/\s+/)) {
    if (row && row.length + 1 + word.length > columns) {
      rows.push(row);
      row = "";
    }
    while (word.length > columns) {
      rows.push(word.slice(0, columns));
      word = word.slice(columns);
    }
    row = row ? `${row} ${word}` : word;
  }
  if (row) rows.push(row);
  return rows;
}

// ---------- Text buttons ----------

interface Button {
  x: number;
  y: number;
  w: number;
  h: number;
  press: () => void;
  hold?: "left" | "right" | "jump";
}
let buttons: Button[] = [];

function button(label: string, x: number, y: number, size: number, color: string, press: () => void, hold?: Button["hold"]): void {
  glyph(label, x, y, size, color);
  const w = Math.max(44, label.length * size * 0.61);
  const h = Math.max(36, size * 1.3);
  buttons.push(hold ? { x: x - w / 2, y: y - h / 2, w, h, press, hold } : { x: x - w / 2, y: y - h / 2, w, h, press });
}

const CHAT_ROWS = 9;
const REPLY_ROWS = 9;

function drawPhone(): void {
  const size = 17;
  const step = 21;
  const wide = (COLUMNS + 4) * size * 0.602;
  const left = 14;
  const top = 46;
  const edge = "#7fe0ff";
  const middle = 3 + CHAT_ROWS;
  const bottom = middle + 1 + REPLY_ROWS;
  // The next person may already be on their way, so go by the chat on the screen.
  const sender = chat && cast[chat.from];
  const color = sender ? sender.color : "#ffffff";
  const line = (row: number, text: string, ink: string) => glyph(text, left, top + row * step, size, ink, 0, "left");

  // Rub the world out behind the phone, so its text is easy to read.
  ctx.clearRect(left - 4, top - 12, wide + 8, (bottom + 1) * step + 4);

  const border = `+${"-".repeat(COLUMNS + 2)}+`;
  for (let row = 0; row <= bottom; row++) {
    line(row, [0, 2, middle, bottom].includes(row) ? border : `|${" ".repeat(COLUMNS + 2)}|`, edge);
  }
  line(1, `  ${sender ? sender.name : "PHONE"}`, color);
  if (width <= 640) glyph(`★ ${shownStars}`, left + wide - 62, top + step, size + starPop * 12, "#ffd75e", 0, "right");
  button("[X]", left + wide - 34, top + step, size, "#ff8f8f", () => openPhone(false));

  const rows: { text: string; mine: boolean }[] = [];
  for (const bubble of bubbles) {
    for (const text of wrap(bubble.text, COLUMNS - 3)) {
      rows.push({ text, mine: bubble.mine });
      // The emoji is three rows tall.
      if (text.includes(PHOBOS)) rows.push({ text: "", mine: false }, { text: "", mine: false });
    }
    rows.push({ text: "", mine: false });
  }
  if (typing) rows.push({ text: ".".repeat(1 + (Math.floor(clock * 6) % 3)), mine: false });
  else rows.pop();
  if (!rows.length) rows.push({ text: "no texts yet...", mine: false });
  rows.slice(-CHAT_ROWS).forEach((row, i) => {
    const text = `  ${row.mine ? row.text.padStart(COLUMNS) : row.text}`;
    line(3 + i, text.replace(PHOBOS, " "), row.mine ? "#8dffb0" : color);
    const spot = text.indexOf(PHOBOS);
    if (spot >= 0) drawPhobos(Math.min(left + spot * size * 0.602 + 34, left + wide - 52), top + (4 + i) * step, 60);
  });

  if (won) {
    const y = top + (middle + 4) * step;
    glyph(won < 0 ? `${won} ★` : "★".repeat(won), left + wide / 2, y, 52, won < 0 ? "#ff7f7f" : "#ffd75e");
    glyph(won < 0 ? "you got PHOBOS 92'd" : won === 2 ? "great reply! +2 stars" : "bad reply. +1 star", left + wide / 2, y + 48, size, "#ffffff");
  } else if (chat?.level && !picked && !played) {
    const level = chat.level;
    const y = top + (middle + 4) * step;
    const [label, ink] = { normal: ["[ PLAY THE LEVEL ]", "#8dffb0"], buffed: ["[ TEST THE LEVEL ]", "#ff7f7f"], challenge: ["[ TRY THE CHALLENGE ]", "#b06cff"] }[level] as [string, string];
    button(label, left + wide / 2, y, 22, ink, () => playLevel(level));
    glyph("or press 1", left + wide / 2, y + 40, size, "#8f9bc4");
  } else if (chat && !picked) {
    options.forEach((option, i) => {
      const row = middle + 1 + i * 3;
      const words = wrap(option.text, COLUMNS - 4);
      words.forEach((text, n) => line(row + n, `  ${n ? "   " : `${i + 1}) `}${text.replace(PHOBOS, "")}`, "#ffffff"));
      if (option.text.includes(PHOBOS)) drawPhobos(left + 84, top + (row + 0.7) * step, 50);
      buttons.push({ x: left, y: top + (row - 0.5) * step, w: wide, h: step * 2.5, press: () => choose(i) });
    });
  }
}

// ---------- Controls ----------

const keys = new Set<string>();
const held = new Map<number, Button["hold"]>();

window.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  // Leave the keys alone while somebody's using a button, a box or a pop-up.
  if (event.target instanceof HTMLElement && event.target.closest("a, button, input, select, textarea, dialog")) return;
  const key = event.key.toLowerCase();
  if (dash.showing) {
    event.preventDefault();
    if (!event.repeat && !["Shift", "CapsLock", "Tab"].includes(event.key)) leaveDash();
    return;
  }
  if (dash.on) {
    if (event.key === "Escape" || key === "p") {
      if (event.repeat) return;
      if (dash.run.won) leaveDash();
      else pauseDash(!dash.paused);
    }
    else if ([" ", "arrowup", "w"].includes(key)) {
      event.preventDefault();
      if (event.repeat) return;
      if (dash.paused) pauseDash(false);
      else pressDash(true, event.timeStamp);
    }
    return;
  }
  if (maker.on) {
    if (event.key === "Escape") {
      if (!event.repeat) backMaker();
      return;
    }
    // With [MOVE] on, the arrows move the piece you picked. Otherwise they scroll.
    const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[event.key];
    if (way && maker.moving) {
      event.preventDefault();
      nudge(...way);
      return;
    }
    // Only the scrolling keys do anything in here.
    if (!["arrowleft", "arrowright", "a", "d"].includes(key)) return;
  }
  if (event.key.startsWith("Arrow") || [" ", "a", "d", "w"].includes(key)) {
    event.preventDefault();
    keys.add(event.key.startsWith("Arrow") ? event.key : key);
  } else if (event.repeat) return;
  else if (key === "t") openPhone(!phoneOpen);
  else if (event.key === "Escape") openPhone(false);
  else if (["1", "2", "3"].includes(key)) choose(Number(key) - 1);
});
window.addEventListener("keyup", (event) => {
  if (dash.on && [" ", "ArrowUp", "w", "W"].includes(event.key)) pressDash(false, event.timeStamp);
  keys.delete(event.key);
  keys.delete(event.key.toLowerCase());
});
window.addEventListener("blur", () => {
  if (dash.on) pressDash(false);
  keys.clear();
  held.clear();
});

canvas.addEventListener("pointerdown", (event) => {
  const x = event.clientX / scale;
  const y = (event.clientY - (window.innerHeight - HEIGHT * scale)) / scale;
  if (maker.on && !dash.on && !event.isPrimary) {
    twoFingers();
    return;
  }
  const hit = [...buttons].reverse().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (!hit) {
    if (dash.on) pressDash(true, event.timeStamp);
    else if (maker.on) pressMaker(x, y);
    return;
  }
  if (hit.hold) held.set(event.pointerId, hit.hold);
  hit.press();
});
canvas.addEventListener("pointermove", (event) => {
  if (maker.on && !dash.on && event.isPrimary) dragMaker(event.clientX / scale, (event.clientY - (window.innerHeight - HEIGHT * scale)) / scale);
});
canvas.addEventListener("wheel", (event) => {
  if (!maker.on || dash.on || event.ctrlKey) return;
  // Otherwise the browser thinks you want to go back a page.
  event.preventDefault();
  const far = Math.abs(event.deltaX) >= Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  // Some mice count in lines, not in pixels.
  swipeMaker((far * (event.deltaMode ? 40 : 1)) / scale);
}, { passive: false });
for (const name of ["pointerup", "pointercancel"] as const) {
  window.addEventListener(name, (event) => {
    held.delete(event.pointerId);
    dropMaker();
    if (dash.on) pressDash(false, event.timeStamp);
  });
}

// ---------- Moving ----------

function fall(who: Person, dt: number): void {
  who.vy += 1500 * dt;
  who.y += who.vy * dt;
  who.air = who.y < 0;
  if (!who.air) {
    who.y = 0;
    who.vy = 0;
  }
  if (who.trickTime > 0) {
    who.trickTime -= dt;
    if (who.trickTime <= 0) who.trick = "none";
  }
}

function walk(who: Person, direction: number, speed: number, dt: number): void {
  who.walking = direction !== 0;
  if (!direction) return;
  who.facing = direction > 0 ? 1 : -1;
  who.x = Math.max(40, Math.min(WORLD - 40, who.x + direction * speed * dt));
  who.walk += dt * 11;
}

function update(dt: number): void {
  clock += dt;
  const holding = [...held.values()];
  const right = keys.has("ArrowRight") || keys.has("d") || holding.includes("right");
  const left = keys.has("ArrowLeft") || keys.has("a") || holding.includes("left");
  walk(you, Number(right) - Number(left), 260, dt);
  const jumps = keys.has("ArrowUp") || keys.has(" ") || keys.has("w") || holding.includes("jump");
  if (!you.air && jumps) you.vy = -600;
  fall(you, dt);

  // Whoever is texting you walks over. Everybody else goes back to their spot.
  everybody.forEach((who) => {
    const near = who === texter;
    const gap = (near ? you.x : who.home) - who.x;
    const busy = who.trick !== "none";
    const far = near ? (who.walking ? 150 : 230) : who.walking ? 5 : 20;
    const goes = !busy && Math.abs(gap) > far;
    walk(who, goes ? Math.sign(gap) : 0, near ? 330 : 200, dt);
    if (near && !goes && gap) who.facing = gap > 0 ? 1 : -1;
    fall(who, dt);
  });
  starPop = Math.max(0, starPop - dt);
  hideUnseen();

  const ready = later.filter((thing) => thing.at <= clock);
  later = later.filter((thing) => thing.at > clock);
  ready.forEach((thing) => thing.run());

  const landed: Flying[] = [];
  flying = flying.filter((text) => {
    text.age += dt;
    if (text.age < 1 + text.text.length * 0.03) return true;
    landed.push(text);
    return false;
  });
  landed.forEach((text) => text.land());
}

function drawFlying(text: Flying): void {
  [...text.text].forEach((letter, i) => {
    // The front of the line is the last letter going right, or the first going left,
    // so the words are never backwards.
    const place = text.to.x > text.from.x ? text.text.length - 1 - i : i;
    const t = text.age - place * 0.03;
    if (t < 0 || t > 1) return;
    const x = text.from.x + (text.to.x - text.from.x) * t;
    const y = GROUND - 90 + (text.from.y * (1 - t) + text.to.y * t) - Math.sin(t * Math.PI) * 130;
    if (letter === PHOBOS) drawPhobos(x, y, 70);
    else glyph(letter, x, y, letter === "★" ? 34 : 20, text.color);
  });
}

// ---------- Drawing ----------

function clearScreen(): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

function watchButton(name: Made, y: number): void {
  const win = wins[name];
  if (!win) return;
  button("[WATCH]", name === "challenge" ? 232 : 216, y, 18, "#8dffb0", () => {
    keys.clear();
    held.clear();
    watchDash({ name, ...win }, () => {});
  });
}

function drawLevel(): void {
  buttons = [];
  clearScreen();
  drawDash(glyph, width);
  if (dash.showing) return;
  button("[X]", 36, 48, 18, "#ff8f8f", leaveDash);
  if (dash.paused) {
    button("[ KEEP GOING ]", width / 2, 235, 28, "#8dffb0", () => pauseDash(false));
    button("[ LEAVE ]", width / 2, 295, 24, "#ff8f8f", leaveDash);
    if (dash.name === "mine" && !dash.watching) button("[ SHOWCASE ]", width / 2, 350, 24, "#ff9fd0", () => {
      leaveDash();
      showcase();
    });
  } else if (dash.run.won) {
    if (dash.over > 0.6) button("[ WATCH MY ATTEMPT ]", width / 2, 285, 26, "#8dffb0", () => watchDash());
  } else {
    const small = width <= 640;
    button(small ? "[II]" : "[PAUSE]", small ? 36 : 108, small ? 84 : 48, 18, "#ffffff", () => pauseDash(true));
  }
  const touch = matchMedia("(pointer: coarse)").matches;
  // There's nothing to press while you watch a recording.
  if (dash.watching && touch) return;
  const help = touch ? "tap or hold" : dash.watching ? "P = pause" : "space or click = go   P = pause";
  const wide = help.length * 9.1;
  ctx.clearRect(8, HEIGHT - 27, wide + 14, 26);
  glyph(help, 15, HEIGHT - 14, 15, "#ffffff", 0, "left");
}

function draw(): void {
  buttons = [];
  clearScreen();

  // Keep you out from behind the phone while it's open, when there's room.
  const phoneSpace = phoneOpen && width > 640 ? 345 : 0;
  const camera = Math.max(-phoneSpace, Math.min(WORLD - width, you.x - (width + phoneSpace) / 2));
  drawSky(clock, camera);
  ctx.save();
  ctx.translate(-camera, 0);
  drawGround(camera);
  things.forEach(drawThing);
  if (chat?.text.includes(PHOBOS) && texter === cast[chat.from] && phobos.naturalWidth) {
    // The whole picture floats over Max until the chat is over.
    const tall = 250;
    const wide = (tall * phobos.naturalWidth) / phobos.naturalHeight;
    ctx.drawImage(phobos, you.x + 80, 24, wide, tall);
  }
  everybody.forEach((who) => who !== texter && drawPerson(who, clock));
  if (texter && texter !== cast.xam) drawPerson(texter, clock);
  drawPerson(you, clock);
  for (const who of [...everybody, you]) glyph(who.name, who.x, GROUND + who.y - (who.hat ? 150 : 136), 14, who.color);
  flying.forEach(drawFlying);
  ctx.restore();

  // On a small screen the open phone covers the top, so it shows the stars itself.
  if (!phoneOpen || phoneSpace) glyph(`★ ${shownStars}`, (width + phoneSpace) / 2, 30, 26 + starPop * 30, "#ffd75e");
  if (phoneOpen) drawPhone();
  else {
    const buzz = unread ? Math.sin(clock * 40) * (Math.sin(clock * 3) > 0.3 ? 2 : 0) : 0;
    button(unread ? `[PHONE (${unread})]` : "[PHONE]", 92 + buzz, 66, 18, unread ? "#ffd75e" : "#7fe0ff", () => openPhone(true));
  }
  // Once you've seen Max's level, you can go back any time.
  if (!phoneOpen && best.normal >= 0) button(`[LEVEL ${best.normal}%]`, 92, 104, 18, "#ff9fd0", () => playLevel("normal"));
  if (!phoneOpen) watchButton("normal", 104);
  if (!phoneOpen && best.buffed >= 0) button(`[BUFFED ${best.buffed}%]`, 92, 142, 18, "#ff7f7f", () => playLevel("buffed"));
  if (!phoneOpen) watchButton("buffed", 142);
  if (!phoneOpen && best.challenge >= 0) button(`[CHALLENGE ${best.challenge}%]`, 100, 180, 18, "#b06cff", () => playLevel("challenge"));
  if (!phoneOpen) watchButton("challenge", 180);
  // The prize for beating The Challenge.
  if (!phoneOpen && best.challenge >= 100) {
    button("[MY LEVELS]", 92, 218, 18, "#8dffb0", () => {
      keys.clear();
      held.clear();
      openMaker(save);
    });
  }
  const y = HEIGHT - 32;
  if (matchMedia("(pointer: coarse)").matches) {
    if (!phoneOpen || width > 640) {
      button("[<]", 50, y, 30, "#ffffff", () => {}, "left");
      button("[>]", 130, y, 30, "#ffffff", () => {}, "right");
      button("[^]", width - 50, y, 30, "#ffffff", () => {}, "jump");
    }
  } else {
    // A gap in the dirt so the words can be read.
    const help = phoneOpen ? "arrows = move   1 2 3 = reply   T = close phone" : "arrows = move   space = jump   T = phone";
    ctx.clearRect(8, y - 13, help.length * 9.1 + 14, 26);
    glyph(help, 15, y, 15, "#ffffff", 0, "left");
  }
}

document.body.style.background = SKY;
after(1.5, nextChat);
let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;
  // The text world waits while you're in the level.
  if (dash.on) {
    updateDash(dt, now);
    // Leaving happens on a press, so it's still on here.
    drawLevel();
  } else if (maker.on) {
    updateMaker(dt, Number(keys.has("ArrowRight") || keys.has("d")) - Number(keys.has("ArrowLeft") || keys.has("a")));
    buttons = [];
    clearScreen();
    drawMaker(glyph, button, width);
  } else {
    update(dt);
    draw();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
