import { Count } from "./count";
import tabbyUrl from "./tabby.png";

const bed = document.querySelector<HTMLButtonElement>("#bed")!;
const canvas = document.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;
const counter = document.querySelector<HTMLElement>("#fur")!;
const rates = document.querySelector<HTMLElement>("#rates")!;
const hire = document.querySelector<HTMLButtonElement>("#hire")!;
const buy = document.querySelector<HTMLButtonElement>("#buy")!;
const price = document.querySelector<HTMLElement>("#price")!;
const cost = document.querySelector<HTMLElement>("#cost")!;
const quantity = document.querySelector<HTMLElement>("#quantity")!;
const cosmos = document.querySelector<HTMLElement>("#cosmos")!;
const portal = document.querySelector<HTMLElement>("#portal")!;
const kittens = document.querySelector<HTMLElement>("#kittens")!;
const crowd = document.querySelector<HTMLElement>("#crowd")!;
const ladyRate = document.querySelector<HTMLElement>("#lady-rate")!;
const tiers = [
  { id: "dimension", key: "dimensions", name: "Cat Dimension", icon: "🌀", price: 10_000n, cats: 10n },
  { id: "universe", key: "universes", name: "Cat Universe", icon: "🌌", price: 1_000_000n, cats: 1_000n },
  { id: "multiverse", key: "multiverses", name: "Cat Multiverse", icon: "🪐", price: 100_000_000n, cats: 100_000n },
] as const;
type Tier = typeof tiers[number];
const visibleCats = 10;
const ladyPrice = 10n;
const breadPrice = 100n;
const brushPrice = 1000n;
const brush = document.querySelector<HTMLButtonElement>("#toothbrush")!;
const brushLabel = document.querySelector<HTMLElement>("#brush-price")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const tabby = new Image();
const key = "pet-the-cat-shop";
const batch = document.querySelector<HTMLSelectElement>("#batch")!;

function formatCount(value: bigint | Count): string {
  return Count.from(value).format();
}

for (let amount = 1n; amount <= 10n ** 100n; amount *= 10n) {
  batch.add(new Option("× " + formatCount(amount), String(amount)));
}
let amount = 1n;
batch.onchange = () => {
  amount = BigInt(batch.value);
  display();
};

let fur = Count.from(0n);
let ladies = Count.from(0n);
const counts = { dimensions: Count.from(0n), universes: Count.from(0n), multiverses: Count.from(0n) };
let breadstick = false;
let toothbrush = false;

function furPerClick(): bigint {
  return toothbrush ? 100n : breadstick ? 10n : 1n;
}

try {
  const saved = localStorage.getItem(key);
  if (saved === null) {
    // The original version granted a permanent helper at ten fur.
    fur = Count.from(localStorage.getItem("pet-the-cat-fur"));
    if (!fur.below(ladyPrice)) ladies = Count.from(1n);
  } else {
    const state = JSON.parse(saved);
    fur = Count.from(state.fur);
    ladies = Count.from(state.ladies);
    for (const tier of tiers) counts[tier.key] = Count.from(state[tier.key]);
    breadstick = state.breadstick === true;
    toothbrush = state.toothbrush === true;
  }
} catch { /* Play without storage. */ }

let lastPet = -Infinity;
let lastAuto = performance.now();
let frame = 0;
const hearts: { x: number; y: number; start: number }[] = [];

function save(): void {
  try {
    localStorage.setItem(key, JSON.stringify(
      { fur, ladies, ...counts, breadstick, toothbrush },
      (_, value) => typeof value === "bigint" ? String(value) : value,
    ));
  } catch { /* Keep playing even when storage is full. */ }
}

function totalCats(): Count {
  return tiers.reduce((sum, tier) => sum.plus(counts[tier.key].times(tier.cats)), Count.from(0n));
}

function perLady(cats = totalCats()): Count {
  return cats.zero ? Count.from(1n) : cats;
}

const refund = document.querySelector<HTMLInputElement>("#refund")!;
document.querySelector(".mode")!.addEventListener("change", display);

function helperAmount(owned: Count): bigint {
  return refund.checked ? owned.cappedAt(amount) : amount;
}

function helperLabel(action: string, unitPrice: bigint, units: bigint): string {
  if (!units) return "Not owned";
  const verb = refund.checked ? "Refund" : action;
  return `${verb} × ${formatCount(units)} · ${refund.checked ? "+" : ""}${formatCount(unitPrice * units)} fur`;
}

function display(): void {
  const selling = refund.checked;
  counter.textContent = formatCount(fur) + " fur";
  counter.title = fur.exact() + " fur";
  rates.textContent = `${furPerClick()} fur per click · ${formatCount(ladies.times(perLady()))} fur per second`;
  quantity.textContent = formatCount(ladies);
  cost.textContent = helperLabel("Hire", ladyPrice, helperAmount(ladies));
  const cats = totalCats();
  for (const { tier, button, count, boost, label } of portalButtons) {
    const units = helperAmount(counts[tier.key]);
    const change = tier.cats * units;
    const after = cats.plus(selling ? -change : change);
    button.disabled = selling ? !units : fur.below(tier.price * amount);
    label.textContent = helperLabel("Open", tier.price, units);
    count.textContent = formatCount(counts[tier.key]);
    boost.textContent = selling && button.disabled
      ? ""
      : `${selling ? "−" : "+"}${formatCount(change)} cats · ${formatCount(perLady(after))} fur/sec each after ${selling ? "refund" : "purchase"}`;
  }
  ladyRate.textContent = `${formatCount(perLady())} fur per second each`;
  if (crowd.dataset["total"] !== cats.exact()) {
    crowd.dataset["total"] = cats.exact();
    crowd.textContent = !cats.zero ? `${formatCount(cats)} cats from across the cosmos` : "";
    kittens.hidden = cats.zero;
  }
  hire.disabled = selling ? ladies.zero : fur.below(ladyPrice * amount);
  if (selling) {
    buy.disabled = !breadstick;
    brush.disabled = !toothbrush;
    price.textContent = breadstick ? `Refund · +${breadPrice} fur` : "Not owned";
    brushLabel.textContent = toothbrush ? `Refund · +${formatCount(brushPrice)} fur` : "Not owned";
    return;
  }
  buy.disabled = breadstick || toothbrush || fur.below(breadPrice);
  price.textContent = breadstick ? "Owned ✓" : toothbrush ? "Surpassed" : `Buy · ${breadPrice} fur`;
  brush.disabled = toothbrush || fur.below(brushPrice);
  brushLabel.textContent = toothbrush ? "Owned ✓" : `Buy · ${formatCount(brushPrice)} fur`;
}

const portalButtons = tiers.map(tier => {
  const button = document.createElement("button");
  button.id = tier.id;
  button.innerHTML = `
    <span class="icon" aria-hidden="true">${tier.icon}</span>
    <span>${tier.name}<small></small><strong></strong></span>
    <span class="portal-count"></span>`;
  const count = button.querySelector<HTMLElement>(".portal-count")!;
  const label = button.querySelector("strong")!;
  const boost = button.querySelector("small")!;
  button.onclick = () => {
    if (button.disabled) return;
    autoPet();
    const first = totalCats().zero;
    const delta = refund.checked ? -helperAmount(counts[tier.key]) : amount;
    fur = fur.plus(-tier.price * delta);
    counts[tier.key] = counts[tier.key].plus(delta);
    display();
    save();
    if (delta > 0n) dropCats(tier, first, tier.cats * delta);
  };
  cosmos.append(button);
  return { tier, button, count, boost, label };
});

// Represent the latest litter, keeping the full count even after many purchases.
const coats = ["#ffc472", "#b3a3ce", "#fff5de", "#85869f", "#ee997b"];
for (let i = 0; i < visibleCats; i++) {
  const kitten = document.createElement("span");
  kitten.style.color = coats[i % coats.length]!;
  kitten.innerHTML = `<svg viewBox="0 0 64 76">
    <g stroke="#251833" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
      <path d="M40 65Q65 65 57 43" stroke="currentColor" stroke-width="8" fill="none"/>
      <path fill="currentColor" d="M15 68Q10 27 31 30T49 68Z"/>
      <path fill="currentColor" d="M6 30L8 4L23 14Q32 11 41 14L56 4L58 30Q59 48 32 48T6 30Z"/>
      <path fill="#fa8d9b" stroke="none" d="M11 21L12 11L20 17ZM53 21L52 11L44 17Z"/>
      <path fill="none" d="M16 30q4 -6 8 0m16 0q4 -6 8 0M28 36q4 6 8 0M25 62v6m14 -6v6"/>
      <path stroke="${i % 2 ? "#72ebcf" : "#ff779a"}" stroke-width="5" d="M20 49h24"/>
    </g>
    <circle cx="32" cy="52" r="4" fill="#ffe280"/>
  </svg>`;
  kittens.append(kitten);
}

function dropCats(tier: Tier, first: boolean, added: bigint): void {
  if (reduced.matches) return;
  if (portal.getBoundingClientRect().top < 0) bed.scrollIntoView({ block: "center" });
  portal.getAnimations().forEach(animation => animation.cancel());
  portal.className = tier.id;
  portal.textContent = "+" + formatCount(added) + " cats";
  portal.animate([
    { transform: "scale(0)", opacity: 0 },
    { transform: "scale(1.1)", opacity: 1, offset: .15 },
    { transform: "scale(1)", opacity: 1, offset: .82 },
    { transform: "scale(0)", opacity: 0 },
  ], { duration: 1650 });
  const origin = portal.getBoundingClientRect();
  const centerX = origin.left + origin.width / 2;
  const centerY = origin.top + origin.height / 2;
  Array.from(kittens.children).forEach((kitten, i) => {
    const target = kitten.getBoundingClientRect();
    const spread = tier.id === "multiverse" ? (i % 3 - 1) * origin.width * .45 : 0;
    const dx = centerX + spread - target.left - target.width / 2;
    const dy = centerY - target.top - target.height / 2;
    const falling = document.createElement("span");
    falling.append(kitten.firstElementChild!.cloneNode(true));
    falling.className = "falling";
    kitten.appendChild(falling);
    const flight = falling.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(.25)`, opacity: 0 },
      { transform: `translate(${dx * .7}px, ${dy * .92}px) rotate(${i % 2 ? 22 : -22}deg)`, opacity: 1, offset: .25, easing: "ease-in" },
      { transform: "translateY(0) scale(1.15,.8)", offset: .78 },
      { transform: "translateY(-14px)", offset: .9 },
      { transform: "none" },
    ], { duration: 850, delay: 170 + i * 110, fill: "backwards" });
    flight.onfinish = () => falling.remove();
    if (first) kitten.firstElementChild!.animate(
      [{ opacity: 0 }, { opacity: 0 }], { duration: 1020 + i * 110 });
  });
}

hire.onclick = () => {
  if (hire.disabled) return;
  if (ladies.zero) lastAuto = performance.now();
  else autoPet();
  const delta = refund.checked ? -helperAmount(ladies) : amount;
  fur = fur.plus(-ladyPrice * delta);
  ladies = ladies.plus(delta);
  display();
  save();
};

buy.onclick = () => {
  if (buy.disabled) return;
  fur = fur.plus(refund.checked ? breadPrice : -breadPrice);
  breadstick = !refund.checked;
  display();
  save();
};

brush.onclick = () => {
  if (brush.disabled) return;
  fur = fur.plus(refund.checked ? brushPrice : -brushPrice);
  toothbrush = !refund.checked;
  display();
  save();
};

function draw(now: number): void {
  frame = 0;
  if (!tabby.naturalWidth) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const elapsed = Math.max(0, now - lastPet);
  const squish = !reduced.matches && elapsed < 240 ? Math.sin(Math.PI * elapsed / 240) * .19 : 0;
  // Keep the cat's paws planted while the back moves down.
  ctx.save();
  ctx.translate(460, 460);
  ctx.scale(1, 1 - squish);
  ctx.drawImage(tabby, -400, -400, 800, 450);
  ctx.restore();
  ctx.textAlign = "center";
  ctx.font = "bold 42px Georgia";
  ctx.fillStyle = "#9177b2";
  ctx.fillText("z", 172, 145);
  ctx.fillText("Z", 213, 106);
  for (let i = hearts.length - 1; i >= 0; i--) {
    const heart = hearts[i]!;
    const age = Math.max(0, now - heart.start) / 760;
    if (age >= 1) {
      hearts.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = 1 - age;
    ctx.font = "bold 52px Arial";
    ctx.fillStyle = "#f8447a";
    ctx.fillText("♥", heart.x, heart.y - age * 120);
  }
  ctx.globalAlpha = 1;
  if (elapsed < 240 || hearts.length) frame = requestAnimationFrame(draw);
}

function pet(x: number, y: number): void {
  const now = performance.now();
  fur = fur.plus(furPerClick());
  lastPet = now;
  if (!reduced.matches) hearts.push({ x, y, start: now });
  display();
  save();
  if (!frame) frame = requestAnimationFrame(draw);
}

function autoPet(): void {
  if (ladies.zero) return;
  const now = performance.now();
  const pets = Math.floor((now - lastAuto) / 1000);
  if (!pets) return;
  fur = fur.plus(ladies.times(perLady()).times(BigInt(pets)));
  lastAuto += pets * 1000;
  display();
  save();
  if (!reduced.matches && now - lastPet >= 900 && !document.hidden) {
    lastPet = now;
    hearts.push({ x: 620, y: 160, start: now });
    if (!frame) frame = requestAnimationFrame(draw);
  }
}

let pointer: number | undefined;
let x = 0;
let y = 0;
bed.onpointerdown = event => {
  if (event.button !== 0 || pointer !== undefined) return;
  pointer = event.pointerId;
  bed.setPointerCapture(pointer);
  x = event.clientX;
  y = event.clientY;
  stroke();
};
function stroke(): void {
  const rect = canvas.getBoundingClientRect();
  const px = (x - rect.left) * canvas.width / rect.width;
  const py = (y - rect.top) * canvas.height / rect.height;
  if (px >= 0 && px <= canvas.width && py >= 0 && py <= canvas.height) pet(px, py);
}
bed.onpointermove = event => {
  if (event.pointerId !== pointer || Math.hypot(event.clientX - x, event.clientY - y) < 45) return;
  x = event.clientX;
  y = event.clientY;
  stroke();
};
bed.onlostpointercapture = () => { pointer = undefined; };
bed.onclick = event => {
  if (event.detail === 0) pet(460, 200);
};
window.addEventListener("pagehide", save);
tabby.onload = () => draw(performance.now());
tabby.src = tabbyUrl;
display();
window.setInterval(autoPet, 100);
