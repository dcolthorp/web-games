import { hubArt } from "./hubArt";
import "./coolCards.css";

// Each scene uses the same 240 × 80 stage. The parent link still owns all input.
const scenes: Record<string, [string, string]> = {
  "a-hard-easy-game": ["#6dd3ff", chase()],
  "oscars-untitled-maze-game": ["#40ffb7", `
    <path stroke="currentColor" opacity=".6" stroke-width="4" fill="none"
      d="M0 12H42V34H68V12H145V34H170V12H240M20 12V54H88V32H120V54H200V32H222V54H240M0 70H56M78 70H146V54M168 70H240"/>
    <path class="cool-route" fill="none" stroke="white" stroke-width="4" d="M6 40V62H68V44H78V22H134V44H183V22H233"/>
    <circle cx="6" cy="40" r="5" fill="#ff5882"/><path fill="#ffd447" d="M229 12l10 10-10 10-10-10Z"/>`],
  "tamagotchi-monster": ["#ff8dc5", `
    <g class="cool-bob" fill="currentColor">
      <path d="M83 64V35H91V12H101V19H110V25H130V19H139V12H149V35H157V64H145V71H133V65H107V71H95V64Z"/>
      <path fill="#230e35" d="M99 36h8v11h-8zM133 36h8v11h-8zM112 50h5v4h6v-4h5v8h-16z"/>
      <path fill="white" d="M99 36h4v4h-4zM133 36h4v4h-4z"/>
    </g>
    <path fill="#ff4379" d="M38 28h8v5h5v-5h8v12L49 50 38 40ZM185 19h8v5h5v-5h8v12l-10 10-11-10Z"/>`],
  "a-kids-life": ["#ffca48", `
    <circle fill="currentColor" cx="180" cy="28" r="18"/>
    <path fill="#269c83" d="M0 55Q60 20 128 54Q200 22 240 50V80H0Z"/>
    <path fill="#ffe9c5" d="M85 70V40L118 13L151 40V70Z"/>
    <path fill="#ff6054" d="M72 42L118 5L164 42H149L118 18L87 42Z"/>
    <path fill="#25314d" d="M110 70V46H126V70M92 45H103V56H92ZM133 45H144V56H133Z"/>
    <path class="cool-bob" fill="white" d="M20 23q0-8 10-8q11-20 23 0q10 0 10 8Z"/>`],
};

function chase(): string {
  const skulls = ["#f3e6ff", "#ff667f", "#ffd84f"].map((color, i) => `
    <g transform="translate(${30 + 39 * i} ${i === 1 ? 24 : 49})">
      <g class="cool-bob" style="animation-delay:-${i * .35}s">
        <circle r="14" fill="${color}"/><path fill="${color}" d="M-9 5H9V18H-9Z"/>
        <path fill="#1a1024" d="M-10-5L-2-2V3H-9ZM10-5L2-2V3H9ZM-5 12H-2V18H-5ZM2 12H5V18H2Z"/>
      </g>
    </g>`).join("");
  return `<g class="cool-chase">${skulls}
    <g class="cool-runner">
      <path class="cool-bolt" stroke="currentColor" stroke-width="5" fill="none" d="M106 26L141 42L134 29L169 45L161 31L198 39"/>
      <path stroke="white" stroke-width="2" fill="none" d="M106 26L141 42L134 29L169 45L161 31L198 39"/>
      <circle cx="198" cy="39" r="14" fill="currentColor"/><circle cx="198" cy="39" r="5" fill="#07111d"/>
    </g></g>`;
}

function decorate(): void {
  document.querySelectorAll<HTMLAnchorElement>(".game-list a.game-card, .big-list a.big-card").forEach(card => {
    if (card.querySelector(".cool-scene")) return;
    const id = card.dataset["gameId"] ?? new URL(card.href).pathname.split("/").at(-2) ?? "";
    const design = scenes[id] ?? hubArt[id];
    if (!design) return;
    const [color, art] = design;
    const scene = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    scene.setAttribute("viewBox", "0 0 240 80");
    scene.setAttribute("aria-hidden", "true");
    scene.classList.add("cool-scene");
    if (hubArt[id]) {
      scene.style.background = id === "game-time" && card.matches(".big-card") ? "#fff0cc" : color;
      scene.style.boxShadow = "none";
    } else {
      scene.style.color = color;
    }
    scene.innerHTML = art;
    card.prepend(scene);
  });
}

decorate();
const list = document.querySelector(".game-list, .big-list");
if (list) new MutationObserver(decorate).observe(list, { childList: true });
