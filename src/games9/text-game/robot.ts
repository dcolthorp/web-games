import { newRunner, step, type Level, type Runner } from "./level";

// The showcase robot. It works out how to beat a level by trying lots of ways at
// once: a crowd of players runs together, each one pressing at different times, and
// whoever crashes is out.

type Tape = [tick: number, down: 0 | 1][];
interface Try {
  run: Runner;
  held: boolean;
  presses: number;
  /** The last time this one pressed or let go, and everything before that. */
  last: { tick: number; down: 0 | 1; before: Try["last"] } | null;
}
export interface Rehearsal {
  tape: Tape;
  won: boolean;
}

/** How many ticks between choices, and how big the crowd is. If nobody makes it, a
 *  more careful crowd has a go. */
const CROWDS: [every: number, size: number][] = [[8, 240], [4, 400], [2, 600], [1, 4000]];

function tapeOf(player: Try): Tape {
  const tape: Tape = [];
  for (let at = player.last; at; at = at.before) tape.unshift([at.tick, at.down]);
  return tape;
}

/** Keeps players in all sorts of places, and the calmest one of each. */
function thin(crowd: Try[], size: number): Try[] {
  if (crowd.length <= size) return crowd;
  const places = new Map<string, Try[]>();
  for (const player of crowd.sort((a, b) => a.presses - b.presses)) {
    const { y, vy, pull, mode } = player.run;
    const place = [Math.round(y / 12), Math.sign(Math.round(vy / 200)), pull, mode].join();
    const here = places.get(place);
    if (here) here.push(player);
    else places.set(place, [player]);
  }
  const kept: Try[] = [];
  const lists = [...places.values()];
  for (let i = 0; kept.length < size; i++) for (const list of lists) if (list[i] && kept.length < size) kept.push(list[i]!);
  return kept;
}

/** Hands back how far it got (0 to 1) now and then, so the page doesn't freeze. */
export function* rehearse(level: Level): Generator<number, Rehearsal> {
  let furthest: Try = { run: newRunner(level), held: false, presses: 0, last: null };
  for (const [every, size] of CROWDS) {
    let crowd: Try[] = [{ run: newRunner(level), held: false, presses: 0, last: null }];
    for (let tick = 0; crowd.length; tick += every) {
      const next = new Map<string, Try>();
      let winner: Try | null = null;
      for (const player of crowd) {
        for (const held of [false, true]) {
          const run = { ...player.run };
          const changed = held !== player.held;
          if (changed) run.pressed = held;
          for (let i = 0; i < every && !run.dead && !run.won; i++) step(run, held);
          const after: Try = {
            run,
            held,
            presses: player.presses + Number(changed && held),
            last: changed ? { tick, down: held ? 1 : 0, before: player.last } : player.last,
          };
          if (run.x > furthest.run.x) furthest = after;
          if (run.dead) continue;
          if (run.won && (!winner || after.presses < winner.presses)) winner = after;
          const key = [Math.round(run.y * 2), Math.round(run.vy / 8), run.pull, run.mode, run.size, run.ground, held, run.pressed, Math.round(run.boost * 60), run.used?.x, run.orbs.length, run.slam].join();
          const same = next.get(key);
          if (!same || after.presses < same.presses) next.set(key, after);
        }
      }
      if (winner) return { tape: tapeOf(winner), won: true };
      crowd = thin([...next.values()], size);
      yield furthest.run.x / level.length;
    }
  }
  return { tape: tapeOf(furthest), won: false };
}
