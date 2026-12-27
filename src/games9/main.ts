import { installForceRefreshHotkey } from "../shared/forceRefreshHotkey";
import { installOofShortcut } from "../shared/oofShortcut";

installOofShortcut();
installForceRefreshHotkey();

interface Game {
  id: string;
  name: string;
  path: string;
  genre: string;
  blurb: string;
}

// Add new Games 9 games here (and to big-games/main.ts and vite.config.ts).
const games: Game[] = [
  {
    id: "guess-the-code",
    name: "Guess the Code",
    path: "./guess-the-code/index.html",
    genre: "Code Cracker",
    blurb: "Gold is hiding behind an old rock. No hints, just lights. Guess, guess and guess again.",
  },
  {
    id: "text-game",
    name: "Text Game",
    path: "./text-game/index.html",
    genre: "Only Text",
    blurb: "Everything is made out of text. The people, the trees, even the sun. People text you. Pick the best reply and win stars.",
  },
];

const list = document.querySelector<HTMLUListElement>("#game-list")!;
list.innerHTML = games.length
  ? games
      .map(
        (game) => `
    <li>
      <a class="game-card" data-game-id="${game.id}" href="${game.path}" aria-label="${game.name}">
        <span class="game-card-top"><span class="game-tag">${game.genre}</span><span class="game-arrow">→</span></span>
        <span class="game-title">${game.name}</span>
        <span class="game-blurb">${game.blurb}</span>
      </a>
    </li>`
      )
      .join("")
  : `<li class="empty-spot"><span class="game-title">???</span><span class="game-blurb">The first game goes here. Oscar is thinking.</span></li>`;

// Every pet fills one heart. Nine hearts and the cat is so happy it floats up
// on cloud nine, then it comes back down for more.
const HEARTS = 9;
const cat = document.querySelector<HTMLButtonElement>("#nine-cat")!;
const says = document.querySelector<HTMLElement>("#cat-says")!;
const heartRow = document.querySelector<HTMLElement>("#love")!;
const purrs = [
  "Oh! Hello.",
  "Purr.",
  "Purrrr.",
  "A little to the left...",
  "Yes. Right there.",
  "Purrrrrrrrr!",
  "You're good at this.",
  "ONE MORE! ONE MORE!",
  "I'M ON CLOUD NINE!",
];
let love = 0;
let smiling = 0;

function showLove(): void {
  heartRow.innerHTML = Array.from({ length: HEARTS }, (_, i) => `<span class="${i < love ? "" : "is-empty"}">♥</span>`).join("");
  heartRow.setAttribute("aria-label", `${love} of ${HEARTS} hearts`);
  cat.classList.toggle("is-on-cloud", love === HEARTS);
}

cat.addEventListener("click", () => {
  window.clearTimeout(smiling);
  if (love === HEARTS) {
    love = 0;
    cat.classList.remove("is-happy");
    says.textContent = "That was the best. Pet me again?";
  } else {
    love++;
    says.textContent = purrs[love - 1]!;
    cat.classList.add("is-happy");
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      cat.animate([{ transform: "none" }, { transform: "scale(1.06, .92)" }, { transform: "scale(.97, 1.05)" }, { transform: "none" }], 350);
      const heart = document.createElement("span");
      heart.className = "pet-heart";
      heart.textContent = "♥";
      heart.style.left = `${20 + Math.random() * 60}%`;
      heart.addEventListener("animationend", () => heart.remove());
      cat.append(heart);
    }
    smiling = window.setTimeout(() => cat.classList.remove("is-happy"), 1200);
  }
  showLove();
});
showLove();

// The floor is the cat's scratching post. Every click leaves claw marks right
// where you clicked, and the ninth one shreds it. Then a fresh one drops in.
const floor = document.querySelector<HTMLButtonElement>("#trap-floor-9")!;
const floorLabel = document.querySelector<HTMLElement>("#floor-label")!;
let scratches = 0;
let shredded = false;

floor.addEventListener("click", (event) => {
  if (shredded) return;
  scratches++;
  const box = floor.getBoundingClientRect();
  // Pressing it with the keyboard has no position, so scratch somewhere random.
  const x = event.detail ? event.clientX - box.left : box.width * (0.1 + Math.random() * 0.8);
  const y = event.detail ? event.clientY - box.top : box.height / 2;
  const mark = document.createElement("span");
  mark.className = "claw-mark";
  mark.style.left = `${x}px`;
  mark.style.top = `${y}px`;
  mark.style.rotate = `${Math.random() * 50 - 25}deg`;
  mark.innerHTML = "<i></i><i></i><i></i>";
  floor.append(mark);

  if (scratches < 9) {
    floorLabel.textContent = scratches < 4 ? "OOH, THAT'S THE SPOT" : scratches < 7 ? "OK, EASY WITH THE CLAWS" : "I'M HANGING BY A THREAD!";
    return;
  }
  shredded = true;
  floorLabel.textContent = "RRRRIP!";
  floor.classList.add("is-shredded");
  window.setTimeout(() => {
    floor.querySelectorAll(".claw-mark").forEach((old) => old.remove());
    floor.classList.replace("is-shredded", "is-new");
    floorLabel.textContent = "NEW FLOOR! SCRATCH ME!";
    scratches = 0;
    shredded = false;
  }, 1300);
  window.setTimeout(() => floor.classList.remove("is-new"), 1800);
});
