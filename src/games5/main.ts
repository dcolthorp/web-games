import { installForceRefreshHotkey } from "../shared/forceRefreshHotkey";
import { installOofShortcut } from "../shared/oofShortcut";
import { paintBrushedSteel, typeOnCalculatorScreen } from "./simulationCard";

installOofShortcut();
installForceRefreshHotkey();

interface Game {
  id: string;
  name: string;
  path: string;
  menuLabel?: string;
  genre: string;
  blurb: string;
}

const games: Game[] = [
  {
    id: "the-simulation",
    name: "The Simulation",
    path: "./the-simulation/index.html",
    genre: "???",
    blurb: "Nobody knows what it is yet. Not even the calculator.",
  },
  {
    id: "draw-and-swap",
    name: "Draw and Swap",
    path: "./draw-and-swap/index.html",
    genre: "Drawing Party",
    blurb: "No prompt, just a vibe. Then somebody else finishes your drawing.",
  },
  {
    id: "cross-your-fingers",
    name: "Cross Your Fingers",
    path: "./cross-your-fingers/index.html",
    genre: "Luck Platformer",
    blurb: "A new piece of land every time. Hope there's a black coin in it.",
  },
  {
    id: "double-or-take-it",
    name: "Double or Take It",
    path: "./double-or-take-it/index.html",
    genre: "Take It or Double It",
    blurb: "Ask people to take it or double it. Shop your way from diamonds down to plain air.",
  },
];

function renderGameList(): void {
  const list = document.getElementById("game-list");
  if (!list) return;

  if (games.length === 0) {
    list.innerHTML = '<li class="empty-state">No games yet. Oscar, you know what to do.</li>';
    return;
  }

  list.innerHTML = games
    .map((game) => {
      const isSimulation = game.id === "the-simulation";
      // The Simulation's title is a calculator screen instead of words.
      const title = isSimulation
        ? '<canvas class="simulation-screen" width="960" height="200" aria-hidden="true"></canvas>'
        : `<span class="game-title">${game.menuLabel ?? game.name}</span>`;
      return `
      <li>
        <a class="game-card games5-game-card${isSimulation ? " simulation-card" : ""}" data-game-id="${game.id}" href="${game.path}" aria-label="${game.name}">
          <span class="game-card-top">
            <span class="game-tag">${game.genre}</span>
            <span class="game-arrow" aria-hidden="true">→</span>
          </span>
          ${title}
          <span class="game-blurb">${game.blurb}</span>
        </a>
      </li>
    `;
    })
    .join("");
  decorateSimulationCard(list);
}

// The Simulation's card is a sheet of brushed stainless steel, and its
// calculator screen punches the name in one key at a time.
function decorateSimulationCard(list: HTMLElement): void {
  const card = list.querySelector<HTMLElement>(".simulation-card");
  const screen = card?.querySelector("canvas");
  if (!card || !screen) return;
  const steel = paintBrushedSteel(600, 400);
  if (steel) card.style.backgroundImage = `url(${steel})`;
  // The blank on the end is typed too, so the name ends up sitting in the middle
  // of the screen with one empty space on each side instead of two on the left.
  typeOnCalculatorScreen(screen, "THE SIMULATION ");
}

renderGameList();

// The caution tape under the title is a synthesizer: every stripe is a key.
// Each finger (or the mouse) holds its own note, so on a phone you can mash as
// many stripes at once as the screen will count, and slide along to play runs.
// Diatonic notes from D3 upward. Middle C stays on the seventh stripe, and the
// neighbouring stripes can play the tune hidden in the tape.
const TAPE_NOTES = [
  50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71,
  72, 74, 76, 77, 79, 81, 83, 84, 86, 88, 89, 91,
];
const MIDDLE_C_NOTE = 60; // C4
const TAPE_KEY_WIDTH = 40;
const CATCOON_PATH = "../games/catcoon/index.html";

interface OdeNote {
  keyIndex: number;
  name: string;
  beats: 1 | 2;
}

// Four measures of Ode to Joy, moved so its first note is middle C. The last
// B is a half note, which completes the fourth measure.
const ODE_MEASURES: OdeNote[][] = [
  [
    { keyIndex: 6, name: "C", beats: 1 },
    { keyIndex: 6, name: "C", beats: 1 },
    { keyIndex: 7, name: "D", beats: 1 },
    { keyIndex: 8, name: "E", beats: 1 },
  ],
  [
    { keyIndex: 8, name: "E", beats: 1 },
    { keyIndex: 7, name: "D", beats: 1 },
    { keyIndex: 6, name: "C", beats: 1 },
    { keyIndex: 5, name: "B", beats: 1 },
  ],
  [
    { keyIndex: 4, name: "A", beats: 1 },
    { keyIndex: 4, name: "A", beats: 1 },
    { keyIndex: 5, name: "B", beats: 1 },
    { keyIndex: 6, name: "C", beats: 1 },
  ],
  [
    { keyIndex: 6, name: "C", beats: 1 },
    { keyIndex: 5, name: "B", beats: 1 },
    { keyIndex: 5, name: "B", beats: 2 },
  ],
];

const ODE_MELODY = ODE_MEASURES.flat();

interface TapeVoice {
  stop(): void;
}

function installCautionTapeSynth(): void {
  const foundTape = document.querySelector<HTMLElement>(".games5-stripes");
  if (!foundTape) return;
  // Named again so the helper functions below know it can't be missing.
  const tape: HTMLElement = foundTape;

  const AudioContextClass =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  let engine: { audio: AudioContext; output: AudioNode } | null = null;
  let tapeClicks = 0;
  let melodyProgress = 0;
  let portalOpening = false;

  const sheet = makeOdeSheet();
  document.querySelector(".games5-hero")?.insertAdjacentElement("afterend", sheet);
  const sheetNotes = [...sheet.querySelectorAll<HTMLElement>(".ode-note")];
  const sheetStatus = sheet.querySelector<HTMLElement>(".ode-sheet-status");

  // Browsers only allow sound after a tap, so the synth wakes up on the first one.
  function wakeAudio(): { audio: AudioContext; output: AudioNode } | null {
    if (!AudioContextClass) return null;
    if (!engine) {
      const audio = new AudioContextClass();
      const volume = audio.createGain();
      volume.gain.value = 0.4;
      // Keeps a whole handful of fingers from clipping into a crunch.
      const limiter = audio.createDynamicsCompressor();
      volume.connect(limiter).connect(audio.destination);
      engine = { audio, output: volume };
    }
    void engine.audio.resume().catch(() => {});
    return engine;
  }

  // Two slightly detuned sawtooths through a closing filter: a classic synth
  // pluck that keeps ringing for as long as the stripe is held.
  function startVoice(frequency: number): TapeVoice | null {
    const sound = wakeAudio();
    if (!sound) return null;
    const { audio, output } = sound;
    const now = audio.currentTime;

    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 5;
    filter.frequency.setValueAtTime(Math.min(frequency * 10, 12000), now);
    filter.frequency.setTargetAtTime(Math.min(frequency * 3, 6000), now, 0.25);

    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.01);
    gain.gain.setTargetAtTime(0.12, now + 0.01, 0.2);
    filter.connect(gain).connect(output);

    const oscillators = [-7, 7].map((detune) => {
      const oscillator = audio.createOscillator();
      oscillator.type = "sawtooth";
      oscillator.frequency.value = frequency;
      oscillator.detune.value = detune;
      oscillator.connect(filter);
      oscillator.start(now);
      return oscillator;
    });

    return {
      stop() {
        const at = audio.currentTime;
        gain.gain.cancelScheduledValues(at);
        gain.gain.setValueAtTime(gain.gain.value, at);
        gain.gain.setTargetAtTime(0, at, 0.06);
        for (const oscillator of oscillators) oscillator.stop(at + 0.4);
        oscillators[0]?.addEventListener("ended", () => gain.disconnect());
      },
    };
  }

  function noteNumber(index: number): number {
    return TAPE_NOTES[index] ?? TAPE_NOTES[TAPE_NOTES.length - 1] ?? MIDDLE_C_NOTE;
  }

  function noteFrequency(index: number): number {
    return 440 * 2 ** ((noteNumber(index) - 69) / 12);
  }

  const held = new Map<number, { key: HTMLElement; voice: TapeVoice | null }>();
  const fingersDown = new Set<number>();

  // Roughly one stripe-sized key per 40px, but never so many it squeaks.
  function layOutKeys(width: number): void {
    const count = Math.max(12, Math.min(25, Math.round(width / TAPE_KEY_WIDTH)));
    if (tape.childElementCount === count) return;
    releaseEverything();
    tape.replaceChildren(
      ...Array.from({ length: count }, (_, index) => {
        const key = document.createElement("span");
        key.className = "tape-key";
        key.dataset["keyIndex"] = String(index);
        if (noteNumber(index) === MIDDLE_C_NOTE) key.classList.add("is-middle-c");
        return key;
      })
    );
  }

  function keyAt(x: number, y: number): HTMLElement | null {
    const target = document.elementFromPoint(x, y);
    return target instanceof HTMLElement && target.parentElement === tape ? target : null;
  }

  function press(pointerId: number, key: HTMLElement): void {
    const keyIndex = Number(key.dataset["keyIndex"]);
    const voice = startVoice(noteFrequency(keyIndex));
    key.classList.add("is-pressed");
    held.set(pointerId, { key, voice });
    checkOdeNote(keyIndex);
  }

  function revealOdeSheet(): void {
    sheet.hidden = false;
    sheet.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => sheet.classList.add("is-unrolled"));
    updateOdeSheet();
  }

  function updateOdeSheet(): void {
    sheetNotes.forEach((note, index) => {
      note.classList.toggle("is-played", index < melodyProgress);
      note.classList.toggle("is-next", index === melodyProgress);
    });
    if (sheetStatus) {
      sheetStatus.textContent = melodyProgress === 0
        ? "Start on the outlined middle C."
        : `${melodyProgress} / ${ODE_MELODY.length} notes`;
    }
  }

  function checkOdeNote(keyIndex: number): void {
    if (!sheet.classList.contains("is-unrolled") || portalOpening) return;
    if (keyIndex === ODE_MELODY[melodyProgress]?.keyIndex) {
      melodyProgress += 1;
      updateOdeSheet();
      if (melodyProgress === ODE_MELODY.length) finishOde();
      return;
    }

    melodyProgress = keyIndex === ODE_MELODY[0]?.keyIndex ? 1 : 0;
    sheet.classList.remove("is-wrong");
    void sheet.offsetWidth;
    sheet.classList.add("is-wrong");
    updateOdeSheet();
  }

  function finishOde(): void {
    portalOpening = true;
    sheet.classList.add("is-complete");
    if (sheetStatus) sheetStatus.textContent = "ODE TO JOY!";
    document.body.classList.add("ode-portal-opening");
    releaseEverything();
    releaseMusicNotes();

    window.setTimeout(showSteelPortal, 900);
    window.setTimeout(() => {
      window.location.href = CATCOON_PATH;
    }, 5000);
  }

  function releaseMusicNotes(): void {
    const notes = document.createElement("div");
    notes.className = "ode-flying-notes";
    notes.setAttribute("aria-hidden", "true");
    notes.innerHTML = Array.from({ length: 32 }, (_, index) => {
      const symbol = ["♪", "♫", "♩", "♬"][index % 4];
      const left = 4 + Math.random() * 92;
      const delay = Math.random() * 0.7;
      const drift = -90 + Math.random() * 180;
      return `<span style="--note-left:${left}vw;--note-delay:${delay}s;--note-drift:${drift}px">${symbol}</span>`;
    }).join("");
    document.body.appendChild(notes);
  }

  function showSteelPortal(): void {
    const portal = document.createElement("main");
    portal.className = "stainless-portal chrome-portal";
    portal.setAttribute("aria-label", "A futuristic chrome portal opening a route to Catcoon");
    const steel = paintBrushedSteel(
      Math.max(800, Math.min(1800, window.innerWidth)),
      Math.max(600, Math.min(1200, window.innerHeight))
    );
    if (steel) portal.style.backgroundImage = `url(${steel})`;
    portal.innerHTML = `
      <div class="chrome-grid" aria-hidden="true"></div>
      <div class="chrome-corner chrome-corner-tl" aria-hidden="true"></div>
      <div class="chrome-corner chrome-corner-tr" aria-hidden="true"></div>
      <div class="chrome-corner chrome-corner-bl" aria-hidden="true"></div>
      <div class="chrome-corner chrome-corner-br" aria-hidden="true"></div>
      <div class="chrome-console">
        <p class="chrome-kicker">FUTURE FACTORY LINK</p>
        <div class="chrome-rings" aria-hidden="true">
          <span class="chrome-ring chrome-ring-outer"></span>
          <span class="chrome-ring chrome-ring-middle"></span>
          <span class="chrome-ring chrome-ring-inner"></span>
          <span class="chrome-cat">◉ᴥ◉</span>
        </div>
        <h1>CATCOON</h1>
        <p class="chrome-status">CHROME ROUTE LOCKED</p>
        <div class="chrome-progress" aria-hidden="true">
          <span></span><span></span><span></span><span></span><span></span>
        </div>
      </div>
      <div class="chrome-scanline" aria-hidden="true"></div>
    `;
    document.body.className = "games5-hub ode-steel-only";
    document.body.replaceChildren(portal);
  }

  function release(pointerId: number): void {
    const note = held.get(pointerId);
    if (!note) return;
    held.delete(pointerId);
    note.voice?.stop();
    // Two fingers can share a stripe; it stays lit until the last one lets go.
    if (![...held.values()].some((other) => other.key === note.key)) note.key.classList.remove("is-pressed");
  }

  function releaseEverything(): void {
    fingersDown.clear();
    for (const pointerId of [...held.keys()]) release(pointerId);
  }

  tape.addEventListener("pointerdown", (event) => {
    const key = keyAt(event.clientX, event.clientY);
    if (!key) return;
    event.preventDefault();
    tape.setPointerCapture(event.pointerId);
    fingersDown.add(event.pointerId);
    const shouldRevealSheet = !sheet.classList.contains("is-unrolled") && ++tapeClicks >= 3;
    press(event.pointerId, key);
    // Let the third tap sound normally, then curl the clue out underneath it.
    if (shouldRevealSheet) revealOdeSheet();
  });

  // Sliding a finger along the tape plays each stripe it crosses.
  tape.addEventListener("pointermove", (event) => {
    if (!fingersDown.has(event.pointerId)) return;
    const key = keyAt(event.clientX, event.clientY);
    if (key === (held.get(event.pointerId)?.key ?? null)) return;
    release(event.pointerId);
    if (key) press(event.pointerId, key);
  });

  const letGo = (event: PointerEvent): void => {
    fingersDown.delete(event.pointerId);
    release(event.pointerId);
    // On phones a touch only counts as permission for sound once the finger lifts.
    wakeAudio();
  };
  tape.addEventListener("pointerup", letGo);
  tape.addEventListener("pointercancel", letGo);
  tape.addEventListener("lostpointercapture", letGo);
  // Switching apps mid-chord shouldn't leave notes stuck on.
  window.addEventListener("blur", releaseEverything);

  new ResizeObserver(([entry]) => {
    if (entry) layOutKeys(entry.contentRect.width);
  }).observe(tape);
}

installCautionTapeSynth();

function makeOdeSheet(): HTMLElement {
  const sheet = document.createElement("section");
  sheet.className = "ode-sheet";
  sheet.hidden = true;
  sheet.setAttribute("aria-hidden", "true");
  sheet.setAttribute("aria-label", "The first four measures of Ode to Joy, starting on middle C");
  let noteIndex = 0;
  sheet.innerHTML = `
    <div class="ode-sheet-curl" aria-hidden="true"></div>
    <p class="ode-sheet-kicker">A SONG WAS HIDING IN THE TAPE</p>
    <h2>Ode to Joy</h2>
    <div class="ode-staff">
      ${ODE_MEASURES.map((measure) => `
        <div class="ode-measure">
          ${measure.map((note) => {
            const index = noteIndex++;
            const pitch = note.keyIndex - 4;
            return `
              <span class="ode-note${note.beats === 2 ? " is-half-note" : ""}" data-note-index="${index}" style="--pitch:${pitch};--beats:${note.beats}">
                <span class="ode-note-head" aria-hidden="true"></span>
                <span class="ode-note-name">${note.name}</span>
              </span>
            `;
          }).join("")}
        </div>
      `).join("")}
    </div>
    <p class="ode-sheet-status" aria-live="polite">Start on the outlined middle C.</p>
  `;
  return sheet;
}

// This hub's floor is fragile: every hit cracks it a little more, and one hit
// too many breaks it clean off the page. It's back in one piece after a reload.
const FLOOR_CRACK_WARNINGS = ["HEY", "STOP IT", "IT'S CRACKING", "YOU'RE GONNA BREAK IT"];

const trapFloor5 = document.getElementById("trap-floor-5");
if (trapFloor5 instanceof HTMLButtonElement) {
  let hits = 0;

  trapFloor5.addEventListener("click", () => {
    hits += 1;
    trapFloor5.dataset["cracks"] = String(Math.min(hits, FLOOR_CRACK_WARNINGS.length));

    if (hits <= FLOOR_CRACK_WARNINGS.length) {
      trapFloor5.textContent = FLOOR_CRACK_WARNINGS[hits - 1] ?? "";
      // Restart the wobble so every hit shakes it, not just the first.
      trapFloor5.classList.remove("is-hit");
      void trapFloor5.offsetWidth;
      trapFloor5.classList.add("is-hit");
      return;
    }

    trapFloor5.textContent = "CRACK";
    trapFloor5.disabled = true;
    trapFloor5.classList.remove("is-hit");
    trapFloor5.classList.add("is-broken");
    trapFloor5.addEventListener("animationend", () => trapFloor5.classList.add("is-gone"), { once: true });

    const note = document.createElement("p");
    note.className = "floor-gone-note";
    note.textContent = "Great. Now there's no floor.";
    trapFloor5.after(note);
  });
}
