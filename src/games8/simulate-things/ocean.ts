import { coral, shark } from "./habitats";
import { colors, isFish, onLand, type Organism } from "./evolution";
import type { World } from "./world";

type Pen = CanvasRenderingContext2D;

function eye(c: Pen, x: number, y: number, r: number) {
  for (const [color, dx, dy, scale] of [
    ["#fffbea", 0, 0, 1], ["#10172f", .18, 0, .72], ["white", .35, -.3, .19],
  ] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x + dx*r, y + dy*r, scale*r, 0, 2*Math.PI);
    c.fill();
  }
}

function fin(c: Pen, x: number, y: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x-4, y-7, x-14, y-9);
  c.lineTo(x-11, y+3);
  c.fill();
}

function fish(c: Pen, cell: Organism, phase: number, color: string) {
  const { genes, behavior } = cell;
  const flex = Math.sin(phase * 1.6);
  const gape = behavior === "feeding" || behavior === "hunting" ? 4 : 1;
  c.scale(1 + (genes.segments - 3) * .12, 1 + (genes.segments - 3) * .09);
  c.translate(-11, 0);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-13, 0);
  c.quadraticCurveTo(-23, -8, -35 + 3*flex, -12);
  c.lineTo(-31 + 5*flex, 0);
  c.lineTo(-35 + 3*flex, 12);
  c.quadraticCurveTo(-23, 8, -13, 0);
  c.fill();
  fin(c, 2, -8, color);
  c.beginPath();
  c.moveTo(20, -gape);
  c.bezierCurveTo(13, -17, -3, -15, -21, 0);
  c.bezierCurveTo(-2, 16, 14, 15, 20, gape);
  c.lineTo(13, 0);
  c.closePath();
  const scales = c.createLinearGradient(0,-13,0,12);
  scales.addColorStop(0,"#193a75");
  scales.addColorStop(.38,color);
  scales.addColorStop(1,"#fff5d6");
  c.fillStyle = scales;
  c.fill();
  if (genes.shell) {
    c.strokeStyle = "#e5eaff";
    c.lineWidth = 2;
    c.stroke();
  }
  c.save();
  c.clip();
  c.strokeStyle = "#21305d66";
  c.lineWidth = 3;
  for (let x = -14; x < 4; x += 7) {
    c.beginPath();
    c.moveTo(x+4, -14);
    c.quadraticCurveTo(x-4, -6, x, 6);
    c.stroke();
  }
  c.restore();
  c.save();
  c.scale(1,-1);
  fin(c, 4, -1, "#2b4988bb");
  c.restore();
  eye(c, 11, -4, 4);
}

function organism(c: CanvasRenderingContext2D, cell: Organism, day: number) {
  const { genes, birth, mutant } = cell;
  const color = colors[genes.pigment]!;
  const age = day - birth;
  const phase = age * 5;
  const length = (genes.segments - 1) * 13;
  const radius = genes.segments === 1 ? 12 : 10;
  const blend = (day % .25) * 4;
  const heading = cell.oldAngle + (cell.angle - cell.oldAngle) * blend;
  if (genes.branch === "coral") {
    coral(c, cell, age);
    return;
  }
  c.rotate(heading);
  if (Math.cos(heading) < 0) c.scale(1, -1);
  if (cell.behavior === "feeding" || day < cell.digestUntil - 2.5) {
    c.fillStyle = "#ffe593";
    c.font = "bold 10px monospace";
    c.fillText("+", 15, -10);
  }
  if (mutant && age < 4) {
    c.strokeStyle = "#fff6a4";
    c.lineWidth = 1.7;
    c.beginPath();
    c.ellipse(-length / 2, 0, length / 2 + 19 + Math.sin(phase), 19 + Math.sin(phase), 0, 0, Math.PI * 2);
    c.stroke();
  }
  if (genes.branch === "shark") {
    shark(c, phase);
    return;
  }
  if (isFish(genes)) {
    fish(c, cell, phase, color);
    return;
  }
  if (genes.fins) {
    fin(c, 0, -5, color);
    c.save();
    c.scale(1, -1);
    fin(c, 0, -5, color);
    c.restore();
  }
  if (genes.tail) {
    c.beginPath();
    c.strokeStyle = color;
    c.lineWidth = 2;
    for (let i = 0; i <= 32; i++) c.lineTo(-length - 6 - i, Math.sin(phase * 2 - i / 5) * i / 4);
    c.stroke();
  }
  for (let i = genes.segments - 1; i >= 0; i--) {
    c.save();
    c.translate(-i * 13, i * Math.sin(phase - i * .8));
    const r = radius * (1 - .075 * i);
    c.beginPath();
    c.arc(0, 0, r, 0, 2 * Math.PI);
    c.fillStyle = "#073554";
    c.fill();
    c.fillStyle = color + "85";
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 1.7;
    c.stroke();
    if (genes.shell) {
      c.beginPath();
      c.arc(0, 0, r + 3, 0, 2 * Math.PI);
      c.strokeStyle = "#eee4ff";
      c.lineWidth = 2.5;
      c.stroke();
    }
    c.fillStyle = genes.optimum === 16 ? color : genes.optimum > 16 ? "#ff7055" : "#9fdcff";
    c.beginPath();
    c.arc(1, 0, r * .47, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#eeffff";
    c.beginPath();
    c.arc(-r * .45, -r * .4, 1.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  if (genes.eyes) eye(c, 4, -4, 3.8);
  if (genes.mouth) {
    c.fillStyle = "#260c36";
    c.beginPath();
    c.ellipse(9, 2, 3.5, cell.behavior === "hunting" ? 4 : 1.6, 0, 0, Math.PI*2);
    c.fill();
  }
}

export function drawOcean(c: CanvasRenderingContext2D, world: World, day: number, zoom: number, focusX: number, focusY: number) {
  const { width: w, height: h } = c.canvas;
  c.save();
  const sea = c.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, "#5af2dc");
  sea.addColorStop(.22, "#107eaa");
  sea.addColorStop(.65, "#0a416e");
  sea.addColorStop(1, "#09162f");
  c.fillStyle = sea;
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#16112a";
  c.globalAlpha = world.dust * .7 + world.ice * .22;
  c.fillRect(0, 0, w, h);
  c.globalAlpha = 1;
  for (let i = 0; i < 10; i++) {
    const x = (i + .4 * Math.sin(i * 99 + day * .3)) * w / 9;
    c.fillStyle = "#bdfff50c";
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + w * .04, 0);
    c.lineTo(x - w * .08, h);
    c.lineTo(x - w * .25, h);
    c.fill();
  }
  const scale = Math.min(w / 680, h / 335) * zoom;
  c.lineCap = "round";
  for (let i = 0; i < 48; i++) {
    const x = w * i / 47;
    const y = h * (.9 + .035 * Math.sin(i * .4));
    c.fillStyle = i%2 ? "#082139" : "#0a2840";
    c.beginPath();
    c.ellipse(x, y + .1*h, w*.09, h*.15, 0, 0, Math.PI*2);
    c.fill();
  }
  for (let i = 0; i < 120; i++) {
    const x = (i * .618 + .005 * day) % 1;
    const y = (i * .413 + .02 * Math.sin(day + i) + 1) % 1;
    c.fillStyle = "#c3ffff55";
    c.beginPath();
    c.arc(x*w, y*h, .5 + i%4 * .4, 0, Math.PI * 2);
    c.fill();
  }
  const blend = (day % .25) * 4;
  // Keep hunters visible when swimming through a dense colony.
  const layer = (cell: Organism) => cell.genes.branch === "shark" ? 2 : isFish(cell.genes) ? 1 : 0;
  for (const cell of world.life.population.filter(c => !onLand(c.genes)).sort((a,b) => layer(a) - layer(b))) {
    c.save();
    const x = cell.oldX + (cell.x - cell.oldX) * blend;
    const y = cell.oldY + (cell.y - cell.oldY) * blend;
    c.translate(w/2 + (x - .5 - focusX/2)*w*zoom, h/2 + (y - .5 - focusY/2)*h*zoom);
    c.globalAlpha = .5 + .5 * cell.health;
    const growth = cell.birth === 0 ? 1 : Math.min(1, .55 + (day - cell.birth) * .4);
    const size = scale * growth * (cell.genes.branch === "shark" ? 1.35 : cell.genes.branch === "coral" || isFish(cell.genes) ? 1 : .62);
    c.scale(size, size);
    organism(c, cell, day);
    c.restore();
  }
  c.restore();
}
