import { isFish, landKinds, onLand } from "./evolution";
import { World, clamp } from "./world";
import { createView } from "./view";

const world = new World();
const canvas = document.querySelector("canvas")!;
const draw = createView(canvas, world);
const nameField = document.querySelector("input")!;
const time = document.querySelector<HTMLElement>("#time")!;
const report = document.querySelector<HTMLElement>("#report")!;
const speeds = document.querySelector<HTMLElement>("#speeds")!;
const readings = document.querySelector<HTMLElement>("#readings")!;
let speed = 1;

function resizeName() {
  nameField.style.width = Math.max(5, (nameField.value || nameField.placeholder).length * .59 + 1) + "em";
}
nameField.oninput = resizeName;
nameField.onkeydown = e => { if (e.key === "Enter") nameField.blur(); };
resizeName();

for (const rate of [.1, .5, 1, 2, 5, 20]) {
  const button = document.createElement("button");
  button.textContent = rate + "×";
  button.setAttribute("aria-pressed", String(rate === speed));
  button.onclick = () => {
    speed = rate;
    for (const other of speeds.children) other.setAttribute("aria-pressed", String(other === button));
  };
  speeds.append(button);
}

const stats = [
  ["Temperature", "#ffc079", () => world.temp, "°C"],
  ["Liquid water", "#68caff", () => world.water * 100, "%"],
  ["Ice", "#c1edff", () => world.ice * 100, "%"],
  ["Land plants", "#82edac", () => world.plants * 100, "%"],
  ["Oxygen", "#b7a2ff", () => world.oxygen * 100, "%"],
  ["CO₂", "#ffa9c9", () => world.carbon * 1000, " ppm"],
] as const;
const updateStats = stats.map(([title, color, value, unit]) => {
  const item = document.createElement("div");
  item.className = "reading";
  item.style.setProperty("--color", color);
  item.innerHTML = title + '<strong></strong><meter min="0" max="1"></meter>';
  readings.append(item);
  const meter = item.querySelector("meter")!;
  const number = item.querySelector("strong")!;
  meter.setAttribute("aria-label", title);
  return () => {
    const v = value();
    number.textContent = v.toFixed(unit === " ppm" ? 0 : 1) + unit;
    meter.value = clamp(unit === "°C" ? (v + 50) / 130 : v / (unit === " ppm" ? 1200 : 100));
    meter.setAttribute("aria-valuetext", number.textContent);
  };
});

const closer = document.querySelector<HTMLButtonElement>("#in")!;
const farther = document.querySelector<HTMLButtonElement>("#out")!;
const dive = document.querySelector<HTMLButtonElement>("#dive")!;
const scale = document.querySelector<HTMLOutputElement>("#zoom")!;
let zoom = 1;
type Habitat = "planet" | "ocean" | "land";
let habitat: Habitat = "planet";
const controls = { planet: document.querySelector<HTMLButtonElement>("#planet")!, ocean: dive, land: document.querySelector<HTMLButtonElement>("#land")! };
const descriptions = {
  planet: "Rotating planet. Click to zoom and drag to explore.",
  ocean: "Ocean life with evolving cells, fish, coral and sharks.",
  land: "Coastal habitat for amphibians, reptiles, mammals and birds.",
};
let focusX = 0;
let focusY = 0;

function setView(level: number, view: Habitat) {
  if (habitat !== view) focusX = focusY = 0;
  habitat = view;
  const maxZoom = view === "planet" ? 8 : 4;
  zoom = clamp(level, 1, maxZoom);
  if (zoom === 1) focusX = focusY = 0;
  closer.disabled = zoom === maxZoom;
  farther.disabled = zoom === 1 && view === "planet";
  scale.value = zoom + "×";
  for (const [key, button] of Object.entries(controls)) button.setAttribute("aria-pressed", String(key === view));
  canvas.parentElement!.classList.toggle("close", view !== "planet" || zoom > 1);
  canvas.setAttribute("aria-label", descriptions[view]);
  refresh();
}

function zoomBy(direction: number) {
  if (direction < 0 && zoom === 1) setView(1, "planet");
  else setView(zoom * (direction > 0 ? 2 : .5), habitat);
}
closer.onclick = () => zoomBy(1);
farther.onclick = () => zoomBy(-1);
for (const view of Object.keys(controls) as Habitat[]) controls[view].onclick = () => setView(1, view);
window.addEventListener("keydown", e => {
  if (e.target === nameField || e.ctrlKey || e.metaKey) return;
  if (e.key === "+" || e.key === "=") zoomBy(1);
  if (e.key === "-") zoomBy(-1);
  if (e.key === "Escape") setView(1, "planet");
});

let pointer: { id: number; x: number; y: number; moved: boolean } | undefined;
function globeRadius() { return Math.min(canvas.clientHeight * .335, canvas.clientWidth * .32); }
canvas.onpointerdown = e => {
  if (e.button !== 0 || pointer) return;
  canvas.setPointerCapture(e.pointerId);
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
};
canvas.onpointermove = e => {
  if (!pointer || pointer.id !== e.pointerId) return;
  const dx = e.clientX - pointer.x;
  const dy = e.clientY - pointer.y;
  if (!pointer.moved && Math.hypot(dx, dy) < 5) return;
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: true };
  if (zoom === 1) return;
  focusX = clamp(focusX - dx / (zoom * (habitat !== "planet" ? canvas.clientWidth / 2 : globeRadius())), -.9, .9);
  focusY = clamp(focusY - dy / (zoom * (habitat !== "planet" ? canvas.clientHeight / 2 : globeRadius())), -.9, .9);
};
canvas.onlostpointercapture = () => { pointer = undefined; };
canvas.onpointerup = e => {
  if (!pointer || pointer.id !== e.pointerId || pointer.moved) return;
  if (closer.disabled) return;
  if (habitat !== "planet") {
    const bounds = canvas.getBoundingClientRect();
    focusX = clamp(focusX + ((e.clientX - bounds.left) * 2 / bounds.width - 1) / zoom, -.85, .85);
    focusY = clamp(focusY + ((e.clientY - bounds.top) * 2 / bounds.height - 1) / zoom, -.85, .85);
  } else {
    const bounds = canvas.getBoundingClientRect();
    focusX = clamp(focusX + (e.clientX - bounds.left - bounds.width / 2) / (zoom * globeRadius()), -.85, .85);
    focusY = clamp(focusY + (e.clientY - bounds.top - bounds.height * .52) / (zoom * globeRadius()), -.85, .85);
  }
  zoomBy(1);
};
let lastWheel = -Infinity;
canvas.addEventListener("wheel", e => {
  if (e.ctrlKey || e.metaKey || (e.deltaY > 0 && farther.disabled)) return;
  e.preventDefault();
  if (e.timeStamp - lastWheel < 220) return;
  zoomBy(e.deltaY < 0 ? 1 : -1);
  lastWheel = e.timeStamp;
}, { passive: false });

const ecology = document.querySelector<HTMLElement>("#ecology")!;
const population = document.querySelector<HTMLElement>("#population")!;
const mutation = document.querySelector<HTMLElement>("#mutation")!;
const discoveries = (["coral", "fish", "shark", ...landKinds] as const).map(kind => {
  const entry = document.createElement("div");
  entry.innerHTML = `<b>${kind}</b><span></span>`;
  document.querySelector("#species")!.append(entry);
  const status = entry.querySelector("span")!;
  return () => {
    const life = world.life;
    const day = kind === "fish" ? life.firstFishDay : life.discoveries.get(kind);
    const count = life.population.filter(c => kind === "fish" ? isFish(c.genes) : c.genes.branch === kind).length;
    entry.classList.toggle("alive", count > 0);
    status.textContent = day ? `Day ${day} · ${count ? count + " alive" : "extinct"}` : "Undiscovered";
  };
});

function wadingHint() {
  if (!world.life.population.length) return "Life has died out.";
  if (world.plants < .005) return "Waiting for plants to spread along the shore.";
  return "No land animals yet. Fish can evolve amphibious offspring.";
}

function refresh() {
  time.textContent = "Day " + Math.floor(world.day + 1).toLocaleString();
  const life = world.life;
  const generation = Math.max(0, ...life.population.map(cell => cell.generation));
  const fish = life.population.filter(cell => isFish(cell.genes));
  const hunters = life.population.filter(cell => cell.behavior === "hunting").length;
  const oxygen = Math.round(life.dissolved * 100);
  const land = life.population.filter(c => onLand(c.genes));
  const count = (kind: string) => life.population.filter(c => c.genes.branch === kind).length;
  const lines = new Set(life.population.map(cell => cell.lineage)).size;
  ecology.textContent = `${fish.length} fish · ${count("shark")} sharks · ${count("coral")} coral · ${land.length} on land`;
  discoveries.forEach(update => update());
  population.textContent = `${life.population.length} organisms · Gen ${generation} · ${life.mutations} mutations`;
  mutation.textContent = life.latest;
  mutation.style.color = life.latestColor;
  const ocean = life.population.length === land.length ? "Ocean life has died out" :
    `Water O₂ ${oxygen}% of initial · ${hunters} hunting · ${life.meals} prey eaten`;
  const shore = land.length ? landKinds.filter(kind => count(kind)).map(kind => kind + " × " + count(kind)).join(" · ")
    : wadingHint();
  const scene = habitat === "land" ? shore : ocean;
  const text = habitat === "planet" ? world.report() : (world.elapsed < 16 ? world.event + " · " : "") + scene;
  population.title = lines + " living lineages · Gold rings mark mutations";
  if (report.textContent !== text) report.textContent = text;
  report.classList.toggle("active", world.elapsed < 16);
  updateStats.forEach(update => update());
}
document.querySelector<HTMLButtonElement>("#disaster")!.onclick = () => {
  world.disaster();
  refresh();
};

let last = performance.now();
let remainder = 0;
function animate(now: number) {
  requestAnimationFrame(animate);
  if (now - last < 32) return;
  remainder += Math.min(250, now - last) * speed / 1000;
  last = now;
  if (remainder >= .25) {
    while (remainder >= .25) {
      world.step();
      remainder -= .25;
    }
    refresh();
  }
  draw(remainder, zoom, focusX, focusY, habitat);
}
setView(1, "planet");
requestAnimationFrame(animate);
