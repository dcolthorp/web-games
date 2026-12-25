import { expect, it } from "vitest";
import { act, newChapter } from "./escape";
import { checkpoint, freshProgress, readProgress } from "./progress";

it("only unlocks the first chapter for a new player", () => {
  expect(readProgress(null).highest).toBe(0);
  expect(readProgress("oops").highest).toBe(0);
  expect(readProgress(null, true).highest).toBe(4);
});

it("restores a chase and a separate replay without losing either", () => {
  const game = newChapter(3, 95, 2);
  act(game, "KeyW");
  act(game, "KeyW");
  act(game, "Space");
  const data = { ...freshProgress(), highest: 3, run: checkpoint(3, game), replay: checkpoint(1, newChapter(1)), last: "replay" };
  expect(readProgress(JSON.stringify(data))).toEqual(data);
});

it("commits the next level or a retry before the transition ends", () => {
  const game = newChapter(1, 35, 1);
  game.status = "escaped";
  expect(checkpoint(1, game)?.game).toEqual(newChapter(2, 35, 1));
  expect(checkpoint(6, game)).toBeNull();
  game.status = "fainted";
  expect(checkpoint(1, game)?.game).toEqual(newChapter(1, 100, 1));
});

it("keeps unlocks but rejects a checkpoint outside the map", () => {
  const game = newChapter(2);
  game.position = -1;
  const raw = JSON.stringify({ highest: 2, run: { index: 2, game } });
  expect(readProgress(raw)).toEqual({ ...freshProgress(), highest: 2 });
});

it("restores Eleven sitting in the fort and lets her explore without Eggos", () => {
  const game = newChapter(5, 45);
  expect(game.people).toEqual([]);
  expect(game.tiles).not.toContain("W");
  expect(game.tiles.filter(tile => tile === "#")).toHaveLength(38);
  act(game, "Space");
  expect(game.status).toBe("playing");
  for (const step of "WWWWW") act(game, "Key" + step);
  const restored = readProgress(JSON.stringify({ highest: 5, run: checkpoint(5, game) })).run!.game;
  expect(restored.tiles[restored.position]).toBe("T");
  for (const step of "AAAADDDD") act(restored, "Key" + step);
  expect(restored.eggos).toBe(0);
  expect(restored.stamina).toBe(45);
  act(restored, "Space");
  expect(restored.status).toBe("escaped");
});

it("removes old fort waffles from both saves without losing prior progress", () => {
  const game = newChapter(5, 70, 2);
  game.tiles[15] = "W";
  game.message = "Find more Eggos or sit in the fort.";
  const slot = checkpoint(5, game);
  const data = readProgress(JSON.stringify({ highest: 5, run: slot, replay: slot }));
  expect(data.run?.game).toEqual(newChapter(5, 70, 2));
  expect(data.replay?.game).toEqual(data.run?.game);
});

it("continues a completed fort save at school and restores the bike lane", () => {
  const progress = readProgress(JSON.stringify({ highest: 5, completed: true }));
  expect(progress.run?.index).toBe(6);
  const game = progress.run!.game;
  for (const key of ["KeyD", "KeyD", "KeyD"]) act(game, key);
  expect(game.position).toBe(29);
  act(game, "KeyW");
  expect(game.position).toBe(16);
  expect(readProgress(JSON.stringify(progress))).toEqual(progress);
  expect(game.stamina).toBe(100);
});
