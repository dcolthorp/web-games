import { drawFriend, kids } from "./friends";

const roadX = (column: number) => 28 + column * 77;
const roadY = (lane: number) => 228 + lane * 95;

export function drawSchoolRoad(ctx: CanvasRenderingContext2D, tiles: string[]) {
  ctx.save();
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  const sky = ctx.createLinearGradient(0, 0, 0, 190);
  sky.addColorStop(0, "#695991");
  sky.addColorStop(1, "#ffb982");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 910, 200);
  function disc(x: number, y: number, r: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  disc(147, 97, 53, "#ffdf99");
  for (let i = 0; i < 24; i++) {
    const x = i * 40;
    disc(x, 147, 34 + 17 * Math.sin(i * 3.7), "#534365");
    disc(x, 174, 36 + 13 * Math.cos(i), "#28364a");
  }
  for (const x of [38, 278, 360, 530, 875]) {
    rect(x - 6, 95, 12, 105, "#412e42");
    for (let i = -1; i <= 1; i++) disc(x + i * 22, 81 + Math.abs(i) * 27, 34, i ? "#b75854" : "#ea8454");
  }
  rect(562, 78, 285, 115, "#a5514f");
  rect(556, 70, 297, 10, "#432b42");
  for (let x = 574; x < 835; x += 36) {
    for (const y of [92, 142]) {
      rect(x, y, 25, 35, "#643647");
      rect(x + 2, y + 2, 21, 28, "#ffdc9a");
      rect(x + 11, y, 3, 33, "#71404b");
    }
  }
  rect(649, 42, 112, 151, "#c66c55");
  rect(641, 36, 128, 10, "#422b42");
  disc(705, 75, 21, "#fff3cd");
  rect(703, 60, 4, 17, "#412742");
  rect(704, 74, 11, 4, "#412742");
  rect(646, 103, 118, 30, "#412742");
  ctx.font = "bold 21px monospace";
  ctx.fillStyle = "#ffecbe";
  ctx.fillText("SCHOOL", 705, 119);
  for (const x of [674, 706]) {
    rect(x, 136, 30, 57, "#49304a");
    rect(x + 4, 140, 22, 30, "#98c9cf");
  }
  rect(0, 193, 910, 66, "#897282");
  rect(0, 250, 910, 9, "#ffda98");
  rect(0, 259, 910, 301, "#323447");
  for (const y of [354, 449]) {
    for (let x = 10; x < 910; x += 58) rect(x, y, 32, 4, "#a9a5b3");
  }
  for (let y = 266; y < 550; y += 27) rect(835, y, 70, 15, "#fff1cd99");
  tiles.forEach((tile, i) => {
    if (tile !== "C") return;
    ctx.save();
    ctx.translate(roadX(i % 13), roadY(Math.floor(i / 13)));
    rect(-23, 10, 46, 8, "#161e32");
    ctx.fillStyle = "#ff7343";
    ctx.fill(new Path2D("M-19 10 L-4 -36 H4 L19 10Z"));
    ctx.fillStyle = "#ffefce";
    ctx.fill(new Path2D("M-13 -6 L-9 -18 H9 L13 -6Z"));
    ctx.restore();
  });
  ctx.restore();
}

export function drawRide(ctx: CanvasRenderingContext2D, from: number, to: number, step: number, face: HTMLImageElement) {
  const col = from % 13 * (1 - step) + to % 13 * step;
  const lane = Math.floor(from / 13) * (1 - step) + Math.floor(to / 13) * step;
  const angle = (col + lane) * Math.PI * 1.5;
  function line(color: string, width: number, ...coords: number[]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i < coords.length; i += 2) ctx.lineTo(coords[i]!, coords[i + 1]!);
    ctx.stroke();
  }
  function bike(x: number, y: number, kid: typeof kids[number]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineCap = "round";
    const shared = kid.name === "Mike";
    if (!shared) ctx.scale(.92, .92);
    const shirt = shared ? "#ff98b9" : "#63d7de";
    for (const wheel of [-23, 23]) {
      ctx.save();
      ctx.translate(wheel, 0);
      ctx.rotate(angle);
      line("#9fadbf", 1, -15, 0, 15, 0);
      line("#9fadbf", 1, 0, -15, 0, 15);
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#111626";
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#fff4dd";
      ctx.stroke();
      ctx.restore();
    }
    line(shirt, 3, -23, 0, -9, -20, 0, 0, -23, 0);
    line(shirt, 3, -9, -20, 17, -20, 0, 0);
    line("#dde4ee", 3, 23, 0, 15, -30, 22, -30);
    const foot = 8 * Math.cos(angle);
    line("#1c2037", 7, -10, -23, 6, -14 + foot / 2, foot, 8 * Math.sin(angle));
    line("#fff0d3", 4, foot, 8 * Math.sin(angle), foot + 7, 8 * Math.sin(angle));
    if (shared) {
      // The passenger sits on a rack over the rear axle, on the same frame.
      line("#192038", 4, -43, -22, -11, -22);
      line("#bcc8d9", 2, -39, -20, -23, 0, -14, -20);
      line("#ffbd91", 6, -31, -22, -19, -13, -21, 3);
      line("#fff1db", 5, -21, 2, -15, 3);
      ctx.fillStyle = "#ffb8cb";
      ctx.strokeStyle = "#642e50";
      ctx.lineWidth = 1.5;
      const dress = new Path2D("M-44 -20L-37 -45L-24 -44L-15 -19Q-30 -15 -44 -20Z");
      ctx.fill(dress);
      ctx.stroke(dress);
      line("#fff0df", 2, -41, -22, -20, -21);
      line("#ffcfda", 6, -33, -38, -23, -30, -10, -34);
      if (face.naturalWidth) ctx.drawImage(face, -51, -78, 42, 42);
    }
    ctx.save();
    ctx.translate(-3, -40);
    ctx.transform(1, 0, -.25, 1, 0, 0);
    drawFriend(ctx, kid, true);
    ctx.restore();
    line(kid.jacket, 7, -12, -33, -4, -24, 16, -30);
    line(kid.skin, 6, 16, -30, 19, -30);
    ctx.restore();
  }
  const sideX = 64 + (col - 1) * 70;
  bike(sideX, 229, kids[1]);
  bike(sideX + 96, 229, kids[2]);
  bike(roadX(col), roadY(lane), kids[0]);
}
