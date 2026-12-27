import { installForceRefreshHotkey } from "../../shared/forceRefreshHotkey";
import { installOofShortcut } from "../../shared/oofShortcut";
import * as sfx from "../../shared/sfx";
import { checkGuess, makeCode, type Light, type Result } from "./code";
import { drawPebbles, drawRashley, isPebbles, isRashley, pickLine, type Mood } from "./rashley";
import { DUD_PRICE, FINDER_PRICE, GOODS, LUCKY_GOLD, SHELVES, TREASURE_CHANCE, fillOf, type Good, type Kind } from "./shop";

installForceRefreshHotkey();
installOofShortcut();

// Guess the Code: an old rock blocks a secret bunker full of gold. No hints,
// just a light over each number. Guess over and over until they all go green.

type LevelName = "easy" | "medium" | "hard" | "nightmare";

interface Level {
  label: string;
  length: number;
  gold: number;
  color: string;
  // How the lock is laid out on the rock, and how big the rock has to be.
  across: number;
  cell: number;
  light: number;
  box: number;
  rock: number;
  // Painted over the rock, so the harder ones look meaner.
  tint: string;
  // How long each light takes. More lights, less waiting.
  delay: number;
  // How many bites it takes to eat this rock, if it's bread.
  bites: number;
}

const LEVELS: Record<LevelName, Level> = {
  easy: { label: "Easy", length: 4, gold: 100, color: "#5fdc7f", across: 4, cell: 74, light: 20, box: 86, rock: 1, tint: "transparent", delay: 330, bites: 10 },
  medium: { label: "Medium", length: 6, gold: 300, color: "#ffd52e", across: 6, cell: 62, light: 18, box: 76, rock: 1.1, tint: "#5a3a1a55", delay: 250, bites: 20 },
  hard: { label: "Hard", length: 10, gold: 1000, color: "#ff8a4c", across: 5, cell: 74, light: 15, box: 54, rock: 1.16, tint: "#1b1f4a77", delay: 170, bites: 40 },
  nightmare: { label: "Nightmare", length: 20, gold: 5000, color: "#ff5468", across: 10, cell: 46, light: 14, box: 50, rock: 1.22, tint: "#2a0010b8", delay: 110, bites: 100 },
};
const LEVEL_NAMES = Object.keys(LEVELS) as LevelName[];

interface Save {
  level: LevelName;
  gold: number;
  // The fewest guesses for each difficulty you've beaten.
  best: Partial<Record<LevelName, number>>;
  // The rock you're working on for each difficulty.
  runs: Partial<Record<LevelName, Run>>;
  // Beating Hard opens Nightmare for good.
  beatHard: boolean;
  // From the shop: helpers you haven't used, everything you've bought to keep,
  // and which one of each kind is on.
  finders: number;
  detectors: number;
  owned: string[];
  using: Partial<Record<Kind, string>>;
  // Difficulties you've beaten in exactly four guesses. All of them earns the
  // secret title, FOREman. Number Finders are allowed.
  fours: LevelName[];
  foreman: boolean;
  // The next secret, FREEman: exactly three guesses on all of them. A three
  // only counts once you're the FOREman. You can't be free before the curse.
  threes: LevelName[];
  freeman: boolean;
}

interface Run {
  code: string;
  guesses: string[];
  open: boolean;
  // The numbers typed in so far. "" is an empty spot.
  slots: string[];
  // Spots a Number Finder has found. They stay filled in.
  found: number[];
  // Numbers a Dud Detector has crossed out.
  duds: string[];
  // The spot Pebbles sniffed out. Just one per rock.
  sniffed?: number;
  // Bites taken out of a Bread Rock, and if the whole thing got eaten.
  bites: number[];
  ate?: boolean;
}

const newRun = (level: LevelName): Run => ({
  code: makeCode(LEVELS[level].length),
  guesses: [],
  open: false,
  slots: Array<string>(LEVELS[level].length).fill(""),
  found: [],
  duds: [],
  bites: [],
});

/** An unfinished rock comes back just how you left it. Otherwise it's not one to keep. */
function unfinished(name: LevelName, run: Partial<Run> | undefined): Run | null {
  const { length } = LEVELS[name];
  const isCode = (text: unknown) => typeof text === "string" && text.length === length && /^\d+$/.test(text);
  if (!run || run.open || !isCode(run.code) || !Array.isArray(run.guesses) || !run.guesses.every(isCode)) return null;
  const slots = Array.isArray(run.slots) && run.slots.length === length ? run.slots : newRun(name).slots;
  const found = Array.isArray(run.found) ? run.found.filter((i) => Number.isInteger(i) && i >= 0 && i < length) : [];
  const duds = Array.isArray(run.duds) ? run.duds : [];
  const bites = Array.isArray(run.bites) ? run.bites.filter((i) => Number.isInteger(i) && i >= 0 && i < LEVELS[name].bites) : [];
  if (!run.guesses.length && !duds.length && !bites.length && !slots.some((digit) => digit)) return null;
  return { code: run.code!, guesses: run.guesses, open: false, slots, found, duds, bites, sniffed: found.find((i) => i === run.sniffed) };
}

const SAVE_KEY = "guess-the-code-save";

function load(): Save {
  const fresh: Save = { level: "easy", gold: 0, best: {}, runs: {}, beatHard: false, finders: 0, detectors: 0, owned: [], using: {}, fours: [], foreman: false, threes: [], freeman: false };
  try {
    // Rocks you've started come back with all their guesses. Any rock you
    // haven't started, or already beat, gets a brand new code.
    const old = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "{}") as Partial<Omit<Save, "best">> & {
      best?: Save["best"] | number | null;
      // The shop used to only sell paint.
      paints?: string[];
      paint?: string;
    };
    // Before there were difficulties, best was just one number, for four lights.
    const best = typeof old.best === "number" ? { easy: old.best } : old.best ?? {};
    const level = old.level && old.level in LEVELS ? old.level : "easy";
    const runs: Save["runs"] = {};
    for (const name of LEVEL_NAMES) {
      const run = unfinished(name, old.runs?.[name]);
      if (run) runs[name] = run;
    }
    return {
      level,
      gold: old.gold ?? 0,
      best,
      runs,
      beatHard: old.beatHard ?? best.hard !== undefined,
      finders: old.finders ?? 0,
      detectors: old.detectors ?? 0,
      owned: old.owned ?? old.paints ?? [],
      using: old.using ?? (old.paint ? { paint: old.paint } : {}),
      fours: old.fours ?? LEVEL_NAMES.filter((name) => best[name] === 4),
      foreman: old.foreman ?? false,
      threes: old.threes ?? LEVEL_NAMES.filter((name) => old.foreman && best[name] === 3),
      freeman: old.freeman ?? false,
    };
  } catch {
    return fresh;
  }
}
const save = load();
function store(): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // No storage, so it only lasts until you leave.
  }
}

let level = LEVELS[save.level];
let run = (save.runs[save.level] ??= newRun(save.level));
store();
const isLocked = (name: LevelName) => name === "nightmare" && !save.beatHard;

const find = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = find<HTMLCanvasElement>("view");
let ctx = canvas.getContext("2d")!;
// Bread gets drawn on its own sheet first, so bites can be cut right through it.
const sheet = document.createElement("canvas");
sheet.width = canvas.width;
sheet.height = canvas.height;
const sheetCtx = sheet.getContext("2d")!;
const message = find("message");
const keypad = find("keypad");
const history = find("history");
const goButton = keypad.querySelector<HTMLButtonElement>(".go")!;
const finderButton = find<HTMLButtonElement>("finder");
const dudButton = find<HTMLButtonElement>("dud");
const sniffButton = find<HTMLButtonElement>("sniff");
const biteButton = find<HTMLButtonElement>("bite");
/** The one of this kind that's on, if there is one. */
const wearing = (kind: Kind): Good | undefined => GOODS.find((good) => good.kind === kind && good.id === save.using[kind]);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const COLORS: Record<Light, string> = { red: "#ff3b3b", yellow: "#ffd52e", green: "#39f07c", blue: "#4db4ff" };
// Blue lights show how many of that number there are instead.
const SIGNS: Record<Light, string> = { red: "✕", yellow: "↔", green: "✓", blue: "" };
const repeats = ({ light, count }: Result) => light !== "red" && count > 1;

// Which spot the next number goes in. Past the last one means none is picked.
let cursor = 0;
const isFull = () => run.slots.every((digit) => digit !== "");
const isFound = (i: number) => run.found.includes(i);
// Nothing typed by you. Found numbers don't count.
const isEmpty = () => run.slots.every((digit, i) => digit === "" || isFound(i));
/** The first spot from `from` you can type in, going forward (1) or back (-1). */
function freeSpot(from: number, step: number): number {
  while (isFound(from)) from += step;
  return from;
}
function clearSlots(): void {
  run.slots = run.slots.map((_, i) => (isFound(i) ? run.code[i]! : ""));
  cursor = freeSpot(0, 1);
}
let lit: Result[] = [];
let checking = false;
let shake = 0;
// How far the rock has rolled away: 0 is shut, 1 is wide open.
let rolled = 0;

// ---------- Mustache Rashley ----------

const bubble = find("bubble");
let talkingUntil = 0;
let pettedAt = -Infinity;
function rashley(mood: Mood): void {
  bubble.textContent = pickLine(mood);
  talkingUntil = performance.now() + 2200;
}

// ---------- the panel under the picture ----------

const levelButtons = LEVEL_NAMES.map((name) => {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset["level"] = name;
  button.style.setProperty("--level", LEVELS[name].color);
  button.addEventListener("click", () => pickLevel(name));
  find("levels").append(button);
  return button;
});

/** Puts the rock back how you left it, with the lights from your last guess. */
function showRun(): void {
  if (sure) calmRestart();
  store();
  const next = run.slots.indexOf("");
  cursor = next < 0 ? level.length : next;
  const last = run.guesses[run.guesses.length - 1];
  lit = last && isEmpty() ? checkGuess(run.code, last) : [];
  rolled = run.open ? 1 : 0;
}

function pickLevel(name: LevelName): void {
  if (checking || isLocked(name) || name === save.level) return;
  save.level = name;
  level = LEVELS[name];
  run = save.runs[name] ??= newRun(name);
  showRun();
  message.textContent = run.open
    ? "You already got into this one."
    : run.guesses.length
      ? "Your guesses are still here. What's the code?"
    : name === "nightmare"
      ? "Twenty numbers. Good luck. You'll need it."
      : `${level.length} numbers, ${level.gold} gold. What's the code?`;
  showPanel();
}

function showPanel(): void {
  find("gold").textContent = String(save.gold);
  find("title-badge").hidden = !save.foreman;
  find("free-badge").hidden = !save.freeman;
  finderButton.textContent = `🔍 Use a Number Finder (${save.finders})`;
  dudButton.textContent = `🚫 Use a Dud Detector (${save.detectors})`;
  sniffButton.hidden = !wearing("pet");
  sniffButton.disabled = run.sniffed !== undefined;
  sniffButton.textContent = run.sniffed === undefined ? "🐾 Ask Pebbles to sniff" : "🐾 Pebbles already helped";
  for (const key of keypad.querySelectorAll<HTMLButtonElement>("[data-key]")) {
    const digit = key.dataset["key"]!;
    if (!/^\d$/.test(digit)) continue;
    const isDud = run.duds.includes(digit);
    key.classList.toggle("is-dud", isDud);
    key.setAttribute("aria-label", isDud ? `${digit}, not in the code` : digit);
  }
  find("guesses").textContent = String(run.guesses.length);
  find("best").textContent = String(save.best[save.level] ?? "-");
  for (const button of levelButtons) {
    const name = button.dataset["level"] as LevelName;
    const locked = isLocked(name);
    button.disabled = locked;
    button.textContent = locked ? "🔒 Nightmare (beat Hard first)" : `${LEVELS[name].label} (${LEVELS[name].length})`;
    button.setAttribute("aria-pressed", String(name === save.level));
  }
  biteButton.hidden = !isBread();
  biteButton.textContent = run.bites.length ? `🍞 Take a bite (${level.bites - run.bites.length} left)` : "🍞 Take a bite";
  keypad.classList.toggle("is-open", run.open);
  goButton.textContent = run.open ? "Find another bunker" : "GO";
  goButton.disabled = checking || (!run.open && !isFull());
  history.style.setProperty("--across", String(Math.min(level.length, 10)));
  history.innerHTML = run.guesses.length
    ? [...run.guesses]
        .reverse()
        .map((guess) => {
          const lights = checkGuess(run.code, guess);
          const words = lights.map((result, i) => `${guess[i]} ${result.light}${repeats(result) ? ` (${result.count} in the code)` : ""}`).join(", ");
          return `<li><span role="img" aria-label="${words}">${lights.map((result, i) => `<i class="${result.light}">${guess[i]}${repeats(result) ? `<b>${result.count}</b>` : ""}</i>`).join("")}</span></li>`;
        })
        .join("")
    : '<li class="none">Nothing yet. Just guess!</li>';
}

const wait = (ms: number) => new Promise((done) => window.setTimeout(done, ms));

/** Pays you for opening a bunker. Says what Pebbles added, if anything. */
function pay(gold: number): string {
  save.gold += gold;
  if (!wearing("pet")) return "";
  const extra = Math.round(gold * LUCKY_GOLD);
  save.gold += extra;
  if (Math.random() >= TREASURE_CHANCE) return ` Pebbles found ${extra} more!`;
  save.detectors++;
  return ` Pebbles found ${extra} more and dug up a Dud Detector!`;
}

async function guess(): Promise<void> {
  checking = true;
  const tried = run.slots.join("");
  const lights = checkGuess(run.code, tried);
  const won = lights.every(({ light }) => light === "green");
  // Saved before the lights play, so leaving halfway can't lose the guess.
  run.guesses.push(tried);
  clearSlots();
  const unlocks = won && save.level === "hard" && isLocked("nightmare");
  let treasure = "";
  if (won) {
    run.open = true;
    treasure = pay(level.gold);
    if (save.level === "hard") save.beatHard = true;
    if (run.guesses.length === 4 && !save.fours.includes(save.level)) save.fours.push(save.level);
    if (save.foreman && run.guesses.length === 3 && !save.threes.includes(save.level)) save.threes.push(save.level);
    // A best score has to be all you, so rocks you had help on don't count.
    if (!run.found.length && !run.duds.length) save.best[save.level] = Math.min(save.best[save.level] ?? Infinity, run.guesses.length);
  }
  store();
  goButton.disabled = true;
  message.textContent = "Checking...";
  lit = [];
  for (const result of lights) {
    const { light } = result;
    await wait(level.delay);
    lit.push(result);
    if (light === "red") sfx.thunk();
    else sfx.bleep(light === "green" ? 9 : 3);
  }
  await wait(450);
  if (won) {
    message.textContent = "The rock is moving...";
    sfx.boom(1);
    await rollAway();
    sfx.chime();
    const count = run.guesses.length;
    message.textContent = `YOU GOT IN! The code was ${run.code}. You found ${level.gold} gold in ${count} ${count === 1 ? "guess" : "guesses"}!${treasure}${unlocks ? " And you unlocked NIGHTMARE!" : ""}`;
    rashley("won");
    if (treasure) pettedAt = performance.now();
  } else {
    const greens = lights.filter(({ light }) => light === "green").length;
    message.textContent = greens === level.length - 1 ? "SO CLOSE! Just one more number!" : "The rock won't budge. Guess again!";
    rashley(greens === level.length - 1 ? "close" : "wrong");
    shake = calm ? 0 : 1;
  }
  checking = false;
  showPanel();
  if (won) await wait(1200);
  giveTitle();
}

/** The secrets: a four on every difficulty, and then a three on every one. */
function giveTitle(): void {
  const hasAll = (levels: LevelName[]) => LEVEL_NAMES.every((name) => levels.includes(name));
  if (!save.foreman && hasAll(save.fours)) {
    save.foreman = true;
  } else if (save.foreman && !save.freeman && hasAll(save.threes)) {
    save.freeman = true;
    titleCard.classList.add("is-free");
    find("title-hat").textContent = "🔓";
    find("title-name").innerHTML = "<b>FREE</b>man";
    find("title-count").innerHTML = "<i>3</i>".repeat(4);
    find("title-how").textContent = "You beat every rock in three guesses. The curse of the four is broken!";
    find("close-title").textContent = "I'm free!";
    rashley("free");
  } else return;
  store();
  showPanel();
  if (shop.open) shop.close();
  titleCard.showModal();
  sfx.powerUp();
}

function rollAway(): Promise<void> {
  const start = performance.now();
  const seconds = calm ? 0.01 : 2.4;
  return new Promise((done) => {
    const step = () => {
      rolled = Math.min(1, (performance.now() - start) / 1000 / seconds);
      if (rolled < 1) window.setTimeout(step, 16);
      else done();
    };
    step();
  });
}

function nextBunker(): void {
  run = save.runs[save.level] = newRun(save.level);
  showRun();
  message.textContent = "Another old rock. It has a brand new code.";
  rashley("next");
  showPanel();
}

// ---------- restart ----------

// Swaps this rock for a new one. Gold, titles and best scores stay. If you've
// already done something on this rock, it asks for a second click first.
const restartButton = find<HTMLButtonElement>("restart");
let sure = 0;
function calmRestart(): void {
  window.clearTimeout(sure);
  sure = 0;
  restartButton.classList.remove("is-sure");
  restartButton.textContent = "🔄 Restart";
}
restartButton.addEventListener("click", () => {
  if (checking) return;
  const started = !run.open && (run.guesses.length > 0 || run.duds.length > 0 || run.bites.length > 0 || run.slots.some((digit) => digit));
  if (started && !sure) {
    restartButton.classList.add("is-sure");
    restartButton.textContent = "Lose this rock? Click again";
    sure = window.setTimeout(calmRestart, 4000);
    return;
  }
  nextBunker();
});

function press(key: string): void {
  if (checking) return;
  if (sure) calmRestart();
  if (run.open) {
    if (key === "go") nextBunker();
    return;
  }
  if (key === "find") {
    useFinder();
    return;
  }
  if (key === "bite") {
    // The button nibbles in from the crust.
    bite(0, 999);
    return;
  }
  if (key === "sniff") {
    sniff();
    return;
  }
  if (key === "dud") {
    useDetector();
    return;
  }
  if (key === "go") {
    if (isFull()) void guess();
    else message.textContent = `It needs ${level.length} numbers.`;
    return;
  }
  if (key === "erase") {
    // Empties the picked spot, or steps back one if it's already empty.
    if (!run.slots[cursor]) {
      const back = freeSpot(cursor - 1, -1);
      if (back >= 0) cursor = back;
    }
    if (cursor < level.length) run.slots[cursor] = "";
  } else if (cursor < level.length) {
    // Typing right after a guess starts a new one from scratch.
    if (isEmpty()) lit = [];
    run.slots[cursor] = key;
    cursor = freeSpot(cursor + 1, 1);
    sfx.bleep(Number(key) - 6);
  }
  store();
  goButton.disabled = !isFull();
}

const aNumber = (digit: string) => `${digit === "8" ? "an" : "a"} ${digit}`;

/** Fills in one right number you don't already know. Says which spot, or -1. */
function revealSpot(): number {
  const known = new Set(run.found);
  for (const guess of run.guesses) [...guess].forEach((digit, i) => digit === run.code[i] && known.add(i));
  const choices = Array.from({ length: level.length }, (_, i) => i).filter((i) => !known.has(i));
  if (!choices.length) {
    message.textContent = "You already know every number! Look at your greens.";
    return -1;
  }
  const spot = choices[Math.floor(Math.random() * choices.length)]!;
  run.found.push(spot);
  run.slots[spot] = run.code[spot]!;
  if (cursor === spot) cursor = freeSpot(cursor, 1);
  return spot;
}

function useFinder(): void {
  if (save.finders < 1) {
    message.textContent = "You're out of Number Finders. Get more in the shop!";
    return;
  }
  const spot = revealSpot();
  if (spot < 0) return;
  save.finders--;
  store();
  sfx.powerUp();
  message.textContent = `Found one! Number ${spot + 1} is ${aNumber(run.code[spot]!)}.`;
  rashley("finder");
  showPanel();
}

/** Pebbles puts a paw on one right number. It's free, but only once per rock. */
function sniff(): void {
  if (!wearing("pet") || run.sniffed !== undefined) return;
  const spot = revealSpot();
  if (spot < 0) return;
  run.sniffed = spot;
  store();
  pettedAt = performance.now();
  sfx.chime();
  message.textContent = `Sniff sniff... Pebbles put a paw on number ${spot + 1}. It's ${aNumber(run.code[spot]!)}!`;
  rashley("sniff");
  showPanel();
}

/** Crosses out one number that isn't in the code and that you haven't tried. */
function useDetector(): void {
  if (save.detectors < 1) {
    message.textContent = "You're out of Dud Detectors. Get more in the shop!";
    return;
  }
  const tried = run.guesses.join("") + run.duds.join("");
  const choices = [..."0123456789"].filter((digit) => !run.code.includes(digit) && !tried.includes(digit));
  if (!choices.length) {
    message.textContent = "No duds left to find on this rock. You keep your detector!";
    return;
  }
  const dud = choices[Math.floor(Math.random() * choices.length)]!;
  save.detectors--;
  run.duds.push(dud);
  store();
  sfx.thunk();
  message.textContent = `BZZT! There's no ${dud} in this code.`;
  rashley("dud");
  showPanel();
}

// ---------- eating the rock ----------

const isBread = () => wearing("paint")?.look === "bread";
interface Crumb { x: number; y: number; vx: number; vy: number; r: number }
let crumbs: Crumb[] = [];

/** The middle of each bite, from the middle of the rock. Later ones are nearer the crust. */
function bitePlace(i: number): { x: number; y: number } {
  const far = Math.sqrt((i + 0.5) / level.bites);
  return { x: Math.cos(i * 2.4) * 205 * far, y: Math.sin(i * 2.4) * 172 * far };
}
const biteSize = () => 1.5 * Math.sqrt((205 * 172) / level.bites);

/** Takes the closest bite that's left. Eat every one and you're in, with no code. */
function bite(x: number, y: number): void {
  if (checking || run.open || !isBread()) return;
  const left = Array.from({ length: level.bites }, (_, i) => i).filter((i) => !run.bites.includes(i));
  const away = (i: number) => Math.hypot(bitePlace(i).x - x, bitePlace(i).y - y);
  const next = left.reduce((best, i) => (away(i) < away(best) ? i : best));
  run.bites.push(next);
  const { x: bx, y: by } = bitePlace(next);
  if (!calm) {
    for (let i = 0; i < 12; i++) {
      crumbs.push({ x: ROCK.x + bx * level.rock, y: ROCK.y + by * level.rock, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 220, r: 2 + Math.random() * 4 });
    }
  }
  if (left.length > 1) {
    sfx.crack();
    if (run.bites.length === 1 || run.bites.length % 5 === 0) rashley("bite");
    message.textContent = run.bites.length === 1 ? "CHOMP! That's a good rock." : `CHOMP! ${left.length - 1} ${left.length === 2 ? "bite" : "bites"} left.`;
    store();
    showPanel();
    return;
  }
  // You're so full that you can only carry half the gold. Eating it isn't
  // guessing it, so best scores, titles and unlocks don't change.
  run.open = true;
  run.ate = true;
  rolled = 1;
  clearSlots();
  const gold = level.gold / 2;
  const treasure = pay(gold);
  store();
  sfx.boom(1);
  sfx.chime();
  message.textContent = `BUUURP! You ate the whole rock! You're so full, you could only carry half the gold: ${gold}.${treasure}`;
  rashley("ate");
  if (treasure) pettedAt = performance.now();
  showPanel();
}

/** Is the mouse on the bread, or where the bread used to be? */
function onBread(event: MouseEvent): boolean {
  if (!isBread() || checking || run.open) return false;
  const { x, y } = spotOf(event);
  return Math.hypot((x - ROCK.x) / (215 * level.rock), (y - ROCK.y) / (180 * level.rock)) <= 1;
}

/** Picks a spot, so the next number you type goes there. */
function pickSlot(index: number): void {
  if (checking || run.open || index < 0 || index >= level.length || isFound(index)) return;
  // Right after a guess, its numbers are still up. Picking one keeps the rest.
  if (lit.length && isEmpty()) {
    run.slots = [...run.guesses[run.guesses.length - 1]!].map((digit, i) => (isFound(i) ? run.code[i]! : digit));
  }
  cursor = index;
  goButton.disabled = !isFull();
}

/** Where the mouse is in the picture. */
const spotOf = (event: MouseEvent) => ({
  x: (event.offsetX * canvas.width) / canvas.clientWidth,
  y: (event.offsetY * canvas.height) / canvas.clientHeight,
});
const onPebbles = (event: MouseEvent) => save.using.pet === "pebbles" && isPebbles(spotOf(event).x, spotOf(event).y);
const onRashley = (event: MouseEvent) => isRashley(spotOf(event).x, spotOf(event).y);

/** The number box under the mouse, or -1. */
function slotUnder(event: MouseEvent): number {
  const x = spotOf(event).x - ROCK.x;
  const y = spotOf(event).y - ROCK.y;
  const { cell, light, box } = level;
  return Array.from({ length: level.length }, (_, i) => place(i)).findIndex(
    (spot) => Math.abs(x - spot.x) <= cell / 2 && y >= spot.lightY - light - 4 && y <= spot.boxY + box + 4
  );
}
canvas.addEventListener("click", (event) => {
  const index = slotUnder(event);
  if (index >= 0) pickSlot(index);
  else if (onPebbles(event)) {
    pettedAt = performance.now();
    rashley("cat");
    sfx.bleep(7);
  } else if (onRashley(event)) {
    rashley(save.using.paint === "bread" && Math.random() < 0.5 ? "bread" : "poke");
    sfx.bleep(-4);
  } else if (onBread(event)) {
    const { x, y } = spotOf(event);
    bite((x - ROCK.x) / level.rock, (y - ROCK.y) / level.rock);
  }
});
canvas.addEventListener("pointermove", (event) => {
  canvas.style.cursor = onPebbles(event) || onRashley(event) || onBread(event) || (!checking && !run.open && slotUnder(event) >= 0) ? "pointer" : "";
});

keypad.addEventListener("click", (event) => {
  const key = (event.target as HTMLElement).closest("button")?.dataset["key"];
  if (key) press(key);
});
const ARROWS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 };
window.addEventListener("keydown", (event) => {
  if (shop.open || titleCard.open) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  // The message board and settings have their own boxes to type in.
  const at = event.target as HTMLElement;
  if (at.closest("input, textarea, select, dialog, [contenteditable]")) return;
  if (/^\d$/.test(event.key)) press(event.key);
  else if (event.key === "Backspace") press("erase");
  else if (event.key in ARROWS && !run.open) {
    event.preventDefault();
    const step = ARROWS[event.key]!;
    const jump = Math.abs(step) === 1 ? step : step > 0 ? level.across : -level.across;
    pickSlot(freeSpot(cursor + jump, jump));
  } else if (event.key === "Enter" && !event.repeat && !at.closest("a")) {
    // With a whole code typed in, Enter always means GO, even if the last
    // button you clicked is still picked.
    if (at.closest("button") && (run.open || !isFull())) return;
    event.preventDefault();
    press("go");
  }
});

// ---------- the shop ----------

const shop = find<HTMLDialogElement>("shop");
const shelf = find("shelf");
const titleCard = find<HTMLDialogElement>("title-card");
find("close-title").addEventListener("click", () => titleCard.close());

function showShop(): void {
  find("shop-gold").textContent = String(save.gold);
  const buy = (what: string, label: string, price: number) =>
    `<button data-buy="${what}" ${save.gold < price ? "disabled" : ""}>${label}</button>`;
  const helper = (icon: string, label: string, about: string, have: number, id: string, price: number) =>
    `<li><span class="thing">${icon}</span><div><h4>${label}</h4><p>${about} You have <b>${have}</b>.</p></div>
      <span class="buys">${buy(`${id}-1`, `Buy 1: ${price} gold`, price)}${buy(`${id}-5`, `Buy 5: ${price * 5} gold`, price * 5)}</span></li>`;
  shelf.innerHTML =
    `<h3>Helpers</h3><ul class="helpers">
      ${helper("🔍", "Number Finder", "Finds one right number for you. Each one works once.", save.finders, "finder", FINDER_PRICE)}
      ${helper("🚫", "Dud Detector", "Crosses out one number that isn't in the code. Each one works once.", save.detectors, "dud", DUD_PRICE)}
    </ul>` +
    SHELVES.map(({ kind, title, on, off }) => {
      const goods = GOODS.filter((good) => good.kind === kind).map((good) => {
        const isOn = save.using[kind] === good.id;
        const stripes = good.colors.length > 1 ? good.colors.join(",") : `${good.colors[0]},${good.colors[0]}`;
        const picture = good.icon ?? `<span class="swatch ${kind}" style="background:linear-gradient(90deg,${stripes})${kind === "paint" ? ",#77747b" : ""};border-color:${good.crack ?? "transparent"}"></span>`;
        return `<li><span class="thing">${picture}</span><h4>${good.label}</h4>${good.about ? `<p>${good.about}</p>` : ""}${
          save.owned.includes(good.id)
            ? `<button data-use="${good.id}" aria-pressed="${isOn}">${isOn ? off : on}</button>`
            : buy(good.id, `${good.price} gold`, good.price)
        }</li>`;
      });
      return `<h3>${title}</h3><ul class="goods ${kind}">${goods.join("")}</ul>`;
    }).join("");
}

find("open-shop").addEventListener("click", () => {
  if (checking) return;
  showShop();
  shop.showModal();
});
find("close-shop").addEventListener("click", () => shop.close());
shop.addEventListener("click", (event) => {
  // Clicking outside the shop closes it.
  if (event.target === shop) shop.close();
  const button = (event.target as HTMLElement).closest("button");
  const what = button?.dataset["buy"];
  const use = button?.dataset["use"];
  const good = GOODS.find((each) => each.id === (use ?? what));
  if (use && good) {
    if (save.using[good.kind] === use) delete save.using[good.kind];
    else save.using[good.kind] = use;
    sfx.bleep(4);
  } else if (what) {
    const count = what.endsWith("-5") ? 5 : 1;
    const isFinder = what.startsWith("finder");
    const price = good ? good.price : (isFinder ? FINDER_PRICE : DUD_PRICE) * count;
    if (save.gold < price) return;
    save.gold -= price;
    if (good) {
      // It goes on right away.
      save.owned.push(good.id);
      save.using[good.kind] = good.id;
    } else if (isFinder) save.finders += count;
    else save.detectors += count;
    sfx.chime();
  } else return;
  if (good && save.using.paint === "bread" && good.id === "bread") rashley("bread");
  store();
  showShop();
  showPanel();
  // The button you clicked was redrawn, so pick its new copy.
  shelf.querySelector<HTMLButtonElement>(good ? `[data-use="${good.id}"]` : `[data-buy="${what}"]`)?.focus({ preventScroll: true });
});

// ---------- the picture ----------

const ROCK = { x: 480, y: 238 };
// The outline of the rock, from its middle.
const OUTLINE = [
  [-212, 60], [-222, -20], [-186, -104], [-118, -164], [-30, -186], [70, -178],
  [150, -138], [206, -66], [220, 24], [196, 108], [128, 164], [20, 180], [-100, 172], [-176, 128],
] as const;

function shape(points: readonly (readonly [number, number])[], fill: string | CanvasGradient): void {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function ball(x: number, y: number, r: number, fill: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawHill(): void {
  const sky = ctx.createLinearGradient(0, 0, 0, 400);
  const scary = level === LEVELS.nightmare;
  sky.addColorStop(0, scary ? "#12060f" : "#101a35");
  sky.addColorStop(1, scary ? "#8a1f2c" : "#6a4a68");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 960, 460);
  for (let i = 0; i < 45; i++) {
    const x = (i * 197) % 960;
    const y = (i * 71) % 230;
    // No stars in front of the dark part of the moon.
    if (Math.hypot(x - 105, y - 85) > 38) ball(x, y, i % 4 === 0 ? 2 : 1.2, "#fff6d8aa");
  }
  // A crescent: around the outside of the moon, then back along the inside.
  const tilt = Math.atan2(-9, 16);
  ctx.beginPath();
  ctx.arc(105, 85, 36, tilt + 1.092, tilt - 1.092 + Math.PI * 2);
  ctx.arc(121, 76, 32, tilt - 1.626, tilt + 1.626, true);
  ctx.fillStyle = "#ffefc2";
  ctx.fill();
  shape([[0, 460], [0, 330], [120, 230], [230, 120], [380, 30], [560, 12], [720, 70], [830, 190], [960, 270], [960, 460]], "#33413a");
  shape([[0, 460], [0, 370], [170, 290], [280, 190], [420, 90], [560, 75], [690, 140], [790, 260], [960, 340], [960, 460]], "#28332f");
}

function drawBunker(now: number): void {
  // A stone doorway with a warm glow coming out of it.
  ctx.fillStyle = "#77705f";
  ctx.beginPath();
  ctx.roundRect(330, 100, 300, 320, [150, 150, 0, 0]);
  ctx.fill();
  const glow = ctx.createRadialGradient(480, 350, 20, 480, 320, 230);
  glow.addColorStop(0, "#f2a53a");
  glow.addColorStop(0.55, "#70401f");
  glow.addColorStop(1, "#1d1414");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.roundRect(352, 122, 256, 298, [128, 128, 0, 0]);
  ctx.fill();
  // Gold bars, stacked up.
  for (let row = 0; row < 5; row++) {
    const count = 5 - row;
    for (let i = 0; i < count; i++) {
      const x = 480 + (i - (count - 1) / 2) * 48;
      const y = 396 - row * 25;
      shape([[x - 23, y + 12], [x - 17, y - 11], [x + 17, y - 11], [x + 23, y + 12]], "#e9a91f");
      shape([[x - 17, y - 11], [x + 17, y - 11], [x + 14, y - 5], [x - 14, y - 5]], "#fff0a0");
    }
  }
  if (rolled < 1) return;
  for (let i = 0; i < 9; i++) {
    const size = calm ? 5 : 7 * Math.max(0, Math.sin(now / 350 + i * 2.1));
    const x = 385 + ((i * 83) % 190);
    const y = 280 + ((i * 47) % 120);
    shape([[x, y - size * 1.6], [x + size * 0.4, y], [x, y + size * 1.6], [x - size * 0.4, y]], "#fffbe0");
    shape([[x - size * 1.6, y], [x, y + size * 0.4], [x + size * 1.6, y], [x, y - size * 0.4]], "#fffbe0");
  }
}

/** How big the lock's metal plate is, and where each light and number goes. */
function plate(): { width: number; height: number; top: number; rowHeight: number } {
  const rowHeight = level.light * 2 + level.box + 26;
  const height = (level.length / level.across) * rowHeight + 18;
  return { width: level.across * level.cell + 32, height, top: 8 - height / 2, rowHeight };
}

function place(i: number): { x: number; lightY: number; boxY: number } {
  const { top, rowHeight } = plate();
  const lightY = top + 16 + level.light + Math.floor(i / level.across) * rowHeight;
  return { x: ((i % level.across) - (level.across - 1) / 2) * level.cell, lightY, boxY: lightY + level.light + 10 };
}

function drawRock(now: number): void {
  if (run.ate) return;
  const ease = rolled * rolled * (3 - 2 * rolled);
  const wobble = shake * Math.sin(now / 22) * 7;
  const settle = () => {
    ctx.save();
    ctx.translate(ROCK.x + ease * (405 + (level.rock - 1) * 240) + wobble, ROCK.y);
    ctx.rotate(ease * 1.9);
  };
  settle();
  const picture = ctx;
  const bitten = isBread() && run.bites.length > 0;
  if (bitten) {
    ctx = sheetCtx;
    ctx.clearRect(0, 0, sheet.width, sheet.height);
    settle();
  }
  ctx.save();
  ctx.scale(level.rock, level.rock);
  shape(OUTLINE, "#77747b");
  // Facets: light from the moon on the left, dark underneath.
  shape([[-222, -20], [-186, -104], [-118, -164], [-30, -186], [-70, -120], [-150, -60]], "#97939a");
  shape([[-176, 128], [-100, 172], [20, 180], [128, 164], [196, 108], [110, 130], [-40, 142]], "#514e58");
  shape([[150, -138], [206, -66], [220, 24], [196, 108], [172, 20]], "#625f69");
  // Moss and cracks.
  shape([[-118, -164], [-30, -186], [70, -178], [150, -138], [96, -146], [70, -128], [34, -152], [-8, -138], [-40, -160], [-80, -140]], "#5f8246");
  shape([[-212, 60], [-218, 10], [-196, 24], [-186, 70], [-170, 104], [-176, 128]], "#4f7040");

  const paint = wearing("paint");
  shape(OUTLINE, paint ? fillOf(ctx, paint.colors, -222, 220) : level.tint);
  if (paint?.look === "bread") {
    // Toasty specks, a brown crust all the way around, and butter on top.
    for (let i = 0; i < 40; i++) {
      const far = Math.sqrt((i + 0.5) / 40) * 0.82;
      ball(Math.cos(i * 2.4) * 200 * far, Math.sin(i * 2.4) * 172 * far, i % 3 === 0 ? 4 : 2.5, "#d3a05f");
    }
    const edge = new Path2D(`M${OUTLINE.map(([x, y]) => `${x} ${y}`).join("L")}Z`);
    ctx.save();
    ctx.clip(edge);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#c98a45";
    ctx.lineWidth = 44;
    ctx.stroke(edge);
    ctx.strokeStyle = "#94541f";
    ctx.lineWidth = 28;
    ctx.stroke(edge);
    ctx.restore();
    ctx.fillStyle = "#ffe98a";
    ctx.fill(new Path2D("M-74 -134Q-60 -158 0 -156Q64 -160 72 -134Q74 -118 60 -116Q50 -115 48 -98Q44 -84 36 -98Q34 -114 14 -112Q-4 -110 -8 -94Q-16 -82 -22 -96Q-26 -112 -48 -112Q-76 -112 -74 -134Z"));
    ctx.fillStyle = "#ffd23f";
    ctx.fill(new Path2D("M-34 -152L30 -158L42 -134L-22 -126Z"));
    ctx.fillStyle = "#fff6c4";
    ctx.fill(new Path2D("M-34 -152L30 -158L34 -150L-30 -144Z"));
  }
  if (paint?.look === "shine") {
    for (const [i, [x, y]] of ([[-150, -70], [-60, -150], [90, -140], [170, -50], [-170, 70], [-40, 150], [120, 132]] as const).entries()) {
      const size = calm ? 8 : 13 * Math.max(0, Math.sin(now / 600 + i * 1.9));
      shape([[x, y - size], [x + size * 0.22, y - size * 0.22], [x + size, y], [x + size * 0.22, y + size * 0.22], [x, y + size], [x - size * 0.22, y + size * 0.22], [x - size, y], [x - size * 0.22, y - size * 0.22]], "#ffffff");
    }
  }
  if (paint?.look === "stars") {
    for (let i = 0; i < 60; i++) {
      const far = Math.sqrt((i + 0.5) / 60) * 0.88;
      ball(Math.cos(i * 2.4) * 200 * far, Math.sin(i * 2.4) * 172 * far, i % 5 === 0 ? 2.8 : 1.5, "#ffffffd9");
    }
  }
  ctx.strokeStyle = paint?.crack ?? "#3d3a44";
  ctx.lineWidth = paint ? 6 : 4;
  ctx.lineJoin = "round";
  if (paint?.look !== "bread") ctx.stroke(new Path2D("M120 -140L136 -108L122 -88M-196 -40L-172 -22L-178 2M60 172L74 142L62 122M-90 166L-104 134"));
  if (bitten) {
    // Each bite is a round hole with little tooth marks around it.
    ctx.globalCompositeOperation = "destination-out";
    const size = biteSize();
    for (const i of run.bites) {
      const { x, y } = bitePlace(i);
      ball(x, y, size * 0.86, "#000");
      for (let tooth = 0; tooth < 9; tooth++) ball(x + Math.cos(tooth * 0.7) * size * 0.8, y + Math.sin(tooth * 0.7) * size * 0.8, size * 0.26, "#000");
    }
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
  if (bitten) {
    ctx.restore();
    ctx = picture;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sheet, 0, 0);
    ctx.restore();
  }

  // The lock: a metal plate with a light over every number.
  const { cell, light: size, box } = level;
  const { width, height, top } = plate();
  ctx.fillStyle = "#29262e";
  ctx.beginPath();
  ctx.roundRect(-width / 2, top, width, height, 14);
  ctx.fill();
  ctx.strokeStyle = level === LEVELS.nightmare ? "#a8283a" : "#a98046";
  ctx.lineWidth = 5;
  ctx.stroke();
  for (const x of [-width / 2 + 10, width / 2 - 10]) for (const y of [top + 10, top + height - 10]) ball(x, y, 4, "#d9ae6c");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // The numbers stay up while the lights are on, until you type a new one.
  const last = run.guesses[run.guesses.length - 1] ?? "";
  const typing = !isEmpty();
  const before: ArrayLike<string> = typing ? run.slots : checking || lit.length || run.open ? last : "";
  // Found numbers are always up, unless a guess is being checked.
  const shown = Array.from({ length: level.length }, (_, i) => (isFound(i) ? run.code[i]! : before[i] ?? ""));
  const opened = run.open ? checkGuess(run.code, run.code) : [];
  for (let i = 0; i < level.length; i++) {
    const { x, lightY, boxY } = place(i);
    // Change a number from your last guess and its light goes off.
    const result = run.open && !checking ? opened[i] : shown[i] === last[i] ? lit[i] : undefined;
    const star = isFound(i) && !checking && !run.open;
    const light = star ? "green" : result?.light;
    ball(x, lightY, size + 4, "#100f14");
    if (light) {
      ctx.shadowColor = COLORS[light];
      ctx.shadowBlur = size * 1.4;
    }
    ball(x, lightY, size, light ? COLORS[light] : "#4a4650");
    ctx.shadowBlur = 0;
    if (star) {
      ctx.fillStyle = "#17121a";
      ctx.font = `bold ${size * 1.4}px Arial`;
      if (i === run.sniffed) {
        // A paw print: one big pad and four toes.
        ball(x, lightY + size * 0.25, size * 0.36, "#17121a");
        for (const [dx, dy] of [[-0.52, -0.08], [-0.2, -0.42], [0.2, -0.42], [0.52, -0.08]]) {
          ball(x + dx! * size, lightY + dy! * size, size * 0.17, "#17121a");
        }
      } else ctx.fillText("★", x, lightY + 1);
    } else if (result && light) {
      ctx.fillStyle = "#17121a";
      ctx.font = `bold ${size * 1.3}px Arial`;
      ctx.fillText(SIGNS[light] || String(result.count), x, lightY + 1);
      // Right spot, but there's another one somewhere: a little blue badge.
      if (light === "green" && result.count > 1) {
        const badge = size * 0.62;
        ball(x + size * 0.95, lightY - size * 0.6, badge + 2, "#100f14");
        ball(x + size * 0.95, lightY - size * 0.6, badge, COLORS.blue);
        ctx.fillStyle = "#17121a";
        ctx.font = `bold ${badge * 1.5}px Arial`;
        ctx.fillText(String(result.count), x + size * 0.95, lightY - size * 0.6 + 1);
      }
    }
    ctx.fillStyle = "#0e1712";
    ctx.beginPath();
    ctx.roundRect(x - cell / 2 + 4, boxY, cell - 8, box, 6);
    ctx.fill();
    const digit = shown[i];
    ctx.font = `bold ${box * 0.74}px 'Courier New', monospace`;
    ctx.fillStyle = digit ? "#ffe9b0" : "#4c5a50";
    ctx.fillText(digit || "–", x, boxY + box * 0.53);
    if (!checking && !run.open && i === cursor && (typing || !lit.length) && (calm || now % 1000 < 550)) {
      ctx.fillStyle = "#ffcd48";
      ctx.fillRect(x - cell * 0.28, boxY + box - 8, cell * 0.56, 4);
    }
  }
  ctx.restore();
}

let previous = performance.now();
function frame(now: number): void {
  shake = Math.max(0, shake - (now - previous) / 420);
  const seconds = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  drawHill();
  // You can see the gold through the bites.
  if (rolled > 0 || (isBread() && run.bites.length)) drawBunker(now);
  drawRock(now);
  crumbs = crumbs.filter((crumb) => crumb.y < 420);
  for (const crumb of crumbs) {
    crumb.vy += 700 * seconds;
    crumb.x += crumb.vx * seconds;
    crumb.y += crumb.vy * seconds;
    ball(crumb.x, crumb.y, crumb.r, crumb.r > 4 ? "#a8682c" : "#ecc68a");
  }
  // The ground in front, so the rock and the doorway sit in the grass.
  shape([[0, 460], [0, 408], [200, 400], [430, 412], [700, 402], [960, 410], [960, 460]], "#3f5a37");
  for (let x = 6; x < 960; x += 23) shape([[x, 414], [x + 5, 394 + (x % 7)], [x + 10, 414]], "#4f6d42");
  drawRashley(ctx, now, now < talkingUntil, run.open && rolled === 1, calm, wearing("hat")?.id ?? "", wearing("mustache")?.colors ?? ["#f4eee2"]);
  if (wearing("pet")) drawPebbles(ctx, now, Math.max(0, 1 - (now - pettedAt) / 1600), calm);
  requestAnimationFrame(frame);
}

showRun();
message.textContent = run.guesses.length ? "Welcome back! Your guesses are still here." : "There's gold behind this rock. What's the code?";
showPanel();
rashley(save.freeman ? "free" : save.foreman ? "boss" : "hello");
requestAnimationFrame(frame);
giveTitle();
