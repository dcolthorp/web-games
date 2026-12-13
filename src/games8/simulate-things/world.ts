import { Evolution } from "./evolution";
export const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
export const events = ["Meteor impact", "Volcanic eruption", "Solar flare", "Dust storm", "Wildfire"] as const;

// A simplified closed water cycle and carbon cycle. One step is a quarter day.
export class World {
  day = 0;
  temp = 11 + Math.random() * 9;
  ice = .12;
  vapor = .08;
  plants = 0;
  readonly life = new Evolution();
  carbon = .38;
  oxygen = .21;
  dust = 0;
  heat = 0;
  event: typeof events[number] | undefined;
  elapsed = Infinity;
  message = "";
  readonly sunlight = Math.random() * 6 - 3;

  get water() { return 1 - this.ice - this.vapor; }

  burn(fraction: number) {
    const fuel = Math.min(this.plants * fraction, this.oxygen * 4);
    this.plants -= fuel;
    this.carbon += fuel;
    this.oxygen -= fuel / 4;
    this.temp += fuel * 20;
  }

  disaster() {
    const choices = events.filter(e => e !== this.event && (e !== "Wildfire" || this.plants > .02));
    this.event = choices[Math.floor(Math.random() * choices.length)]!;
    this.elapsed = 0;
    switch (this.event) {
      case "Meteor impact":
        this.dust = .95;
        this.temp += 24;
        this.burn(.35);
        this.message = "Debris blocks sunlight after the blast.";
        break;
      case "Volcanic eruption":
        this.carbon += .35;
        this.dust = .65;
        this.temp += 8;
        this.message = "Ash cools the sky as CO₂ traps heat.";
        break;
      case "Solar flare":
        this.heat = 78;
        this.temp += 12;
        this.message = "Intense heat speeds up evaporation.";
        break;
      case "Dust storm":
        this.dust = 1;
        this.temp -= 14;
        this.message = "Temperatures fall and ice spreads.";
        break;
      case "Wildfire":
        this.burn(.82);
        this.dust = .45;
        this.message = "Burning forests consume oxygen and release CO₂.";
        break;
    }
  }

  step() {
    this.day += .25;
    this.elapsed += .25;
    const season = Math.sin(this.day * Math.PI / 90);
    // Radiation, greenhouse warming, snow reflection and thermal inertia.
    const target = 15 + this.sunlight + season * 8 + this.heat - this.dust * 52
      + 13 * Math.log((this.carbon + .1) / .48) + 22 * (this.vapor - .08) - 14 * (this.ice - .12);
    this.temp += (target - this.temp) * .025;
    this.heat *= .983;
    this.dust *= .994;

    const evaporation = this.water * clamp((this.temp + 5) / 100) * .019;
    const rain = this.vapor * clamp(.05 - this.temp * .0007, .012, .075);
    this.vapor += evaporation - rain;
    this.temp -= (evaporation - rain) * 12;
    const frozen = clamp(.24 - this.temp * .009, 0, .92);
    this.ice += (Math.min(frozen, 1 - this.vapor) - this.ice) * .02;

    // Photosynthesis stores carbon in plants. Respiration returns it to the air.
    const climate = clamp(1 - ((this.temp - 20) / 32) ** 2);
    const light = (1 - this.dust) * climate;
    const growth = ((this.life.seededLand ? .02 : 0) + this.plants) * (1 - this.plants) * light * this.carbon * clamp(rain * 400) * .045;
    const respiration = this.plants * (.003 + .012 * (1 - light));
    const change = clamp(growth - respiration, -Math.min(this.plants, this.oxygen * 4), Math.min(this.carbon, 1 - this.plants));
    this.plants += change;
    this.carbon -= change;
    this.oxygen += change / 4;

    this.life.step(this);
  }

  report() {
    if (this.elapsed < 16) return this.event + " · " + this.message;
    if (this.dust > .25) return "Dust is settling. Less sunlight reaches the ocean.";
    if (this.temp < 0) return "Water is freezing. Bright ice reflects sunlight.";
    if (this.temp > 35) return "Heat stress slows photosynthesis. The oceans evaporate faster.";
    if (!this.life.seededLand) return "Life is in the ocean. Open Ocean life to watch cells evolve.";
    if (this.plants < .2) return "Sparse forests leave more CO₂ in the air.";
    if (this.vapor > .105) return "Water vapor condenses into clouds and falls as rain.";
    return "Plants absorb CO₂ and release oxygen in the sunlight.";
  }
}
