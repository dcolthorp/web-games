import { describe, expect, it } from "vitest";
import { checkGuess, makeCode } from "./code";

const lights = (code: string, guess: string) => checkGuess(code, guess).map(({ light }) => light[0]).join("");

describe("Guess the Code", () => {
  it("lights green, yellow and red", () => {
    expect(lights("1234", "1234")).toBe("gggg");
    expect(lights("1234", "5678")).toBe("rrrr");
    expect(lights("1234", "4321")).toBe("yyyy");
    expect(lights("1234", "1359")).toBe("gyrr");
  });
  it("only counts each number in the code once", () => {
    expect(lights("1534", "5555")).toBe("rgrr");
    expect(lights("1234", "5511")).toBe("rryr");
    expect(lights("1123", "4111")).toBe("rgbr");
    expect(lights("0070", "7000")).toBe("ygbg");
  });
  it("goes blue and counts numbers that are in the code more than once", () => {
    expect(lights("7712", "3477")).toBe("rrbb");
    expect(lights("7712", "7345")).toBe("grrr");
    expect(checkGuess("7712", "7345")[0]).toEqual({ light: "green", count: 2 });
    expect(checkGuess("5551", "1235")[3]).toEqual({ light: "blue", count: 3 });
    // The third 7 is one too many.
    expect(lights("7712", "7377")).toBe("grbr");
  });
  it("never has more than three of the same number", () => {
    for (const length of [4, 6, 10, 20]) {
      for (let i = 0; i < 5000; i++) {
        const code = makeCode(length);
        for (const digit of "0123456789") expect(code.split(digit).length - 1).toBeLessThanOrEqual(3);
      }
    }
  });
  it("makes codes of any length, keeping zeros at the front", () => {
    for (let i = 0; i < 200; i++) expect(makeCode(4)).toMatch(/^\d{4}$/);
    expect(makeCode(20)).toMatch(/^\d{20}$/);
  });
});
