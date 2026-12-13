import { describe, expect, it } from "vitest";
import { isFish } from "./evolution";
import { World } from "./world";

function encounter(shell: boolean, segments: number) {
  const w = new World();
  const life = w.life;
  life.population.length = 2;
  const hunter = life.population[0]!;
  const prey = life.population[1]!;
  Object.assign(hunter.genes, { segments, eyes: true, fins: true, tail: true, mouth: true });
  hunter.angle = 0;
  prey.x = hunter.x + .02;
  prey.genes.shell = shell;
  life.step(w);
  return { life, hunter, prey };
}

describe("Ocean food web", () => {
  it("starts with identical single cells", () => {
    const { population } = new World().life;
    expect(population).toHaveLength(24);
    for (const cell of population) {
      expect(cell.genes).toEqual(population[0]!.genes);
      expect(cell.genes.segments).toBe(1);
      expect(isFish(cell.genes)).toBe(false);
    }
  });

  it("transfers food to a larger hunter and recycles leftovers", () => {
    const { life, hunter } = encounter(false, 3);
    expect(isFish(hunter.genes)).toBe(true);
    expect(life.population).toEqual([hunter]);
    expect(hunter.sugar).toBeGreaterThan(4);
    expect(life.detritus).toBeGreaterThan(0);
    expect(life.meals).toBe(1);
  });

  it("armor protects small prey against a slightly larger predator", () => {
    expect(encounter(false, 2).life.meals).toBe(1);
    expect(encounter(true, 2).life.meals).toBe(0);
    expect(encounter(true, 3).life.meals).toBe(1);
  });

  it("requires oxygen and stored sugar before passing on traits", () => {
    const w = new World();
    w.life.population.length = 1;
    const parent = w.life.population[0]!;
    parent.nextBirth = 0;
    parent.sugar = 8;
    w.life.dissolved = 0;
    w.life.step(w);
    expect(w.life.population).toHaveLength(1);
    w.life.dissolved = 1;
    parent.sugar = 1;
    w.life.step(w);
    expect(w.life.population).toHaveLength(1);
    parent.sugar = 8;
    w.life.step(w);
    const child = w.life.population[1]!;
    expect(child.generation).toBe(2);
    expect(child.genes).not.toEqual(parent.genes);
    expect(child.sugar).toBe(parent.sugar);
  });

  it("keeps carbon in air, plants, stored food or decomposing matter", () => {
    const w = new World();
    const carbon = () => w.carbon + w.plants + .00018 *
      w.life.population.reduce((sum, cell) => sum + cell.sugar, w.life.detritus);
    const start = carbon();
    for (let i = 0; i < 1500; i++) w.step();
    expect(carbon()).toBeCloseTo(start, 10);
  });
});
