export function drawDinerTile(ctx: CanvasRenderingContext2D, index: number, tile: string) {
  const col = index % 13;
  const row = Math.floor(index / 13);
  function box(x: number, y: number, width: number, height: number, color: string, radius = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }

  if (row === 0) {
    box(-35, -35, 70, 70, "#371729");
    box(-35, -35, 35, 16, "#df3943");
    box(0, -35, 35, 16, "#fff0bc");
    box(-35, 29, 70, 4, "#ff7888");
    if (col === 12) {
      ctx.font = "italic 900 31px Georgia";
      ctx.shadowColor = "#ff385b";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#ffe6ae";
      ctx.fillText("Benny's Burger's", -420, 5);
    }
    return;
  }
  if (tile === "D") {
    box(-35, -35, 70, 70, "#203a42");
    box(-31, -34, 62, 68, "#5bafb2");
    box(-27, -34, 54, 68, "#18323c");
    ctx.fillStyle = "#9affde";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("KITCHEN", 0, -12, 52);
    ctx.fill(new Path2D("M-13 13L0 0L13 13H5V25H-5V13Z"));
    return;
  }
  if (tile === "K") {
    box(-35, -35, 70, 70, "#6f8a98");
    for (const x of [-34, 1]) for (const y of [-34, 1]) {
      box(x, y, 33, 33, "#c3d9dc", 2);
    }
    return;
  }
  if (tile === "#" && row === 3 && col >= 10) {
    box(-35, -35, 70, 70, "#526171");
    box(-34, -33, 68, 48, "#a9bcc4", 4);
    box(-30, -28, 60, 38, "#242c39", 4);
    for (const x of [-15, 15]) {
      box(x - 12, -21, 24, 24, "#ff7953", 12);
      box(x - 9, -18, 18, 18, "#3a2732", 9);
      box(x - 4, 20, 8, 8, "#e5edf2", 4);
    }
    return;
  }
  if (tile === "#") {
    box(-35, -35, 70, 70, "#49212e");
    box(-32, -32, 64, 64, "#9a253a", 10);
    box(-30, -31, 60, 52, "#da3e48", 9);
    box(-25, -27, 50, 4, "#ff9290", 2);
    // This two-tile booth is already outside the walking aisles.
    if (col === 6 && row === 4) {
      drawSeatedGuest(ctx);
    } else if (col === 6 && row === 5) {
      box(-32, -35, 64, 54, "#753e32", 5);
      box(-32, -35, 64, 47, "#ffdcaa", 5);
      box(-27, -33, 14, 9, "#efb18b", 5);
      box(13, -33, 14, 9, "#efb18b", 5);
      // Coffee and a folded newspaper.
      box(8, -20, 22, 12, "#fff9e5", 5);
      box(8, -22, 17, 18, "#fff9e5", 4);
      box(10, -21, 13, 5, "#572c28", 3);
      box(-27, -19, 30, 24, "#f9f2d7", 2);
      box(-24, -16, 24, 4, "#3c3943");
      for (const y of [-9, -5, -1]) box(-24, y, 19, 2, "#87828a");
    } else if (row === 7 || col === 0 || col === 12 || (row + col) % 3 === 0) {
      box(-26, -19, 52, 42, "#ffdcaa", 12);
      box(-19, 6, 38, 12, "#ec8e36", 6);
      box(-21, 0, 42, 10, "#66262a", 5);
      box(-22, -4, 44, 6, "#92c353", 3);
      box(-20, -15, 40, 13, "#ffaf42", 9);
      for (const x of [-9, 0, 9]) box(x, -11, 3, 2, "#fffbd2");
    } else {
      for (const x of [-15, 0, 15]) box(x, -15, 2, 30, "#ae263b");
    }
    return;
  }
  box(-35, -35, 70, 70, (row + col) % 2 ? "#f9d9b2" : "#6fa6a6");
  if (tile === "F") {
    ctx.shadowColor = "#ffe247";
    ctx.shadowBlur = 16;
    box(-33, -33, 66, 66, "#28253d", 12);
    ctx.shadowBlur = 0;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i - 2.5) * .09);
      box(i * 6 - 18, -22 - (i % 3) * 4, 6, 36, i % 2 ? "#ffda43" : "#ffa230", 2);
      ctx.restore();
    }
    ctx.fillStyle = "#ed293d";
    ctx.fill(new Path2D("M-24 -7 Q0 5 24 -7 L18 26 H-18Z"));
    ctx.fillStyle = "#fff4c2";
    ctx.font = "bold 13px monospace";
    ctx.fillText("FRIES", 0, 12);
  }
}

export function drawBenny(ctx: CanvasRenderingContext2D, x: number, y: number, frozen: boolean, now: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#20172a";
  function shape(path: string, color: string) {
    const outline = new Path2D(path);
    ctx.fillStyle = color;
    ctx.fill(outline);
    ctx.stroke(outline);
  }
  shape("M-13 11h26v18h-10v-9h-6v9h-10Z", "#302e50");
  if (!frozen && now) ctx.translate(0, Math.sin(now / 160) * 1.6);
  shape("M-11 -3Q-22 -3 -24 12L-16 15L-13 9V19H13V9L16 15L24 12Q22 -3 11 -3Z",
    "#da3e48");
  shape("M-10 -1H10L16 21H-16Z", "#fff4d4");
  ctx.fillStyle = "#922039";
  ctx.fillRect(-14, 6, 28, 12);
  ctx.fillStyle = "white";
  ctx.font = "bold 8px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("BENNY", 0, 12, 26);
  shape("M-15 -20Q0 -33 15 -20V-8Q14 3 0 3Q-14 3 -15 -8Z", "#eeae78");
  shape("M-17 -13Q-22 -32 0 -31Q21 -32 17 -13L8 -20Q-2 -12 -17 -13Z",
    "#543338");
  ctx.fillStyle = "#20172a";
  for (const eye of [-7, 4]) ctx.fillRect(eye, -11, 4, 5);
  ctx.fillRect(-4, -3, 8, 2);
  if (frozen) {
    ctx.strokeStyle = "#b9ffff";
    shape("M-30 -24L-17 -33H20L30 -19V22L18 32H-21L-30 20Z", "#44dafa88");
    ctx.stroke(new Path2D("M-24 0L-4 -24 M-23 12L-12 -1"));
  }
  ctx.restore();
}

function drawSeatedGuest(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.strokeStyle = "#342335";
  ctx.lineWidth = 2;
  function oval(x: number, y: number, rx: number, ry: number, color: string) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = "#255765";
  const sweater = new Path2D("M-27 34Q-28 8 -10 6H10Q28 8 27 34Z");
  ctx.fill(sweater);
  ctx.stroke(sweater);
  ctx.fillStyle = "#fff3d4";
  ctx.fill(new Path2D("M-11 9H11L0 24Z"));
  for (const side of [-1, 1]) {
    oval(18 * side, -5, 5, 9, "#f6f3df");
    oval(18 * side, 1, 4, 5, "#e69e78");
  }
  oval(0, -6, 17, 20, "#efb18b");
  ctx.fillStyle = "#fff8e8";
  ctx.fill(new Path2D("M-12 -20Q-8 -31 6 -29L1 -25L12 -26Q6 -19 -12 -20"));
  ctx.fillRect(-3, -5, 6, 2);
  for (const side of [-1, 1]) {
    oval(8 * side, -4, 7, 6, "#d6eced");
    ctx.fillStyle = "#342335";
    ctx.fillRect(8 * side - 1, -5, 3, 4);
  }
  oval(0, 2, 4, 3, "#df8967");
  ctx.fillStyle = "#fff9e7";
  ctx.fill(new Path2D("M-12 9Q-9 2 0 5Q9 2 12 9Q3 11 0 7Q-3 11 -12 9"));
  ctx.restore();
}
