// Three passes, each with a wind-up, a bite at four seconds and a retreat.
export const encounterDuration = 18;

export function hullAt(seconds: number): number {
  return Math.max(0, 3 - Math.floor((seconds + 2) / 6));
}

export function drawDinosaur(ctx: CanvasRenderingContext2D, edge: number, y: number, seconds: number): void {
  const phase = seconds % 6;
  const wave = Math.sin(seconds * 5);
  const approach = Math.min(1, phase / 3);
  const lunge = Math.max(0, Math.min(1, phase - 3, (6 - phase) / 1.6));
  const jaw = Math.max(0, Math.min(1, (phase - 2.6) * 2, (4 - phase) * 6));
  const x = edge - 92 - 76 * (1 - lunge * lunge) - 145 * (1 - approach);
  ctx.save();
  ctx.translate(x, y + 6 * wave * (1 - lunge));
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#0b343e";
  function shape(path: string, color: string, outline = true): void {
    const part = new Path2D(path);
    ctx.fillStyle = color;
    ctx.fill(part);
    if (outline) ctx.stroke(part);
  }

  // Flexible tail, striped sail and swimming body.
  shape(`M-24 -15 Q-77 2 -122 ${wave * 21} Q-90 37 -21 19Z`, "#238577");
  shape("M-61 0 Q-52 -61 -18 -66 Q6 -68 27 -13Z", "#ff8745");
  shape("M-49 -21 L-40 -55 L-38 -22 L-24 -64 L-22 -20 L-8 -62 L-5 -14Z", "#b54139", false);
  shape("M-78 2 Q-39 -36 0 -23 L27 -43 L55 -23 Q32 19 3 25 Q-35 33 -78 2Z", "#3bbb89");
  shape("M-51 12 Q-6 23 33 -18 L48 -16 Q15 47 -51 12Z", "#ffe291", false);
  shape("M-50 -9 L-37 7 L-40 -15 M-28 -20 L-13 2 L-17 -22 M-7 -22 L4 -7 L4 -26", "#176859", false);
  shape(`M-10 5 Q-18 24 ${-38 + wave * 9} 29 L-22 31 L-29 37 Q3 30 6 9`, "#238577");
  // Hinged lower jaw and interlocking teeth.
  ctx.save();
  ctx.translate(36, -18);
  ctx.rotate(jaw * 0.65);
  shape("M-6 -4 L65 -4 Q64 14 8 13Z", "#7ad58f");
  shape("M0 -3 L61 -3 L48 3 L9 5Z", "#a72845", false);
  for (let i = 14; i < 60; i += 10) shape(`M${i} -2 l4 -8 3 8Z`, "#fff9df", false);
  ctx.restore();
  shape("M15 -29 Q17 -59 47 -53 L62 -42 L95 -42 Q109 -42 105 -21 L34 -21 L24 -12", "#46cd8e");
  for (let i = 44; i < 101; i += 10) shape(`M${i} -20 l4 10 4 -10Z`, "#fff9df", false);
  shape("M31 -45 L51 -40 Q41 -22 31 -45Z", "#ffdf53");
  ctx.fillStyle = "#092c38";
  ctx.fillRect(41, -41, 4, 7);
  ctx.fillRect(93, -37, 6, 4);
  ctx.strokeStyle = "#a0ffff";
  ctx.beginPath();
  ctx.ellipse(-24, 25, 66 + wave * 5, 9, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}

export type BiteSpot = { x: number; y: number };
export const biteRadius = 40;
export const aimAt = 1.1;
export const biteAt = 2.4;
export const recoverAt = 3.4;

export type Trex = BiteSpot & { facing: -1 | 1 };

export function moveTrex(rex: Trex, target: BiteSpot, dt: number): void {
  // Leave room for the head between the feet and the target.
  if (Math.abs(target.x - rex.x) > 5) rex.facing = target.x > rex.x ? 1 : -1;
  const dx = target.x - rex.facing * 55 - rex.x;
  const dy = target.y + 40 - rex.y;
  const step = Math.min(1, 215 * dt / Math.max(0.001, Math.hypot(dx, dy)));
  rex.x += dx * step;
  rex.y += dy * step;
}

export function drawTrex(ctx: CanvasRenderingContext2D, rex: Trex, seconds: number, spot: BiteSpot | null, swimming: boolean): void {
  const phase = seconds % 6;
  const stride = seconds * Math.PI * 2;
  let roar = Math.max(0, Math.cos(stride / 3)) ** 4;
  ctx.save();
  if (spot && phase >= aimAt && phase < recoverAt) {
    const approach = Math.min(1, (phase - aimAt) / 1.1);
    roar = phase < biteAt ? Math.min(1, approach * 3, (biteAt - phase) * 10) : 0;
    if (phase < biteAt) {
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, biteRadius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(237, 34, 56, 0.38)";
      ctx.fill();
      ctx.strokeStyle = "#ffef98";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, biteRadius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (phase - aimAt) / (biteAt - aimAt));
      ctx.strokeStyle = "#ff304d";
      ctx.stroke();
    }
  }
  ctx.translate(rex.x, rex.y);
  ctx.scale(rex.facing, 1);
  if (swimming) {
    ctx.strokeStyle = "#a6fcff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -18, 54 + 4 * Math.cos(stride), 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(-90, -130, 180, 114);
    ctx.clip();
    ctx.translate(0, 5 + 3 * Math.sin(stride));
  }
  ctx.fillStyle = "rgba(49, 15, 9, 0.4)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 37, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#411c2a";
  ctx.lineJoin = "round";
  ctx.lineWidth = 2.5;
  function part(path: string, color: string): void {
    const shape = new Path2D(path);
    ctx.fillStyle = color;
    ctx.fill(shape);
    ctx.stroke(shape);
  }
  function leg(phase: number, color: string): void {
    ctx.save();
    ctx.translate(9 * Math.cos(phase), -7 * Math.max(0, Math.sin(phase)));
    part("M-12 -42 Q12 -46 11 -26 L2 -15 L3 -7 Q17 -7 17 0 H-7 L-10 -17 L-5 -23 Q-20 -25 -12 -42Z", color);
    ctx.restore();
  }
  leg(stride + Math.PI, "#a43936");
  ctx.save();
  ctx.translate(0, -2 * Math.cos(2 * stride));
  const tail = -38 + 8 * Math.sin(stride);
  part(`M-72 ${tail} Q-43 -30 -24 -49 Q-12 -59 12 -58 L26 -76 L46 -53 Q29 -14 -7 -24 Q-43 -20 -72 ${tail}Z`, "#ec6034");
  part("M-28 -45 L-20 -34 L-19 -51 M-10 -55 L-1 -40 L0 -56 M9 -56 L16 -46 L18 -63", "#922a32");
  part("M18 -41 L30 -37 L37 -41 L38 -33 L29 -30 L17 -34", "#ffaf56");
  ctx.translate(26, -58);
  ctx.rotate(-0.18 * roar);
  ctx.save();
  ctx.rotate(0.52 * roar);
  part("M0 -6 H43 Q43 13 10 11 L0 6Z", "#ffb555");
  part("M4 -4 H39 Q25 6 9 4Z", "#97233c");
  // Saliva follows the lower jaw even when it swings open.
  ctx.fillStyle = "#8bfaff";
  const drip = (seconds * 1.6) % 1;
  ctx.fill(new Path2D(`M24 9 Q27 ${15 + 8 * drip} 29 9 L35 7 Q31 11 30 18 Q27 26 25 18Z`));
  ctx.beginPath();
  ctx.ellipse(27, 21 + 22 * drip * drip, 2.3, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  part("M-8 -9 Q-10 -38 13 -37 L38 -34 Q50 -32 47 -6 L12 -6 L3 0", "#ff743b");
  ctx.fillStyle = "#fff3c4";
  ctx.fill(new Path2D("M12 -5 l4 9 4 -9 4 8 4 -8 4 10 4 -10 4 7 4 -7Z"));
  part("M1 -27 L17 -22 Q7 -9 1 -27Z", "#ffe45e");
  ctx.fillStyle = "#31172a";
  ctx.fillRect(9, -23, 3, 5);
  ctx.fillRect(38, -23, 5, 4);
  // Oversized frames, a taped bridge and reflections on both lenses.
  ctx.strokeStyle = "#101023";
  ctx.lineWidth = 3.5;
  ctx.stroke(new Path2D("M-14 -30 L-3 -26 M20 -25 Q24 -29 28 -25"));
  for (const lens of [9, 36]) {
    ctx.beginPath();
    ctx.ellipse(lens, -23, lens === 9 ? 12 : 9, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(156,239,255,.38)";
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "white";
    ctx.fill(new Path2D(`M${lens - 6} -26 l5 -6 3 1 -6 7Z`));
  }
  ctx.fillRect(22, -30, 4, 7);
  ctx.restore();
  leg(stride, "#df502f");
  ctx.restore();
}
