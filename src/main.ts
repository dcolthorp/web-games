import {
  AKL_DELETED_FROM_HUB_KEY,
  AHEG_TROPHY_LOCATION_KEY,
  OUMG_DELETED_FROM_HUB_KEY,
  TM_DELETED_FROM_HUB_KEY,
  drawAhegTrophyGraphic,
  GAMES7_TROPHY_SPOT,
} from "./shared/ahegTrophy";
import { isDevZeroRebuilt, runDevZeroRebuild, showDevOneHello } from "./shared/devZero";
import { initEscapedAhegPlayer } from "./shared/escapedAhegPlayer";
import { installForceRefreshHotkey } from "./shared/forceRefreshHotkey";
import { installOofShortcut } from "./shared/oofShortcut";

installOofShortcut();

const ZERO_BOMB_CRASH_KEY = "hub-zero-bomb-crash";
const CRASH_LOCKOUT_SECONDS = 10;

// Reloading after the zero bomb does not get you off that easily: the hub is
// sealed for ten seconds first, however you come back to it.
function installCrashLockout(): void {
  if (!localStorage.getItem(ZERO_BOMB_CRASH_KEY)) return;

  const lockout = document.createElement("div");
  lockout.className = "crash-lockout";
  const staticCanvas = document.createElement("canvas");
  staticCanvas.className = "crash-lockout-static";
  lockout.appendChild(staticCanvas);
  const stopStatic = playStatic(staticCanvas);
  const heading = document.createElement("p");
  heading.className = "crash-lockout-title";
  heading.textContent = "dev.0";
  const detail = document.createElement("p");
  detail.className = "crash-lockout-detail";
  const countdown = document.createElement("p");
  countdown.className = "crash-lockout-countdown";
  detail.textContent = "REBUILDING OSCAR'S GAMES";
  lockout.append(heading, detail, countdown);
  document.documentElement.appendChild(lockout);

  const finish = (): void => {
    stopStatic();
    lockout.remove();
    revealDevTab();
  };

  let remaining = CRASH_LOCKOUT_SECONDS;
  const tick = (): void => {
    countdown.textContent = String(remaining);
    if (remaining <= 0) {
      localStorage.removeItem(ZERO_BOMB_CRASH_KEY);
      // Once the countdown is over, dev.0 finally says who it is.
      if (isDevZeroRebuilt()) finish();
      else runDevZeroRebuild(lockout, finish);
      return;
    }
    remaining -= 1;
    window.setTimeout(tick, 1000);
  };
  tick();
}

// Dead-channel static behind the lockout: rolling picture noise, plus a hiss
// if the browser will let it through.
function playStatic(canvas: HTMLCanvasElement): () => void {
  const context = canvas.getContext("2d");
  // Rendered small and stretched, so the grain reads chunky and stays cheap.
  canvas.width = 180;
  canvas.height = 110;
  let frameId = 0;

  const drawNoise = (): void => {
    if (context) {
      const frame = context.createImageData(canvas.width, canvas.height);
      const pixels = frame.data;
      for (let index = 0; index < pixels.length; index += 4) {
        const shade = Math.random() * 255;
        pixels[index] = shade;
        pixels[index + 1] = shade;
        pixels[index + 2] = shade;
        pixels[index + 3] = 255;
      }
      context.putImageData(frame, 0, 0);
    }
    frameId = requestAnimationFrame(drawNoise);
  };
  drawNoise();

  const stopHiss = playStaticHiss();
  return () => {
    cancelAnimationFrame(frameId);
    stopHiss();
  };
}

function playStaticHiss(): () => void {
  const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return () => {};

  const audio = new AudioContextClass();
  const seconds = 2;
  const buffer = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let index = 0; index < channel.length; index += 1) channel[index] = Math.random() * 2 - 1;

  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const gain = audio.createGain();
  gain.gain.value = 0.06;
  source.connect(gain).connect(audio.destination);
  source.start();

  // A reload is not a user gesture, so the context starts suspended. Resume it
  // now in case the browser allows it, and again on the first interaction.
  const resume = (): void => void audio.resume().catch(() => {});
  resume();
  window.addEventListener("pointerdown", resume, { once: true });
  window.addEventListener("keydown", resume, { once: true });

  return () => {
    source.stop();
    void audio.close().catch(() => {});
  };
}

// Rebuilding dev.0 earns it a tab of its own, next to Penelope's.
function revealDevTab(): void {
  const tab = document.getElementById("dev-tab");
  if (tab && isDevZeroRebuilt()) tab.hidden = false;
}

revealDevTab();
installCrashLockout();

interface Game {
  id: string;
  name: string;
  path: string;
  menuLabel?: string;
  genre: string;
  blurb?: string;
  // A shortcut to a game that lives on another hub: drawn as a plain green
  // dotted link box instead of a full card.
  link?: true;
}

interface TrophyDropTarget {
  id: string;
  href: string;
}

const LINKED_ROTATION_CURSE_KEY = "linked-rotation-curse";
const HUB_TROPHY_KEY = "a-hard-easy-game-hub-trophy";
const HUB_TROPHY_POSITION_KEY = "a-hard-easy-game-hub-trophy-position";
const OUMG_LEVEL_THREE_REACHED_KEY = "oscars-untitled-maze-game-level-three-reached";
const OUMG_TROPHY_DROP_COUNT_KEY = "oscars-untitled-maze-game-trophy-drop-count";
const OUMG_TROPHY_DOOM_STARTED_KEY = "oscars-untitled-maze-game-trophy-doom-started";

const games: Game[] = [
  // Add games here as you create them
  // { id: "snake", name: "Snake", path: "./games/snake/" },
  {
    id: "a-hard-easy-game",
    name: "A Hard Easy Game",
    menuLabel: 'A <span class="crossed-out-word">Hard</span> Easy Game',
    path: "./games/a-hard-easy-game/index.html",
    genre: "Trap Course",
    blurb: "A dramatic obstacle run where most of the danger is just showing off.",
  },
  {
    id: "oscars-untitled-maze-game",
    name: "Oscar's Untitled Maze Game",
    path: "./games/oscars-untitled-maze-game/index.html",
    genre: "Maze Trollery",
    blurb: "Sneaky rules, twisted levels, and a maze that keeps changing the deal.",
  },
  {
    id: "tamagotchi-monster",
    name: "Tamagotchi Monster",
    path: "./games/tamagotchi-monster/index.html",
    genre: "Pet Chaos",
    blurb: "Raise a weird little creature and keep its glitchy little life on track.",
  },
  {
    id: "a-kids-life",
    name: "A Kid's Life",
    path: "./games/a-kids-life/index.html",
    genre: "Link",
    link: true,
  },
];

function renderGameList(): void {
  const list = document.getElementById("game-list");
  if (!list) return;

  if (games.length === 0) {
    list.innerHTML = '<li class="empty-state">No games yet. Time to build some!</li>';
    return;
  }

  list.innerHTML = games
    .map(
      (game) =>
        isGameDeletedFromHub(game.id)
          ? `
      <li>
        <div class="game-hole" aria-label="A missing game slot">
          ${renderGameHoleControls(game.id)}
        </div>
      </li>
    `
          : `
      <li>
        <a class="game-card${game.link ? " game-card-link" : ""} hub-asset" data-asset-id="card-${game.id}" data-game-id="${game.id}" href="${game.path}" aria-label="${game.name}">
          <span class="game-card-top hub-asset" data-asset-id="card-top-${game.id}">
            <span class="game-tag hub-asset" data-asset-id="card-tag-${game.id}">${game.genre}</span>
            <span class="game-arrow hub-asset" data-asset-id="card-arrow-${game.id}" aria-hidden="true">→</span>
          </span>
          <span class="game-title hub-asset" data-asset-id="card-title-${game.id}">${game.menuLabel ?? game.name}</span>
          ${game.blurb ? `<span class="game-blurb hub-asset" data-asset-id="card-blurb-${game.id}">${game.blurb}</span>` : ""}
        </a>
      </li>
    `
    )
    .join("");

  applyRotationCurseStyling(list);
}

renderGameList();
renderHubTrophy();
attachOumgRestoreButton();
attachHubDropdownToggle();
initEscapedAhegPlayer();
installForceRefreshHotkey();
installHeroTitleGlitch();

function installHeroTitleGlitch(): void {
  const title = document.querySelector<HTMLElement>('[data-asset-id="hero-title"]');
  if (!title) return;

  const realTitle = title.textContent ?? "";
  // After dev.0 is rebuilt, the title glitches into dev.1 instead.
  const glitchName = (): string => (isDevZeroRebuilt() ? "dev.1" : "dev.0");
  let restoreTimeout = 0;

  function showText(text: string, glitching: boolean): void {
    if (!title) return;
    title.textContent = text;
    title.dataset["glitchText"] = text;
    title.classList.toggle("is-glitching", glitching);
    title.classList.toggle("is-rebuilt", glitching && isDevZeroRebuilt());
  }

  function runGlitchBurst(): void {
    // A burst is a few quick flickers between the real title and dev.0,
    // ending on the real one so the hub never gets stuck renamed.
    const flickers = 5 + Math.floor(Math.random() * 4);
    let elapsed = 0;

    for (let i = 0; i < flickers; i += 1) {
      const glitched = i % 2 === 0;
      const at = elapsed;
      window.setTimeout(() => showText(glitched ? glitchName() : realTitle, glitched), at);
      // Glitched frames hold longer than the snap-backs, so dev.0 is readable.
      elapsed += glitched ? 180 + Math.floor(Math.random() * 220) : 60 + Math.floor(Math.random() * 90);
    }

    restoreTimeout = window.setTimeout(() => showText(realTitle, false), elapsed);
    window.setTimeout(scheduleNextBurst, elapsed + 100);
  }

  function scheduleNextBurst(): void {
    window.setTimeout(runGlitchBurst, 2500 + Math.random() * 4000);
  }

  window.addEventListener("pagehide", () => {
    window.clearTimeout(restoreTimeout);
    showText(realTitle, false);
  });

  installOscarZeroBomb(title, () => title.classList.contains("is-glitching"));
  scheduleNextBurst();
}

// Click the title while it reads dev.0 (or type "oscar" then) and the hub
// drowns in zeros until it seizes up. Only a reload brings it back. Once
// dev.0 has been rebuilt, it just says hello instead.
function installOscarZeroBomb(title: HTMLElement, isGlitched: () => boolean): void {
  const secret = "oscar";
  let typed = "";
  let detonated = false;

  const detonate = (): void => {
    if (isDevZeroRebuilt()) {
      showDevOneHello(title);
      return;
    }
    if (detonated) return;
    detonated = true;
    detonateZeroBomb();
  };

  title.style.cursor = "pointer";
  title.addEventListener("click", () => {
    if (isGlitched()) detonate();
  });

  window.addEventListener("keydown", (event) => {
    if (detonated || event.key.length !== 1) return;
    typed = (typed + event.key.toLowerCase()).slice(-secret.length);
    if (typed === secret && isGlitched()) detonate();
  });
}

// Browsers never let a page block Escape out of fullscreen — that guarantee
// cannot be overridden. The most it can do is dive straight back in: once on
// the fullscreenchange itself (usually refused without a gesture), and then on
// the very next click or keypress, which does count as one.
function holdFullscreen(): void {
  const dive = (): void => {
    if (document.fullscreenElement) return;
    void document.documentElement.requestFullscreen?.().catch(() => {});
  };

  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement) return;
    dive();
    window.addEventListener("pointerdown", dive, { once: true });
    window.addEventListener("keydown", dive, { once: true });
  });
}

function detonateZeroBomb(): void {
  // Takes over the whole screen, and marks the crash so the next load is
  // locked out for ten seconds.
  void document.documentElement.requestFullscreen?.().catch(() => {});
  holdFullscreen();
  localStorage.setItem(ZERO_BOMB_CRASH_KEY, "true");

  const layer = document.createElement("div");
  layer.className = "zero-bomb-layer";
  document.body.appendChild(layer);
  document.body.classList.add("zero-bomb-active");

  let perTick = 8;
  const spawn = (): void => {
    for (let index = 0; index < perTick; index += 1) {
      const zero = document.createElement("span");
      zero.className = "zero-bomb-digit";
      zero.textContent = "0";
      zero.style.left = `${Math.random() * 100}vw`;
      zero.style.top = `${Math.random() * 100}vh`;
      zero.style.fontSize = `${12 + Math.random() * 90}px`;
      zero.style.animationDuration = `${0.25 + Math.random() * 0.7}s`;
      layer.appendChild(zero);
    }
    // Each wave is bigger than the last, so the page slows down and then dies.
    perTick = Math.ceil(perTick * 1.35);
    requestAnimationFrame(spawn);
    window.setTimeout(spawn, 60);
  };
  spawn();
}

function attachHubDropdownToggle(): void {
  const toggle = document.getElementById("hub-toggle");
  const dropdown = document.getElementById("hub-dropdown");
  if (!(toggle instanceof HTMLButtonElement) || !dropdown) return;

  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") === "true";
    const next = !open;
    toggle.setAttribute("aria-expanded", String(next));
    toggle.classList.toggle("is-open", next);
    if (next) {
      dropdown.hidden = false;
      dropdown.style.setProperty("--menu-height", `${dropdown.scrollHeight + 10}px`);
      requestAnimationFrame(() => dropdown.classList.add("is-open"));
    } else {
      dropdown.classList.remove("is-open");
      dropdown.hidden = true;
    }
  });
}

const trapFloorElement = document.getElementById("trap-floor");
if (trapFloorElement instanceof HTMLButtonElement) {
  trapFloorElement.addEventListener("click", () => {
    window.location.replace("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  });
}

function renderOumgRestoreButton(): string {
  if (localStorage.getItem(OUMG_LEVEL_THREE_REACHED_KEY) !== "true") {
    return "";
  }

  return `
    <button id="restore-oumg-btn" class="restore-oumg-btn" type="button">
      Pull Oscar's Game Back
    </button>
  `;
}

function renderGameHoleControls(gameId: string): string {
  return gameId === "oscars-untitled-maze-game" ? renderOumgRestoreButton() : "";
}

function isGameDeletedFromHub(gameId: string): boolean {
  if (gameId === "oscars-untitled-maze-game") {
    return localStorage.getItem(OUMG_DELETED_FROM_HUB_KEY) === "true";
  }

  if (gameId === "a-kids-life") {
    return localStorage.getItem(AKL_DELETED_FROM_HUB_KEY) === "true";
  }

  if (gameId === "tamagotchi-monster") {
    return localStorage.getItem(TM_DELETED_FROM_HUB_KEY) === "true";
  }

  return false;
}

function attachOumgRestoreButton(): void {
  const restoreButton = document.getElementById("restore-oumg-btn");
  if (!(restoreButton instanceof HTMLButtonElement)) {
    return;
  }

  restoreButton.addEventListener("click", () => {
    localStorage.removeItem(OUMG_DELETED_FROM_HUB_KEY);
    localStorage.removeItem(OUMG_TROPHY_DROP_COUNT_KEY);
    localStorage.removeItem(OUMG_TROPHY_DOOM_STARTED_KEY);
    renderGameList();
    renderHubTrophy();
    attachOumgRestoreButton();
  });
}

function applyRotationCurseStyling(root: HTMLElement): void {
  const cursed = localStorage.getItem(LINKED_ROTATION_CURSE_KEY) === "rotated";
  const ahegCard = root.querySelector<HTMLAnchorElement>('[data-game-id="a-hard-easy-game"]');
  if (!ahegCard) {
    return;
  }

  ahegCard.classList.toggle("game-card-cursed", cursed);
  const blurb = ahegCard.querySelector(".game-blurb");
  if (blurb) {
    blurb.textContent = cursed
      ? "AHHH WHATS HAPENING"
      : "A dramatic obstacle run where most of the danger is just showing off.";
  }
}

function renderHubTrophy(): void {
  const shell = document.querySelector<HTMLElement>(".menu-shell");
  const ahegCard = document.querySelector<HTMLElement>('[data-game-id="a-hard-easy-game"]');
  if (!shell || !ahegCard) {
    return;
  }

  const existing = document.getElementById("hub-trophy");
  if (localStorage.getItem(HUB_TROPHY_KEY) !== "true" || localStorage.getItem(AHEG_TROPHY_LOCATION_KEY)) {
    existing?.remove();
    return;
  }

  const trophy = existing ?? document.createElement("div");
  trophy.id = "hub-trophy";
  trophy.className = "hub-trophy";
  trophy.setAttribute("role", "img");
  trophy.setAttribute("aria-label", "Teleported trophy");
  if (!existing) {
    const trophyCanvas = document.createElement("canvas");
    trophyCanvas.width = 52;
    trophyCanvas.height = 60;
    const trophyContext = trophyCanvas.getContext("2d");
    if (trophyContext instanceof CanvasRenderingContext2D) {
      drawAhegTrophyGraphic(trophyContext);
    }
    trophy.appendChild(trophyCanvas);
    shell.appendChild(trophy);
    makeHubTrophyDraggable(trophy, shell);
  }

  const shellRect = shell.getBoundingClientRect();
  const cardRect = ahegCard.getBoundingClientRect();
  const savedPosition = readHubTrophyPosition();
  trophy.style.left = `${savedPosition?.x ?? cardRect.right - shellRect.left - 54}px`;
  trophy.style.top = `${savedPosition?.y ?? cardRect.top - shellRect.top - 18}px`;
}

function makeHubTrophyDraggable(trophy: HTMLElement, shell: HTMLElement): void {
  const trapFloor = document.getElementById("trap-floor");
  let dragging = false;
  let activePointerId: number | null = null;
  let offsetX = 0;
  let offsetY = 0;
  let fallFrameId: number | null = null;
  let fallLastTimestamp = 0;
  let fallVelocityY = 0;

  trophy.addEventListener("pointerdown", (event) => {
    if (fallFrameId !== null) {
      cancelAnimationFrame(fallFrameId);
      fallFrameId = null;
    }
    dragging = true;
    activePointerId = event.pointerId;
    fallVelocityY = 0;
    const trophyRect = trophy.getBoundingClientRect();
    offsetX = event.clientX - trophyRect.left;
    offsetY = event.clientY - trophyRect.top;
    trophy.classList.add("is-dragging");
    trophy.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  trophy.addEventListener("pointermove", (event) => {
    if (!dragging || event.pointerId !== activePointerId) {
      return;
    }

    const shellRect = shell.getBoundingClientRect();
    const nextX = clamp(event.clientX - shellRect.left - offsetX, 0, shellRect.width - trophy.offsetWidth);
    const nextY = clamp(event.clientY - shellRect.top - offsetY, 0, shellRect.height - trophy.offsetHeight);
    trophy.style.left = `${nextX}px`;
    trophy.style.top = `${nextY}px`;
  });

  trophy.addEventListener("pointerup", (event) => {
    if (activePointerId !== null && trophy.hasPointerCapture(activePointerId)) {
      trophy.releasePointerCapture(activePointerId);
    }
    if (event.pointerId === activePointerId) {
      const dropTarget = findTrophyDropTarget(trophy);
      if (dropTarget) {
        dragging = false;
        activePointerId = null;
        trophy.classList.remove("is-dragging");
        dropHubTrophyIntoGame(dropTarget, trophy);
        return;
      }
      startHubTrophyFall(trophy, shell);
    }
    dragging = false;
    activePointerId = null;
    trophy.classList.remove("is-dragging");
  });

  trophy.addEventListener("pointercancel", () => {
    if (activePointerId !== null && trophy.hasPointerCapture(activePointerId)) {
      trophy.releasePointerCapture(activePointerId);
    }
    dragging = false;
    activePointerId = null;
    trophy.classList.remove("is-dragging");
    startHubTrophyFall(trophy, shell);
  });

  function startHubTrophyFall(target: HTMLElement, container: HTMLElement): void {
    if (fallFrameId !== null) {
      cancelAnimationFrame(fallFrameId);
    }
    fallVelocityY = 80;
    fallLastTimestamp = performance.now();
    fallFrameId = requestAnimationFrame((timestamp) => updateHubTrophyFall(timestamp, target, container));
  }

  function updateHubTrophyFall(timestamp: number, target: HTMLElement, container: HTMLElement): void {
    const deltaSeconds = Math.min((timestamp - fallLastTimestamp) / 1000, 0.05);
    fallLastTimestamp = timestamp;

    const groundY = getHubTrophyGroundY(target, container, trapFloor);
    const currentY = target.offsetTop;
    fallVelocityY += 1800 * deltaSeconds;
    const nextY = currentY + fallVelocityY * deltaSeconds;

    if (nextY >= groundY) {
      target.style.top = `${groundY}px`;
      fallVelocityY = 0;
      fallFrameId = null;
      shakeHub(container);
      saveHubTrophyPosition(target);
      return;
    }

    target.style.top = `${nextY}px`;
    fallFrameId = requestAnimationFrame((nextTimestamp) => updateHubTrophyFall(nextTimestamp, target, container));
  }
}

function findTrophyDropTarget(trophy: HTMLElement): TrophyDropTarget | null {
  const trophyRect = trophy.getBoundingClientRect();
  const trophyCenterX = trophyRect.left + trophyRect.width / 2;
  const trophyCenterY = trophyRect.top + trophyRect.height / 2;
  const cards = document.querySelectorAll<HTMLAnchorElement>(".game-card[data-game-id]");

  for (const card of cards) {
    const cardRect = card.getBoundingClientRect();
    if (
      trophyCenterX >= cardRect.left &&
      trophyCenterX <= cardRect.right &&
      trophyCenterY >= cardRect.top &&
      trophyCenterY <= cardRect.bottom
    ) {
      const id = card.dataset["gameId"];
      if (id) {
        return { id, href: card.href };
      }
    }
  }

  // Secret: with the dropdown open, the trophy can be dropped onto Games 7.
  const dropdown = document.getElementById("hub-dropdown");
  const games7Link = dropdown?.querySelector<HTMLAnchorElement>('a[href$="games7/index.html"]');
  if (dropdown && !dropdown.hidden && games7Link) {
    const linkRect = games7Link.getBoundingClientRect();
    if (
      trophyCenterX >= linkRect.left - 12 &&
      trophyCenterX <= linkRect.right + 12 &&
      trophyCenterY >= linkRect.top - 12 &&
      trophyCenterY <= linkRect.bottom + 12
    ) {
      return { id: GAMES7_TROPHY_SPOT, href: games7Link.href };
    }
  }

  return null;
}

function dropHubTrophyIntoGame(target: TrophyDropTarget, trophy: HTMLElement): void {
  localStorage.removeItem(HUB_TROPHY_KEY);
  localStorage.removeItem(HUB_TROPHY_POSITION_KEY);

  if (target.id === "a-hard-easy-game") {
    localStorage.removeItem(AHEG_TROPHY_LOCATION_KEY);
  } else {
    localStorage.setItem(AHEG_TROPHY_LOCATION_KEY, target.id);
  }

  trophy.remove();
  window.location.href = target.href;
}

function shakeHub(shell: HTMLElement): void {
  shell.classList.remove("hub-impact-shake");
  void shell.offsetWidth;
  shell.classList.add("hub-impact-shake");
}

function getHubTrophyGroundY(
  trophy: HTMLElement,
  shell: HTMLElement,
  trapFloor: HTMLElement | null
): number {
  if (!trapFloor) {
    return Math.max(0, shell.clientHeight - trophy.offsetHeight);
  }

  const shellRect = shell.getBoundingClientRect();
  const floorRect = trapFloor.getBoundingClientRect();
  return clamp(floorRect.top - shellRect.top - trophy.offsetHeight, 0, shell.clientHeight - trophy.offsetHeight);
}

function readHubTrophyPosition(): { x: number; y: number } | null {
  const rawPosition = localStorage.getItem(HUB_TROPHY_POSITION_KEY);
  if (!rawPosition) {
    return null;
  }

  try {
    const position = JSON.parse(rawPosition) as { x?: number; y?: number };
    if (typeof position.x === "number" && typeof position.y === "number") {
      return position as { x: number; y: number };
    }
  } catch {
    return null;
  }

  return null;
}

function saveHubTrophyPosition(trophy: HTMLElement): void {
  localStorage.setItem(
    HUB_TROPHY_POSITION_KEY,
    JSON.stringify({
      x: trophy.offsetLeft,
      y: trophy.offsetTop,
    })
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
