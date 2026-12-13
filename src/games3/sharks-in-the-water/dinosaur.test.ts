import { describe, expect, it } from "vitest";
import { moveTrex, type Trex } from "./dinosaur";

describe("T-Rex pursuit", () => {
  it("follows across the original map boundaries and turns back", () => {
    const rex: Trex = { x: 540, y: 330, facing: -1 };
    for (const target of [{ x: 1100, y: -80 }, { x: -120, y: 720 }, { x: 480, y: 300 }]) {
      for (let frame = 0; frame < 480; frame++) moveTrex(rex, target, 1 / 60);
      expect(rex.x + rex.facing * 55).toBeCloseTo(target.x);
      expect(rex.y - 40).toBeCloseTo(target.y);
    }
  });

  it("moves at a bounded speed even on a diagonal", () => {
    const rex: Trex = { x: 0, y: 0, facing: -1 };
    moveTrex(rex, { x: 600, y: 400 }, 0.1);
    expect(Math.hypot(rex.x, rex.y)).toBeCloseTo(21.5);
  });
});
