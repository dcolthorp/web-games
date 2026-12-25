import { describe, expect, it } from "vitest";
import {
  exitReachable,
  findProblems,
  newMaze,
  nextPortalPair,
  paintCell,
  placeItem,
  resizeMaze,
  setMarker,
  shortestSteps,
  toMazeMap,
  toPlayableMazeMap,
} from "./builderModel";
import { normalizeMazeMap } from "./model";

describe("maze builder", () => {
  it("starts with a playable maze", () => {
    const maze = newMaze(9, 9);
    expect(findProblems(maze)).toEqual([]);
    expect(exitReachable(maze)).toBe(true);
    expect(() => normalizeMazeMap(toMazeMap(maze, 900))).not.toThrow();
  });

  it("pairs portals two at a time and links them both ways", () => {
    const maze = newMaze(9, 9);
    placeItem(maze, { kind: "portal", x: 2, y: 2, pair: nextPortalPair(maze) });
    expect(findProblems(maze)).toHaveLength(1);
    placeItem(maze, { kind: "portal", x: 6, y: 6, pair: nextPortalPair(maze) });
    expect(nextPortalPair(maze)).toBe(2);
    expect(findProblems(maze)).toEqual([]);
    const level = normalizeMazeMap(toMazeMap(maze, 900));
    expect(level.portalsById.get("portal-0")?.props.targetPortalId).toBe("portal-1");
    expect(level.portalsById.get("portal-1")?.props.targetPortalId).toBe("portal-0");
  });

  it("makes switches open the wells of their color", () => {
    const maze = newMaze(9, 9);
    placeItem(maze, { kind: "switch", x: 2, y: 2, color: "red", seconds: 5 });
    expect(findProblems(maze)[0]?.message).toContain("no red wells");
    placeItem(maze, { kind: "well", x: 3, y: 3, color: "red" });
    placeItem(maze, { kind: "well", x: 4, y: 4, color: "blue" });
    const map = toMazeMap(maze, 900);
    const sw = map.features.find((f) => f.kind === "switch");
    expect(sw?.kind === "switch" && sw.props).toEqual({ timeoutMs: 5000, targetWellIds: ["well-1"] });
  });

  it("flags a bridge that isn't on a crossing", () => {
    const maze = newMaze(9, 9);
    placeItem(maze, { kind: "bridge", x: 4, y: 4, underAxis: "horizontal" });
    const problems = findProblems(maze);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ x: 4, y: 4 });
  });

  it("keeps start and finish off walls and apart", () => {
    const maze = newMaze(9, 9);
    expect(paintCell(maze, 1, 1, true)).toBe(false);
    expect(setMarker(maze, "start", maze.exit.x, maze.exit.y)).toBe(false);
    expect(setMarker(maze, "start", 0, 0)).toBe(true);
    expect(maze.cells[0]![0]).toBe(".");
  });

  it("notices when the finish is walled off", () => {
    const maze = newMaze(9, 9);
    for (let y = 0; y < 9; y += 1) paintCell(maze, 4, y, true);
    expect(exitReachable(maze)).toBe(false);
  });

  it("resizes without losing what fits", () => {
    const maze = newMaze(15, 15);
    placeItem(maze, { kind: "spin", x: 3, y: 3, delta: 1 });
    placeItem(maze, { kind: "reset", x: 12, y: 12 });
    const smaller = resizeMaze(maze, 9, 9);
    expect(smaller.items).toEqual([{ kind: "spin", x: 3, y: 3, delta: 1 }]);
    expect(smaller.cells).toHaveLength(9);
    expect(findProblems(smaller)).toEqual([]);
  });

  it("lets you test a maze with problems by leaving the broken pieces out", () => {
    const maze = newMaze(9, 9);
    placeItem(maze, { kind: "portal", x: 2, y: 2, pair: 1 });
    placeItem(maze, { kind: "bridge", x: 4, y: 4, underAxis: "horizontal" });
    placeItem(maze, { kind: "spin", x: 5, y: 5, delta: 1 });
    placeItem(maze, { kind: "switch", x: 6, y: 6, color: "red", seconds: 5 });
    expect(findProblems(maze).length).toBeGreaterThan(0);
    const { map, leftOut } = toPlayableMazeMap(maze, 900);
    expect(leftOut).toBe(2);
    expect(map.features.map((f) => f.kind)).toEqual(["spin", "switch"]);
    expect(() => normalizeMazeMap(map)).not.toThrow();
  });

  it("keeps conditions when playing, testing and resizing", () => {
    const maze = newMaze(9, 9);
    maze.conditions = { noRevisit: true };
    expect(toMazeMap(maze, 900).conditions).toEqual({ noRevisit: true });
    expect(toPlayableMazeMap(maze, 900).map.conditions).toEqual({ noRevisit: true });
    expect(resizeMaze(maze, 11, 11).conditions).toEqual({ noRevisit: true });
  });

  it("finds the fewest steps to the finish, with portals for free", () => {
    const maze = newMaze(9, 9);
    expect(shortestSteps(maze)).toBe(12);
    placeItem(maze, { kind: "portal", x: 2, y: 1, pair: 1 });
    placeItem(maze, { kind: "portal", x: 7, y: 6, pair: 1 });
    expect(shortestSteps(maze)).toBe(2);
    for (let y = 0; y < 9; y += 1) paintCell(maze, 4, y, true);
    eraseAll(maze);
    expect(shortestSteps(maze)).toBe(null);
  });

  it("keeps the step limit with the maze", () => {
    const maze = newMaze(9, 9);
    maze.conditions = { stepLimit: 30 };
    expect(toMazeMap(maze, 900).conditions).toEqual({ stepLimit: 30 });
  });
});

function eraseAll(maze: ReturnType<typeof newMaze>): void {
  maze.items = [];
}
