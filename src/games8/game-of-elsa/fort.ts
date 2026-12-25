export function drawRoom(ctx: CanvasRenderingContext2D, fort: number) {
  ctx.save();
  const floor = ctx.createRadialGradient(455, 230, 20, 455, 230, 510);
  floor.addColorStop(0, "#b15c65");
  floor.addColorStop(1, "#472442");
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, 910, 560);
  ctx.strokeStyle = "#ffbf9133";
  for (let y = 0; y < 560; y += 35) {
    ctx.strokeRect(0, y, 910, 35);
    for (let x = (y % 70 ? 110 : 0); x < 910; x += 220) ctx.strokeRect(x, y, 220, 35);
  }
  ctx.fillStyle = "#422e50";
  ctx.beginPath();
  ctx.roundRect(70, 70, 770, 420, 28);
  ctx.fill();
  for (const inset of [76, 83]) {
    ctx.strokeStyle = "#d88787";
    ctx.beginPath();
    ctx.roundRect(inset, inset, 910 - inset * 2, 560 - inset * 2, 22);
    ctx.stroke();
  }
  ctx.translate(fort % 13 * 70 + 35, Math.floor(fort / 13) * 70 + 35);
  ctx.fillStyle = "#241831";
  ctx.fill(new Path2D("M-103 26 Q-53 -80 0 -95 Q53 -80 103 26Z"));
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.fillStyle = "#6096a6";
    ctx.fill(new Path2D("M0 -96 Q78 -75 111 27 L61 27 Q56 -40 0 -63Z"));
    ctx.fillStyle = "#94d4c5";
    ctx.fill(new Path2D("M0 -96 Q47 -68 61 27 L49 27 Q46 -42 0 -63Z"));
    ctx.restore();
  }
  for (let i = -9; i <= 9; i++) {
    const x = i * 44;
    const y = -88 + 30 * Math.abs(Math.sin(i * .55));
    ctx.shadowBlur = 14;
    ctx.shadowColor = ctx.fillStyle = i % 2 ? "#ffe4a0" : "#ff9287";
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  for (const i of [-1, 1, 0]) {
    ctx.save();
    ctx.translate(i * 67, i ? 12 : 27);
    ctx.rotate(i * .22);
    ctx.fillStyle = i ? "#eb8793" : "#ffcd92";
    ctx.beginPath();
    ctx.roundRect(-38, -13, 76, 26, 12);
    ctx.fill();
    ctx.strokeStyle = "#fff2cb";
    ctx.stroke();
    ctx.restore();
  }
  ctx.translate(187, -29);
  drawFurniture(ctx);
  ctx.restore();
}

function drawFurniture(ctx: CanvasRenderingContext2D) {
  function box(x: number, y: number, w: number, h: number, radius: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }
  // Upholstered couch with two cushions and a pair of throw pillows.
  box(-85, -32, 170, 85, 17, "#21172d99");
  box(-81, -39, 162, 84, 15, "#183849");
  for (const x of [-65, 1]) {
    box(x, -35, 64, 42, 9, "#458c90");
    box(x, 6, 64, 30, 7, "#69b4ae");
    box(x + 4, 9, 55, 3, 2, "#a3d4bf");
  }
  for (const side of [-1, 1]) {
    box(side * 72 - 10, -12, 20, 52, 9, "#33717a");
    ctx.save();
    ctx.translate(side * 48, -7);
    ctx.rotate(side * .32);
    box(-14, -14, 28, 28, 6, side < 0 ? "#ed8b99" : "#f6bd72");
    ctx.restore();
  }
  box(-61, 65, 122, 40, 10, "#21172d99");
  for (const x of [-49, 41]) box(x, 80, 8, 20, 2, "#482335");
  box(-59, 60, 118, 32, 7, "#71383a");
  box(-59, 55, 118, 30, 7, "#cd7852");
  box(-54, 58, 108, 3, 2, "#f7ad78");
  box(-46, 68, 62, 2, 1, "#ad5740");
  box(-12, 76, 55, 2, 1, "#ad5740");
}

export function drawSeated(ctx: CanvasRenderingContext2D, portrait: HTMLImageElement) {
  ctx.save();
  ctx.fillStyle = "#3679a5";
  ctx.beginPath();
  ctx.roundRect(-16, -9, 32, 30, 10);
  ctx.fill();
  ctx.fillStyle = "#fac2b0";
  ctx.fillRect(-9, -5, 18, 21);
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#293454";
    ctx.beginPath();
    ctx.ellipse(side * 7, 17, 17, 7, -side * .36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffbd91";
    ctx.beginPath();
    ctx.arc(side * 10, 10, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(0, -23, 19, 21, 0, 0, Math.PI * 2);
  ctx.clip();
  if (portrait.naturalWidth) ctx.drawImage(portrait, -27, -46, 54, 54);
  ctx.restore();
}
