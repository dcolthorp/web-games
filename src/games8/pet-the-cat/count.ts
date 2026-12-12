// Store coefficients in powers of T = 10^(10^12). A refund of one helper
// leaves T - 1, represented by [-1, 1], without allocating a trillion digits.
// The shop's ordinary transactions (up to 10^100) fit in the low term.
export class Count {
  private constructor(private readonly terms: bigint[]) {
    while (terms.length > 1 && terms.at(-1) === 0n) terms.pop();
  }

  static from(value: unknown): Count {
    if (value instanceof Count) return value;
    if (typeof value === "bigint") return new Count([value]);
    if (typeof value === "number" && Number.isInteger(value) && value > 0) return new Count([BigInt(value)]);
    if (typeof value === "string" && /^\d+$/.test(value)) return new Count([BigInt(value)]);
    if (Array.isArray(value) && value.length && value.every(v => typeof v === "string" && /^-?\d+$/.test(v))) {
      const result = new Count(value.map(v => BigInt(v)));
      if (result.terms.at(-1)! > 0n) return result;
    }
    return new Count([0n]);
  }

  toJSON() {
    return this.terms.length === 1 ? String(this.terms[0]) : this.terms.map(String);
  }

  get zero() {
    return this.terms.length === 1 && this.terms[0] === 0n;
  }

  below(amount: bigint) {
    return this.terms.length === 1 && this.terms[0]! < amount;
  }

  cappedAt(amount: bigint) {
    return this.below(amount) ? this.terms[0]! : amount;
  }

  plus(other: Count | bigint) {
    const result = this.terms.slice();
    Count.from(other).terms.forEach((v, i) => result[i] = (result[i] ?? 0n) + v);
    return new Count(result);
  }

  times(other: Count | bigint) {
    const right = Count.from(other).terms;
    const result = Array<bigint>(this.terms.length + right.length - 1).fill(0n);
    this.terms.forEach((a, i) => right.forEach((b, j) => {
      result[i + j] = result[i + j]! + a * b;
    }));
    return new Count(result);
  }

  exact(): string {
    return this.terms.map((v, i) => i ? `${v}E${i * 1e12}` : v.toLocaleString()).reverse().join(" + ").replaceAll("+ -", "− ");
  }

  format(): string {
    if (this.below(1_000_000_000n)) return this.terms[0]!.toLocaleString();
    const leading = this.terms.at(-1)!;
    let digits = String(leading);
    let exponent = (this.terms.length - 1) * 1e12 + digits.length - 1;
    // A negative lower term borrows one from the leading coefficient.
    const lower = this.terms.slice(0, -1).reverse().find(v => v !== 0n);
    if (lower && lower < 0n) {
      if (/^10*$/.test(digits)) exponent--;
      digits = (leading === 1n ? "" : String(leading - 1n)) + "999999";
    }
    const fraction = digits.slice(1, 6).replace(/0+$/, "");
    return digits[0] + (fraction ? "." + fraction : "") + "E" + exponent;
  }
}
