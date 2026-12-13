import type { World } from "./world";

export const landKinds = ["amphibian", "reptile", "bird", "mammal"] as const;
export type LandKind = typeof landKinds[number];
type Branch = LandKind | "coral" | "shark" | "swimmer";
const ancestor = {
  branch: "swimmer" as Branch,
  segments: 1, tail: false, shell: false, pigment: 0, optimum: 16,
  eyes: false, fins: false, mouth: false, fertility: 1,
};
type Genome = typeof ancestor;
export const colors = ["#77ffdb", "#ffe46c", "#ff91c5", "#bda0ff", "#ff965b"];
export type Behavior = "drifting" | "hunting" | "fleeing" | "seeking oxygen" | "feeding";

export interface Organism {
  genes: Genome;
  generation: number;
  lineage: number;
  birth: number;
  mutant: boolean;
  x: number;
  y: number;
  angle: number;
  oldX: number;
  oldY: number;
  oldAngle: number;
  sugar: number;
  health: number;
  nextBirth: number;
  digestUntil: number;
  behavior: Behavior;
}

export function isFish(g: Genome) {
  return g.branch === "swimmer" && g.segments >= 3 && g.eyes && g.mouth && g.tail && g.fins;
}

export function onLand(g: Genome): g is Genome & { branch: LandKind } {
  return g.branch !== "swimmer" && g.branch !== "shark" && g.branch !== "coral";
}

// These are compressed evolutionary branches, not a timer. New body plans
// only appear among offspring of a compatible lineage with a viable habitat.
function specialize(g: Genome, w: World, population: Organism[]): Branch {
  const available = (kind: Branch, limit: number) =>
    population.filter(c => c.genes.branch === kind).length < limit;
  if (isFish(g)) {
    if (w.plants > .005 && w.water > .4 && available("amphibian", 5) && Math.random() < .22) return "amphibian";
    if (available("shark", 3) && Math.random() < .27) return "shark";
  } else if (g.branch === "swimmer" && g.segments >= 2 && !g.tail && !g.fins &&
      w.dust < .35 && available("coral", 8) && Math.random() < .06) {
    return "coral";
  } else if (g.branch === "amphibian" && Math.random() < .23) {
    // Model two descendant branches of early land vertebrates.
    return Math.random() < .5 ? "reptile" : "mammal";
  } else if (g.branch === "reptile" && Math.random() < .25) {
    return "bird";
  }
  return g.branch;
}

function mutate(g: Genome) {
  const direction = Math.random() < .5 ? -1 : 1;
  const options = ["shell", "pigment", "optimum", "fertility", "size", "size", "tail"];
  if (g.branch !== "swimmer") options.splice(4);
  else if (g.segments >= 2) options.push("mouth", "eyes", "fins");
  // New organs are more likely to arise than established ones are to disappear.
  if (g.branch === "swimmer" && !g.tail) options.push("tail");
  if (g.branch === "swimmer" && g.segments >= 2) {
    if (!g.mouth) options.push("mouth", "mouth");
    if (!g.eyes) options.push("eyes", "eyes");
    if (!g.fins) options.push("fins", "fins");
  }
  switch (options[Math.floor(Math.random() * options.length)]) {
    case "tail":
      g.tail = !g.tail;
      return g.tail ? "Grew a swimming tail" : "Lost its tail";
    case "shell":
      g.shell = !g.shell;
      return g.shell ? "Grew a protective shell" : "Lost its shell";
    case "eyes":
      g.eyes = !g.eyes;
      return g.eyes ? "Evolved light-sensitive eyes" : "Lost its eyes";
    case "fins":
      g.fins = !g.fins;
      return g.fins ? "Grew steering fins" : "Lost its fins";
    case "mouth":
      g.mouth = !g.mouth;
      return g.mouth ? "Grew a mouth for hunting" : "Lost its mouth";
    case "fertility":
      g.fertility = g.fertility === 1 ? 1.5 : 1;
      return g.fertility > 1 ? "Reproduces sooner at higher energy cost" : "Slower reproduction";
    case "size":
      g.segments += g.segments < 3 ? 1 : g.segments === 6 ? -1 : direction;
      return g.segments + " cells now stick together";
    case "pigment":
      g.pigment = (g.pigment + 1 + Math.floor(Math.random() * (colors.length - 1))) % colors.length;
      return "Changed pigment";
    default:
      g.optimum += g.optimum >= 40 ? -6 : g.optimum <= -8 ? 6 : direction * 6;
      return "Thrives at " + g.optimum + "°C";
  }
}

function canEat(hunter: Genome, prey: Genome) {
  if (prey.branch === "coral" || prey.branch === "shark") return false;
  if (hunter.branch === "shark") return prey.segments >= 2;
  return hunter.mouth && hunter.segments > prey.segments + (prey.shell ? 1 : 0);
}

function turn(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

// Carbon in one unit of stored sugar, in the world's abstract carbon units.
const carbonUnit = .00018;
export class Evolution {
  population: Organism[] = Array.from({ length: 24 }, (_, i) => {
    const x = (i % 6 + .5) / 6;
    const y = .24 + Math.floor(i / 6) * .17;
    const angle = Math.random() * 2 * Math.PI;
    return {
      genes: { ...ancestor }, generation: 1, lineage: 0, birth: 0, mutant: false,
      x, y, angle, oldX: x, oldY: y, oldAngle: angle, sugar: 4, health: 1,
      nextBirth: 3 + Math.random() * 3, digestUntil: 0, behavior: "drifting",
    };
  });
  mutations = 0;
  meals = 0;
  firstFishDay = 0;
  readonly discoveries = new Map<Branch, number>();
  latest = "24 identical single cells";
  latestColor = colors[0]!;
  seededLand = false;
  dissolved = 1;
  detritus = 0;

  // Local steering uses only nearby organisms. Eyes need light to work.
  private steer(cell: Organism, w: World, light: number) {
    const g = cell.genes;
    const range = (g.branch === "shark" ? .19 : .052) + (g.eyes ? .36 * light : 0);
    let closest = range * range;
    let danger = closest * .56;
    let food: Organism | undefined;
    let threat: Organism | undefined;
    const hungry = g.mouth && cell.sugar < 8 && cell.digestUntil <= w.day;
    let separation = 0;
    for (const other of this.population) {
      if (other === cell || other.health <= 0 || onLand(other.genes)) continue;
      const dx = other.x - cell.x;
      const dy = (other.y - cell.y) * .6;
      const d = dx*dx + dy*dy;
      if (d < danger && canEat(other.genes, g)) {
        threat = other;
        danger = d;
      } else if (hungry && d < closest && canEat(g, other.genes)) {
        food = other;
        closest = d;
      } else if (d < .001) {
        separation += Math.sign(dx * Math.sin(cell.angle) - dy * Math.cos(cell.angle));
      }
    }

    let goal = cell.angle + (Math.random() - .5) * .65 + separation * .35;
    cell.behavior = "drifting";
    if (threat) {
      goal = Math.atan2(cell.y - threat.y, cell.x - threat.x);
      cell.behavior = "fleeing";
    } else if (this.dissolved < .36 && cell.y > .28) {
      goal = -Math.PI / 2;
      cell.behavior = "seeking oxygen";
    } else if (food) {
      cell.behavior = "hunting";
      goal = Math.atan2(food.y - cell.y, food.x - cell.x);
      if (closest < (g.branch === "shark" ? .002 : .00085) && Math.abs(turn(cell.angle, goal)) < 1.3) {
        const taken = Math.min(12 - cell.sugar, food.sugar * .78);
        cell.sugar += taken;
        food.sugar -= taken;
        food.health = 0;
        this.meals++;
        cell.digestUntil = w.day + 3;
        cell.behavior = "feeding";
      }
    }
    cell.oldX = cell.x;
    cell.oldY = cell.y;
    cell.oldAngle = cell.angle;
    cell.angle += turn(cell.angle, goal) * (g.fins ? .75 : .32);
    const speed = (g.branch === "shark" ? 1.65 : isFish(g) ? 1.28 : 1) * (.004 + (g.tail ? .009 : 0) + (g.fins ? .006 : 0))
      * (g.shell ? .8 : 1) * (cell.behavior === "drifting" ? .68 : 1) * Math.min(1, cell.sugar + .15);
    cell.x += speed * Math.cos(cell.angle);
    cell.y += speed * Math.sin(cell.angle);
    if (cell.x < .04 || cell.x > .96) cell.angle = Math.PI - cell.angle;
    if (cell.y < .18 || cell.y > .84) cell.angle = -cell.angle;
    cell.x = Math.max(.04, Math.min(.96, cell.x));
    cell.y = Math.max(.18, Math.min(.84, cell.y));
    cell.angle = cell.oldAngle + turn(cell.oldAngle, cell.angle);
    return speed;
  }

  private metabolize(cell: Organism, w: World, light: number, speed: number) {
    const g = cell.genes;
    const climate = Math.exp(-(((w.temp - g.optimum) / 25) ** 2));
    // Photosynthesis consumes carbon dioxide. Intermediate forms can both
    // photosynthesize and hunt. Fully developed fish depend on prey.
    const area = Math.sqrt(g.segments);
    // Coral polyps get sugar from photosynthetic symbionts.
    const efficiency = g.branch === "coral" ? (w.temp > 30 ? .08 : 1.4)
      : isFish(g) || g.branch === "shark" ? 0 : g.mouth ? .44 : 1;
    const sugars = Math.min(12 - cell.sugar, w.carbon / carbonUnit,
      .48 * area * efficiency * light * climate * w.carbon / (.14 + w.carbon)
      * (g.pigment ? .96 + w.dust * .5 : 1));
    cell.sugar += sugars;
    w.carbon -= sugars * carbonUnit;
    this.dissolved += sugars * .001;

    // Respiration spends stored sugar and dissolved oxygen for movement,
    // upkeep and repair, returning carbon dioxide to the environment.
    const demand = .036 + .012 * g.segments + speed * (g.fins ? .85 : 1.6) + (g.shell ? .012 : 0)
      + (g.eyes ? .008 : 0) + (g.fertility - 1) * .034;
    const oxygen = Math.min(1, this.dissolved * (1.4 - cell.y * .55) * 2);
    const spent = Math.min(cell.sugar, demand * oxygen);
    cell.sugar -= spent;
    this.dissolved -= spent * .001;
    w.carbon += spent * carbonUnit;
    const exposure = (1 - climate) * (g.shell ? .022 : .04);
    cell.health = Math.min(1, cell.health + .012 - exposure - .067 * (1 - spent / demand));
  }

  private landStep(cell: Organism, w: World) {
    const g = cell.genes;
    const warm = g.branch === "bird" || g.branch === "mammal";
    const wet = g.branch === "amphibian";
    const climate = Math.exp(-(((w.temp - g.optimum) / (warm ? 42 : 27)) ** 2));
    const moisture = wet ? Math.min(1, w.water / .72) : 1;
    cell.oldX = cell.x;
    cell.oldY = cell.y;
    cell.oldAngle = cell.angle;
    cell.angle += (Math.random() - .5) * .2;
    const stride = g.branch === "bird" ? .014 : wet ? .006 : .004;
    cell.x += stride * Math.cos(cell.angle) * climate;
    if (cell.x < .05 || cell.x > .95) cell.angle = Math.PI - cell.angle;
    cell.x = Math.max(.05, Math.min(.95, cell.x));

    // Shore grazers eat plants and algae. Convert plant carbon into sugar
    // and return spent carbon through air breathing.
    const intake = Math.min(12 - cell.sugar, w.plants / carbonUnit,
      .34 * climate * moisture * w.plants / (.014 + w.plants));
    w.plants -= intake * carbonUnit;
    cell.sugar += intake;
    const need = (warm ? .12 : .075) * g.fertility;
    const spent = Math.min(need, cell.sugar, w.oxygen * 4 / carbonUnit);
    cell.sugar -= spent;
    w.oxygen -= spent * carbonUnit / 4;
    w.carbon += spent * carbonUnit;
    cell.health = Math.min(1, cell.health + .012 - .03 * (1 - climate * moisture) - .08 * (1 - spent / need));
  }

  private reproduce(parent: Organism, w: World) {
    const genes = { ...parent.genes };
    const child = { ...parent, genes, generation: parent.generation + 1,
      angle: parent.angle + Math.PI, birth: w.day, mutant: false, health: 1 };
    child.oldAngle = child.angle;
    const branch = specialize(genes, w, this.population);
    const changed = branch !== genes.branch;
    if (changed || this.mutations === 0 || Math.random() < .35 + w.heat / 300) {
      const trait = changed ? "New " + branch + " lineage" : mutate(genes);
      genes.branch = branch;
      child.mutant = true;
      child.lineage = ++this.mutations;
      this.latest = "Line " + parent.lineage + " → " + child.lineage + " · " + trait;
      this.latestColor = colors[genes.pigment]!;
    }
    if (changed && !this.discoveries.has(branch)) this.discoveries.set(branch, Math.floor(w.day) + 1);
    if (branch === "coral") {
      genes.mouth = true;
      child.y = child.oldY = .84;
      child.x = child.oldX = .08 + Math.random() * .84;
    } else if (onLand(genes)) {
      child.y = child.oldY = .63 + Math.random() * .18;
      child.angle = Math.random() < .5 ? 0 : Math.PI;
    } else if (branch === "shark") {
      genes.segments = 6;
    }
    if (!this.firstFishDay && isFish(genes)) this.firstFishDay = Math.floor(w.day) + 1;
    parent.sugar /= 2;
    child.sugar = parent.sugar;
    parent.nextBirth = w.day + 4 / parent.genes.fertility;
    child.nextBirth = w.day + 4 / genes.fertility;
    this.population.push(child);
    if (genes.segments >= 3 && !genes.tail && w.water > .45) this.seededLand = true;
  }

  step(w: World) {
    const light = (1 - w.dust) * (1 - w.ice) * Math.min(1, w.water / .55);
    // Warm water holds less oxygen. Exchange with air and decomposition
    // keep the water chemistry coupled to weather and dead biomass.
    const saturation = w.oxygen / .21 * Math.max(.1, 1 - (w.temp - 16) * .018);
    // The land model exchanges 1/4 unit of atmospheric oxygen per unit
    // of carbon. One water oxygen unit supports 1,000 sugar units.
    const exchange = (saturation - this.dissolved) * .045;
    this.dissolved += exchange;
    w.oxygen -= exchange * carbonUnit * 250;
    const decay = Math.min(this.detritus * .025, this.dissolved * 25);
    this.detritus -= decay;
    w.carbon += decay * carbonUnit;
    this.dissolved -= decay * .001;
    const cells = this.population;
    for (const cell of cells) {
      if (cell.health <= 0) continue;
      if (onLand(cell.genes)) {
        this.landStep(cell, w);
      } else {
        const localLight = light * (1 - cell.y * .45);
        const speed = cell.genes.branch === "coral" ? 0 : this.steer(cell, w, localLight);
        this.metabolize(cell, w, localLight, speed);
      }
      if (w.day - cell.birth > 42 + cell.genes.segments * 6) cell.health = 0;
    }
    this.population = cells.filter(cell => {
      if (cell.health > 0) return true;
      this.detritus += cell.sugar;
      return false;
    });
    const land = this.population.filter(c => onLand(c.genes));
    if (land.length < 16 && w.oxygen > .1 && w.plants > .001) {
      const breeder = land.find(c => c.sugar >= 6 && c.health > .65 && c.nextBirth <= w.day);
      if (breeder) this.reproduce(breeder, w);
    }
    if (this.dissolved < .25) return;
    const capacity = Math.round(64 * Math.min(1, w.water / .68));
    const swimmers = this.population.filter(c => c.genes.branch === "swimmer");
    for (const kind of ["coral", "shark"] as const) {
      const group = this.population.filter(c => c.genes.branch === kind);
      const parent = group.find(c => c.sugar >= 7 && c.health > .65 && c.nextBirth <= w.day);
      if (parent && group.length < (kind === "shark" ? 3 : 8)) this.reproduce(parent, w);
    }
    const ready = swimmers.filter(cell => cell.sugar >= 6 && cell.health > .65 && cell.nextBirth <= w.day);
    if (!ready.length) return;
    // Crowding limits reproduction. Births compete for space with older,
    // weaker individuals, leaving room for small producers and rare hunters.
    if (swimmers.length >= capacity) {
      const adults = swimmers.filter(cell => w.day - cell.birth > 9);
      if (!adults.length) return;
      const pick = () => adults[Math.floor(Math.random() * adults.length)]!;
      const a = pick(), b = pick();
      const loser = a.health * a.sugar < b.health * b.sugar ? a : b;
      this.detritus += loser.sugar;
      this.population.splice(this.population.indexOf(loser), 1);
      if (ready.includes(loser)) ready.splice(ready.indexOf(loser), 1);
    }
    if (ready.length) this.reproduce(ready[Math.floor(Math.random() * ready.length)]!, w);
  }
}
