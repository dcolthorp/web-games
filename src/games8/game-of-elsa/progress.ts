import { chapters, newChapter } from "./escape";

type Game = ReturnType<typeof newChapter>;
export type Checkpoint = { index: number; game: Game };
export type Progress = {
  highest: number;
  run: Checkpoint | null;
  replay: Checkpoint | null;
  last: "run" | "replay";
  completed: boolean;
  partialRun?: boolean;
};

export function freshProgress(completed = false): Progress {
  return { highest: completed ? 3 : 0, run: null, replay: null, last: "run", completed };
}

// Commit the next playable state before the short transition animation starts.
export function checkpoint(index: number, game: Game): Checkpoint | null {
  if (game.status === "playing") return { index, game };
  if (game.status !== "escaped") return { index, game: newChapter(index, 100, game.eggos) };
  return index + 1 < chapters.length
    ? { index: index + 1, game: newChapter(index + 1, game.stamina, game.eggos) }
    : null;
}

function valid(slot: Checkpoint | null, highest: number) {
  if (!slot || !Number.isInteger(slot.index) || slot.index < 0 || slot.index > highest) return false;
  const { game } = slot;
  const initial = newChapter(slot.index);
  const walkable = (i: number) => Number.isInteger(i) && [".", "K", "D", "T"].includes(game.tiles[i]!);
  return game?.status === "playing" && game.diner === initial.diner
    && Array.isArray(game.tiles) && game.tiles.length === initial.tiles.length
    && initial.tiles.every((tile, i) => game.tiles[i] === tile || (game.tiles[i] === "." && (tile === "W" || tile === "G")))
    && walkable(game.position) && Array.isArray(game.people) && game.people.length === initial.people.length
    && game.people.every(walkable) && typeof game.message === "string"
    && Number.isInteger(game.stamina) && game.stamina > 0 && game.stamina <= 100
    && [game.eggos, game.steps, game.frozen].every(n => Number.isSafeInteger(n) && n >= 0);
}

export function readProgress(raw: string | null, legacyMedal = false): Progress {
  const result = freshProgress(legacyMedal);
  if (!raw) return continueAfterOldEnding(result);
  try {
    const data = JSON.parse(raw) as Progress;
    if (!Number.isInteger(data.highest) || data.highest < 0 || data.highest >= chapters.length) return result;
    result.highest = Math.max(result.highest, data.highest);
    result.completed ||= data.completed === true;
    // Older pillow-fort saves have collectible tiles and hints about waffles.
    for (const slot of [data.run, data.replay]) {
      if (slot?.index !== 5 || !Array.isArray(slot.game?.tiles)) continue;
      slot.game.tiles = slot.game.tiles.map(tile => tile === "W" ? "." : tile);
      if (/eggo|waffle/i.test(slot.game.message)) slot.game.message = chapters[5]!.story;
    }
    if (valid(data.run, result.highest)) {
      result.run = data.run;
      if (data.partialRun === true) result.partialRun = true;
    }
    if (valid(data.replay, result.highest)) result.replay = data.replay;
    if (result.replay && (!result.run || data.last === "replay")) result.last = "replay";
  } catch {
    // Ignore unreadable browser data.
  }
  return continueAfterOldEnding(result);
}

// Older saves ended at the diner or the fort without retaining final stats.
function continueAfterOldEnding(progress: Progress) {
  if (progress.completed && [3, 5].includes(progress.highest) && !progress.run) {
    progress.partialRun = true;
    progress.highest++;
    progress.run = { index: progress.highest, game: newChapter(progress.highest) };
  }
  return progress;
}
