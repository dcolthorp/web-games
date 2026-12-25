export const chapters = [
  {
    name: "The laboratory",
    story: "The alarm cuts out. A green light marks the back door. Stand beside a striped gate and lift it with your mind.",
    map: [
      "#############",
      "#S..#...#..E#",
      "###.#.#.#.###",
      "#...G.#.G...#",
      "#.###W###.#.#",
      "#...#...#.#.#",
      "#.W.#.#...#.#",
      "#############",
    ],
  },
  {
    name: "The pine trail",
    story: "Cold air. Wet pine needles. Through the trees you hear a radio calling for Eleven. Follow the green light.",
    map: [
      "#############",
      "#...#..W#...#",
      "#.#.G.#.#.#E#",
      "#.#.#.#.G.#.#",
      "#...#.###...#",
      "#.#.#.....#.#",
      "#S#W#..#..#W#",
      "#############",
    ],
  },
  {
    name: "The radio tower",
    story: "A voice crackles over the radio. “Follow the neon burger sign. We’ll meet you there.”",
    map: [
      "#############",
      "#S.G..#W..#E#",
      "#.###.#.#.#.#",
      "#.W.#.G.#.G.#",
      "###.#.#.#.#.#",
      "#...#.#.#.#.#",
      "#.....#...#W#",
      "#############",
    ],
  },
  {
    name: "Benny's Burger's",
    story: "Sneak past Benny and enter the kitchen for the fries! Press Space to freeze him.",
    map: [
      "#############",
      "#...#...#KKF#",
      "#.#...#.#KKK#",
      "#...P...#D###",
      "#.#.#.#...#.#",
      "#.#...#.#...#",
      "#S..#.....#.#",
      "#############",
    ],
  },
  {
    name: "The walk home",
    story: "Follow the path through the pines to Mike, Dustin, and Lucas on the porch.",
    map: [
      "#############",
      "#############",
      "########...E#",
      "########.####",
      "#S.......####",
      "#############",
      "#############",
      "#############",
    ],
  },
  {
    name: "The pillow fort",
    story: "Walk into the pillow fort beside the couch to sit down.",
    map: [
      "#############",
      "#.....T.....#",
      "#...........#",
      "#...........#",
      "#...........#",
      "#...........#",
      "#.....S.....#",
      "#############",
    ],
  },
  {
    name: "The ride to school",
    story: "Eleven rides on Mike’s bike. Follow Dustin and Lucas to school. Steer up and down to dodge the cones.",
    map: [
      "#############",
      "#.....C....E#",
      "#S..C...C..E#",
      "#.C.......CE#",
      "#############",
    ],
  },
];

export function newChapter(index: number, stamina = 100, eggos = 0) {
  const chapter = chapters[index]!;
  const tiles = chapter.map.join("").split("");
  const position = tiles.indexOf("S");
  tiles[position] = ".";
  const people: number[] = [];
  tiles.forEach((tile, i) => {
    if (tile === "P") {
      people.push(i);
      tiles[i] = ".";
    }
  });
  return { people, steps: 0, frozen: 0, diner: tiles.includes("F"), tiles, position, stamina, eggos, message: chapter.story, status: "playing" as "playing" | "fainted" | "escaped" | "caught" };
}

const directions: Record<string, number> = {
  ArrowUp: -13, ArrowDown: 13, ArrowLeft: -1, ArrowRight: 1,
  KeyW: -13, KeyS: 13, KeyA: -1, KeyD: 1,
};

type Game = ReturnType<typeof newChapter>;

// The distance field guides Benny around the booths toward Eleven.
function chase(game: Game) {
  const moves = [-13, 13, -1, 1];
  const queue = [game.position];
  const distances = game.tiles.map(() => Infinity);
  distances[game.position] = 0;
  for (const cell of queue) {
    for (const delta of moves) {
      const next = cell + delta;
      if (game.tiles[next] === "#" || distances[next] !== Infinity) continue;
      distances[next] = distances[cell]! + 1;
      queue.push(next);
    }
  }
  for (const [i, cell] of game.people.entries()) {
    const next = moves.map(delta => cell + delta).find(candidate =>
      distances[candidate]! < distances[cell]! && !game.people.includes(candidate));
    if (next !== undefined) game.people[i] = next;
  }
}

function dinerStep(game: Game) {
  game.steps++;
  if (game.frozen > 0) {
    game.frozen--;
    game.message = game.frozen ? `Frozen for ${game.frozen} more steps. Run!` : "Benny’s moving again!";
    return;
  }
  if (!game.people.includes(game.position) && game.steps % 2 === 0) chase(game);
  if (game.people.includes(game.position)) {
    game.status = "caught";
    game.message = "Benny caught you! Try another aisle or freeze him.";
  }
}

export function act(game: ReturnType<typeof newChapter>, key: string) {
  if (game.status !== "playing") return;
  const { position, tiles } = game;
  if (key === "KeyR") {
    game.stamina = Math.min(100, game.stamina + 25);
    game.message = "You stop to catch your breath.";
    return;
  }
  const ride = tiles.includes("C");
  if (ride && key === "Space") return;
  if (key === "Space" && tiles.includes("T")) {
    if (tiles[position] === "T") game.status = "escaped";
    else game.message = "Walk to the pillow fort under the lights to sit down.";
    return;
  }
  if (key === "Space" && game.diner) {
    if (game.frozen) return;
    game.stamina -= 30;
    game.frozen = 6;
    game.message = "Benny is frozen for 6 steps! Slip past him.";
  } else if (key === "Space") {
    const gate = [1, -1, 13, -13].map(d => position + d).find(i => tiles[i] === "G");
    if (gate === undefined) {
      game.message = "Stand next to a striped gate to lift it.";
      return;
    }
    game.stamina -= 30;
    tiles[gate] = ".";
    game.message = "The gate rises. Go!";
  } else {
    const delta = directions[key];
    if (!delta) return;
    const next = position + delta;
    const tile = tiles[next];
    if (tile === "#") return;
    if (tile === "C") {
      game.message = "Cone ahead! Switch lanes to ride around it.";
      return;
    }
    if (tile === "G") {
      game.message = "Lift the gate with Space. You need more than 30 stamina.";
      return;
    }
    game.position = next;
    game.message = game.diner ? "Get through the kitchen door and grab the fries." : "Reach the green light.";
    if (ride) {
      game.message = "Keep pedaling toward the school crossing!";
      if (tile === "E") game.status = "escaped";
      return;
    }
    const room = tiles.includes("T");
    if (room) {
      game.message = tile === "T" ? "You’re sitting in the fort. Move to get up or press Space to finish."
        : "Sit in the pillow fort beside the couch.";
    }
    if (tile === "W" && game.stamina > 0) {
      game.eggos++;
      game.stamina = Math.min(100, game.stamina + 35);
      tiles[next] = ".";
      game.message = "A waffle! You feel stronger.";
    }
    if (tile === "E" || tile === "F") game.status = "escaped";
    else if (game.diner) {
      dinerStep(game);
      if (game.status === "playing" && (tile === "D" || tile === "K")) {
        game.message = "You’re in the kitchen! Grab the fries in the top right.";
      }
    }
  }
  if (game.stamina <= 0) {
    game.stamina = 0;
    game.status = "fainted";
    game.message = "Eleven fainted. Rest before you run out of stamina.";
  } else if (game.stamina <= 30 && !tiles.includes("T") && game.status === "playing" && !game.frozen) {
    game.message = "Low stamina! Press R to rest before you faint.";
  }
}
