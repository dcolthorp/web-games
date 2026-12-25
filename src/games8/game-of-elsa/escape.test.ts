import { expect, it } from "vitest";
import { act, chapters, newChapter } from "./escape";

it("lets Eleven reach all goals with rest stops", () => {
  const paths = ["RRDDGRRUURRDDGRRUURR", "UUUUURRDGRRURRDDGRRUURRD", "RGRRRDDGRRUURRDDGRRUU", "UUGURRRRRGRDRRUURRU", "RRRRRRRUURRR", "UUUUUG", "URRRRDRRURRRR"];
  let stamina = 100;
  expect(paths).toHaveLength(chapters.length);
  paths.forEach((path, chapter) => {
    const game = newChapter(chapter, stamina);
    expect(game.tiles).not.toContain("*");
    for (const key of path) {
      if (game.stamina <= 30) act(game, "KeyR");
      act(game, key === "G" ? "Space" : key === "U" ? "ArrowUp" : key === "R" ? "ArrowRight" : "ArrowDown");
    }
    stamina = game.stamina;
    expect(game.status, "chapter " + chapter).toBe("escaped");
  });
});

it("faints at zero and ignores movement until the chapter restarts", () => {
  const game = newChapter(0);
  game.stamina = 30;
  for (const key of ["KeyD", "KeyD", "KeyS", "KeyS"]) act(game, key);
  expect(game.stamina).toBe(30);
  act(game, "Space");
  expect(game.status).toBe("fainted");
  act(game, "KeyR");
  expect(game.stamina).toBe(0);
});

it("rewards a waffle once and charges only for an adjacent gate", () => {
  const game = newChapter(2);
  act(game, "Space");
  expect(game.stamina).toBe(100);
  game.stamina = 75;
  for (const key of ["KeyD", "Space", "KeyA", "KeyS", "KeyS", "KeyD"]) act(game, key);
  expect(game.stamina).toBe(80);
  expect(game.eggos).toBe(1);
  act(game, "KeyA");
  act(game, "KeyD");
  expect(game.stamina).toBe(80);
  expect(game.eggos).toBe(1);
});

it("allows a zero-Eggo run across all chapters", () => {
  let stamina = 100;
  let eggos = 0;
  const paths = ["DDSSGDDWWDDSSGDDWWDD", "WWWWWDDSGDDSSSDDDDWWWWDDS", "DGDDDSSGDDSSSDDWWWGDDWW", "WWGWDDDDDGDSDDWWDDW", "DDDDDDDWWDDD", "WWWWWG", "WDDDDSDDWDDDD"];
  expect(paths).toHaveLength(chapters.length);
  paths.forEach((path, i) => {
    const game = newChapter(i, stamina, eggos);
    for (const step of path) {
      if (game.stamina <= 30) act(game, "KeyR");
      act(game, step === "G" ? "Space" : "Key" + step);
    }
    expect(game.status, chapters[i]?.name).toBe("escaped");
    stamina = game.stamina;
    eggos = game.eggos;
  });
  expect(eggos).toBe(0);
});

it("can finish with 100 stamina by resting before the last exit", () => {
  const game = newChapter(3, 100, 2);
  for (const step of "WWGWDDDDDGDSDDWWDDRRRW") {
    act(game, step === "G" ? "Space" : "Key" + step);
  }
  expect(game.status).toBe("escaped");
  expect(game.stamina).toBe(100);
  expect(game.eggos).toBe(2);
});

it("chases Eleven around the booths and catches her without draining stamina", () => {
  const game = newChapter(3);
  expect(game.tiles).not.toContain("G");
  const start = [...game.people];
  act(game, "KeyW");
  expect(game.people).toEqual(start);
  act(game, "KeyW");
  expect(game.people).not.toEqual(start);
  for (const key of ["KeyW", "KeyD", "KeyD"]) act(game, key);
  expect(game.status).toBe("caught");
  expect(game.stamina).toBe(100);
});

it("freezes Benny, the only pursuer, for six steps", () => {
  const game = newChapter(3);
  const start = [...game.people];
  expect(start).toHaveLength(1);
  act(game, "Space");
  for (const step of "WWWDDD") act(game, "Key" + step);
  expect(game.people).toEqual(start);
  expect(game.status).toBe("playing");
  expect(game.frozen).toBe(0);
  expect(game.stamina).toBe(70);
});

it("requires entering the kitchen before reaching the fries", () => {
  const game = newChapter(3);
  const reachable = new Set([game.position]);
  for (const cell of reachable) {
    for (const delta of [1, -1, 13, -13]) {
      const next = cell + delta;
      if (game.tiles[next] !== "#" && game.tiles[next] !== "D") reachable.add(next);
    }
  }
  expect(reachable.has(game.tiles.indexOf("F"))).toBe(false);
  for (const step of "WWGWDDDDDGDSDDW") act(game, step === "G" ? "Space" : "Key" + step);
  expect(game.tiles[game.position]).toBe("D");
  expect(game.status).toBe("playing");
  for (const step of "WDDW") act(game, "Key" + step);
  expect(game.tiles[game.position]).toBe("F");
  expect(game.status).toBe("escaped");
});
