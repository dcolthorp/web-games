// The rules of the lock, with nothing drawn, so they can be tested.

export type Light = "red" | "yellow" | "green" | "blue";

export interface Result {
  light: Light;
  /** How many times this number is in the code. */
  count: number;
}

/** A code never has more than this many of the same number. */
export const MOST_REPEATS = 3;

export function makeCode(length: number): string {
  let code = "";
  while (code.length < length) {
    const digit = String(Math.floor(Math.random() * 10));
    if (code.split(digit).length - 1 < MOST_REPEATS) code += digit;
  }
  return code;
}

/**
 * One light for each number in the guess. Green: right number, right spot.
 * Yellow: that number is in the code, but in another spot. Red: wrong.
 * Each number in the code only lights up one light, so guessing 5555 when the
 * code has a single 5 gives one green and three reds.
 * Blue: like yellow, but that number is in the code more than once.
 */
export function checkGuess(code: string, guess: string): Result[] {
  const lights: Light[] = [...guess].map((digit, i) => (digit === code[i] ? "green" : "red"));
  const left = [...code].filter((_, i) => lights[i] !== "green");
  [...guess].forEach((digit, i) => {
    if (lights[i] === "green") return;
    const found = left.indexOf(digit);
    if (found < 0) return;
    left.splice(found, 1);
    lights[i] = "yellow";
  });
  return lights.map((light, i) => {
    const count = [...code].filter((digit) => digit === guess[i]).length;
    return { light: light === "yellow" && count > 1 ? "blue" : light, count };
  });
}
