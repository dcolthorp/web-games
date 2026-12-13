import { hasSupercharge, setSuperchargeEnabled, superchargeEnabled } from "./superchargedHub";

// A Settings button on every page of the site, just under the Credits button.
// Inside: the Super cool button for animated game cards, sound
// on/off, a volume slider, and a switch that hides the Credits and message
// board buttons. Settings are remembered on this computer.
//
// Sound is turned down at the source, so it works in every game without
// changing them: every Web Audio sound goes through one volume knob per
// AudioContext, and every <audio>/new Audio() gets its volume scaled.

type Settings = { cool: boolean; sound: boolean; volume: number; hideCorner: boolean };

const STORAGE_KEY = "site-settings";
const DEFAULTS: Settings = { cool: false, sound: true, volume: 100, hideCorner: false };

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    return {
      cool: saved.cool === true,
      sound: typeof saved.sound === "boolean" ? saved.sound : DEFAULTS.sound,
      volume: typeof saved.volume === "number" ? Math.min(100, Math.max(0, saved.volume)) : DEFAULTS.volume,
      hideCorner: typeof saved.hideCorner === "boolean" ? saved.hideCorner : DEFAULTS.hideCorner,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

function save(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage blocked: the settings still work until the page closes.
  }
}

const settings = load();

function masterVolume(): number {
  return settings.sound ? settings.volume / 100 : 0;
}

// ---------- Web Audio: one hidden volume knob per AudioContext ----------

const knobs = new Set<GainNode>();
const knobFor = new WeakMap<BaseAudioContext, GainNode>();

const BaseContext = (window as unknown as { BaseAudioContext?: typeof BaseAudioContext }).BaseAudioContext;
const destinationGetter = BaseContext && Object.getOwnPropertyDescriptor(BaseContext.prototype, "destination")?.get;
if (BaseContext && destinationGetter) {
  Object.defineProperty(BaseContext.prototype, "destination", {
    configurable: true,
    get(this: BaseAudioContext) {
      const real = destinationGetter.call(this) as AudioDestinationNode;
      // Offline contexts render to a buffer, not the speakers, so leave them be.
      if (typeof OfflineAudioContext !== "undefined" && this instanceof OfflineAudioContext) return real;
      let knob = knobFor.get(this);
      if (!knob) {
        knob = this.createGain();
        knob.gain.value = masterVolume();
        knob.connect(real);
        knobFor.set(this, knob);
        knobs.add(knob);
      }
      return knob;
    },
  });
}

// ---------- <audio> and new Audio(): scale whatever volume the game asks for ----------

const asked = new WeakMap<HTMLMediaElement, number>();
const mediaElements = new Set<WeakRef<HTMLMediaElement>>();
const volumeProp = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "volume");

function track(element: HTMLMediaElement): void {
  if (asked.has(element)) return;
  asked.set(element, volumeProp?.get?.call(element) ?? 1);
  mediaElements.add(new WeakRef(element));
}

function applyMedia(element: HTMLMediaElement): void {
  track(element);
  volumeProp?.set?.call(element, (asked.get(element) ?? 1) * masterVolume());
}

if (volumeProp?.get && volumeProp.set) {
  Object.defineProperty(HTMLMediaElement.prototype, "volume", {
    configurable: true,
    enumerable: volumeProp.enumerable,
    get(this: HTMLMediaElement) {
      return asked.get(this) ?? volumeProp.get!.call(this);
    },
    set(this: HTMLMediaElement, value: number) {
      track(this);
      asked.set(this, value);
      volumeProp.set!.call(this, value * masterVolume());
    },
  });
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    applyMedia(this);
    return play.call(this);
  };
}

function applySound(): void {
  const volume = masterVolume();
  for (const knob of knobs) knob.gain.value = volume;
  for (const ref of mediaElements) {
    const element = ref.deref();
    if (element) applyMedia(element);
    else mediaElements.delete(ref);
  }
  document.querySelectorAll<HTMLMediaElement>("audio, video").forEach(applyMedia);
}

// ---------- Hiding the corner buttons ----------

const CORNER_HOSTS = [".site-credits", ".site-message-board"];

function applyCorner(): void {
  for (const selector of CORNER_HOSTS) {
    document.querySelectorAll<HTMLElement>(selector).forEach((element) => {
      element.style.display = settings.hideCorner ? "none" : "";
    });
  }
}

// ---------- The button and menu ----------

// Same look as the Credits button, one row down.
const STYLE = `
  :host { all: initial; }
  * { box-sizing: border-box; }
  .open { position: fixed; z-index: 2147483600; top: 90px; right: 172px; border: 2px solid rgba(255,255,255,.55); border-radius: 999px; padding: 5px 12px; background: rgba(0,0,0,.6); color: #fff; font: 800 12px/1 "Trebuchet MS", sans-serif; letter-spacing: .12em; text-transform: uppercase; cursor: pointer; }
  .open:hover, .open:focus-visible, .open[aria-expanded="true"] { background: #000; border-color: #fff; outline: none; }
  .menu { position: fixed; z-index: 2147483601; top: 124px; right: 172px; width: min(260px, calc(100vw - 32px)); display: grid; gap: 14px; padding: 16px; border: 2px solid #fff; border-radius: 16px; background: #111; color: #fff; font: 700 14px/1.2 "Trebuchet MS", sans-serif; box-shadow: 0 12px 30px rgba(0,0,0,.5); }
  .menu[hidden] { display: none; }
  .title { margin: 0; font: 900 20px/1 Impact, Haettenschweiler, sans-serif; letter-spacing: .06em; text-transform: uppercase; }
  .cool { border: 0; border-radius: 12px; padding: 12px; background: linear-gradient(135deg, #ff3d7f, #ffb400 50%, #22d3ee); color: #fff; font: 900 16px/1 Impact, Haettenschweiler, sans-serif; letter-spacing: .08em; text-transform: uppercase; text-shadow: 0 2px 0 rgba(0,0,0,.35); cursor: pointer; }
  .cool[aria-pressed="true"]::after { content: " ✓"; }
  .cool:hover, .cool:focus-visible { filter: brightness(1.12); outline: 2px solid #fff; outline-offset: 2px; }
  .cool:active { transform: scale(.96); }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .switch { width: 52px; height: 28px; flex: none; position: relative; border: 2px solid #fff; border-radius: 999px; background: #444; cursor: pointer; padding: 0; }
  .switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: transform 150ms; }
  .switch[aria-checked="true"] { background: #22c55e; }
  .switch[aria-checked="true"]::after { transform: translateX(24px); }
  .switch:focus-visible { outline: 2px solid #22d3ee; outline-offset: 2px; }
  .volume { display: grid; gap: 6px; }
  .volume input { width: 100%; accent-color: #22c55e; }
  .volume input:disabled { opacity: .4; }
`;

const host = document.createElement("div");
host.className = "site-settings";
const shadow = host.attachShadow({ mode: "open" });
shadow.innerHTML = `
  <style>${STYLE}</style>
  <button class="open" type="button" aria-expanded="false" aria-controls="settings-menu">Settings</button>
  <div class="menu" id="settings-menu" role="dialog" aria-label="Settings" hidden>
    <p class="title">Settings</p>
    <button class="cool" type="button">Super cool button</button>
    <div class="row">
      <span id="sound-label">Sound</span>
      <button class="switch" type="button" role="switch" data-setting="sound" aria-labelledby="sound-label"></button>
    </div>
    <label class="volume">
      <span class="row"><span>Volume</span><span class="volume-number"></span></span>
      <input type="range" min="0" max="100" step="1" />
    </label>
    <div class="row">
      <span id="corner-label">Hide corner buttons</span>
      <button class="switch" type="button" role="switch" data-setting="hideCorner" aria-labelledby="corner-label"></button>
    </div>
  </div>
`;

const openButton = shadow.querySelector<HTMLButtonElement>(".open")!;
const menu = shadow.querySelector<HTMLDivElement>(".menu")!;
const coolButton = shadow.querySelector<HTMLButtonElement>(".cool")!;
const soundSwitch = shadow.querySelector<HTMLButtonElement>('[data-setting="sound"]')!;
const cornerSwitch = shadow.querySelector<HTMLButtonElement>('[data-setting="hideCorner"]')!;
const slider = shadow.querySelector<HTMLInputElement>('input[type="range"]')!;
const volumeNumber = shadow.querySelector<HTMLSpanElement>(".volume-number")!;

// Only reload menus, so toggling never interrupts a game in progress.
if (hasSupercharge() && document.querySelector(".game-list, .big-list, .dev-hub")) {
  const row = document.createElement("div");
  row.className = "row";
  row.innerHTML = `
    <span id="charge-label">⚡ Supercharged</span>
    <button class="switch" type="button" role="switch" aria-labelledby="charge-label"></button>
  `;
  const toggle = row.querySelector("button")!;
  toggle.setAttribute("aria-checked", String(superchargeEnabled()));
  toggle.addEventListener("click", () => {
    try {
      setSuperchargeEnabled(toggle.getAttribute("aria-checked") !== "true");
      window.location.reload();
    } catch {
      row.querySelector("span")!.textContent = "Couldn't save Supercharged";
    }
  });
  coolButton.after(row);
}

function render(): void {
  coolButton.setAttribute("aria-pressed", String(settings.cool));
  document.documentElement.classList.toggle("cool-cards", settings.cool);
  if (settings.cool && document.querySelector(".game-list, .big-list")) {
    void import("./coolCards");
  }
  soundSwitch.setAttribute("aria-checked", String(settings.sound));
  cornerSwitch.setAttribute("aria-checked", String(settings.hideCorner));
  slider.value = String(settings.volume);
  slider.disabled = !settings.sound;
  volumeNumber.textContent = `${settings.volume}%`;
}

function update(change: Partial<Settings>): void {
  Object.assign(settings, change);
  save();
  render();
  applySound();
  applyCorner();
}

function setOpen(open: boolean): void {
  menu.hidden = !open;
  openButton.setAttribute("aria-expanded", String(open));
}

// Keep page shortcuts (games listening for keys or clicks) from reacting to
// clicks and typing inside the menu.
for (const type of ["click", "pointerdown", "mousedown", "keydown", "keyup"]) {
  host.addEventListener(type, (event) => event.stopPropagation());
}

openButton.addEventListener("click", () => setOpen(menu.hidden));
soundSwitch.addEventListener("click", () => update({ sound: !settings.sound }));
cornerSwitch.addEventListener("click", () => update({ hideCorner: !settings.hideCorner }));
slider.addEventListener("input", () => update({ volume: Number(slider.value) }));
coolButton.addEventListener("click", () => {
  update({ cool: !settings.cool });
});

menu.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setOpen(false);
    openButton.focus();
  }
});
document.addEventListener("click", () => setOpen(false));

// Another tab changed the settings: follow along.
window.addEventListener("storage", (event) => {
  if (event.key !== STORAGE_KEY) return;
  update(load());
});

document.body.appendChild(host);
render();
applySound();
// The Credits and message board buttons may be added after this script runs.
applyCorner();
window.addEventListener("load", applyCorner);
new MutationObserver(applyCorner).observe(document.body, { childList: true });
