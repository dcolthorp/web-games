import { onLand, type Organism } from "./evolution";
import type { World } from "./world";

type Pen = CanvasRenderingContext2D;
function oval(c: Pen, x: number, y: number, rx: number, ry: number, color: string, tilt = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, tilt, 0, Math.PI*2);
  c.fill();
}
function shape(c: Pen, color: string, path: string) {
  c.fillStyle = color;
  c.fill(new Path2D(path));
}

export function shark(c: Pen, phase: number) {
  c.translate(-21, 0);
  c.save();
  c.translate(-22, 0);
  c.scale(.9 + .2 * Math.sin(phase), 1);
  shape(c, "#6396bc", "M4 0 Q-8 -4 -23 -23 L-16 0 L-20 14Z");
  c.restore();
  shape(c, "#75a7cc", "M-6 -7 Q-7 -14 -15 -22 Q-1 -20 6 -7Z");
  shape(c, "#8bbad5", "M-29 0 Q9 -24 32 -2 L18 1 L26 5 Q10 16 -29 0");
  shape(c, "#e4ffff", "M-26 0 Q0 5 18 1 L26 5 Q10 16 -26 0");
  shape(c, "#527aa9", "M8 4 L-10 20 L-3 3Z");
  shape(c, "#fff", "M21 1l2 3 1-4 2 3 1-4Z");
  for (let i = 0; i < 3; i++) oval(c, 6+i*3,-2,.8,4,"#294166",-.25);
  oval(c, 20,-4,2.4,2.4,"#101830");
  oval(c, 21,-5,.65,.65,"white");
}

export function coral(c: Pen, cell: Organism, age: number) {
  const color = cell.health < .65 ? "#ffeedd" : ["#ff755f","#ffae69","#ec76c8"][cell.genes.pigment%3]!;
  const size = .35 + .65 * Math.min(1, age / 12);
  c.scale(size, size);
  c.lineCap = "round";
  for (let i = -2; i <= 2; i++) {
    const x = i * 12;
    const y = -52 + i*i*6 + 4*Math.sin(i + cell.lineage);
    c.strokeStyle = color;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(0,0);
    c.bezierCurveTo(0,-20,x,-10,x,y);
    c.moveTo(x,y+16);
    c.lineTo(x+7,y+10);
    c.lineTo(x+7,y+4);
    c.stroke();
    oval(c,x,y,3.5,3.5,"#ffdbb0");
    oval(c,x+7,y+4,3.5,3.5,"#ffdbb0");
  }
  oval(c,0,0,18,5,"#305177");
}

function animal(c: Pen, cell: Organism, t: number) {
  const kind = cell.genes.branch;
  const stride = Math.sin(t*5);
  if (kind === "bird") {
    oval(c,0,0,16,8,"#ffbf49");
    shape(c,"#ee7840","M-10 0L-24 -8L-22 4Z");
    oval(c,12,-4,7,7,"#ffe28d");
    shape(c,"#d06035","M18 -5L26 -2L18 0Z");
    oval(c,14,-6,2,2,"#161e3b");
    oval(c,-5,-3+stride*6,15,5,"#34669d",.8-stride);
  } else if (kind === "amphibian") {
    c.translate(0,-12*Math.max(0,stride));
    oval(c,0,0,16,10,"#94d647");
    oval(c,10,-6,11,8,"#b3ee6b");
    oval(c,-10,3,9,6,"#4ba361",.55);
    oval(c,12,-12,5,5,"#fffcca");
    oval(c,14,-12,2.5,3,"#232041");
    oval(c,9,6,3,7,"#7dc842",-.45);
    oval(c,-6,9,9,2,"#83c535");
  } else if (kind === "reptile") {
    shape(c,"#158566","M0 0Q-30 -11 -43 6Q-24 1 0 8Z");
    for (const side of [-1,1]) oval(c,side*10,6,3,8,"#226656",side*stride*.7);
    oval(c,0,0,19,8,"#2cab88");
    oval(c,16,-4,11,6,"#69e0a0");
    oval(c,19,-6,2,2,"#102635");
    for(let i=0;i<4;i++) oval(c,i*6-12,-3,2,2,"#f3de69");
  } else {
    for (const side of [-1,1]) oval(c,side*10,9,4,8,"#8f493b",side*stride*.5);
    oval(c,-20,-5,6,6,"#ffebd1");
    oval(c,0,0,18,12,"#cc7046");
    oval(c,12,-20,4,10,"#a15340",-.48);
    oval(c,18,-20,4,11,"#f4a671",-.14);
    oval(c,15,-8,10,10,"#f4a671");
    oval(c,22,-5,5,4,"#ffebd1");
    oval(c,19,-10,2,2,"#331e30");
  }
}

export function drawLand(c: Pen, w: World, day: number, zoom: number, fx: number, fy: number) {
  const { width, height } = c.canvas;
  c.save();
  c.translate(width/2,height/2);
  c.scale(zoom,zoom);
  c.translate(-(1+fx)*width/2,-(1+fy)*height/2);
  const sky = c.createLinearGradient(0,0,0,height);
  sky.addColorStop(0, "#3756a4");
  sky.addColorStop(.56, "#ffce99");
  sky.addColorStop(1,"#2c5072");
  c.fillStyle = sky;
  c.fillRect(-width,-height,width*3,height*3);
  oval(c,.74*width,height*.33,height*.105,height*.105,"#ffedbc");
  for (let i=-2;i<10;i++) {
    oval(c,i*width*.18,height*.69,width*.22,height*(.25+.12*Math.sin(i*4)),"#64678a");
    oval(c,i*width*.16,height*.69,width*.18,height*(.18+.09*Math.cos(i*3)),"#405578");
  }
  c.fillStyle = w.temp < -8 ? "#bcd9df" : w.plants > .01 ? "#467d56" : "#a9704a";
  c.fillRect(-width,height*.59,width*3,height);
  const unit = Math.min(width/740,height/350);
  for(let i=0;i<Math.min(38,w.plants*400);i++) {
    const x = width*((i*.618)%1), y = height*(.58+.055*Math.cos(i));
    const r = (12+6*Math.sin(i*4))*unit;
    c.fillStyle = "#533946";
    c.fillRect(x-r*.16,y-2*r,r*.32,2*r);
    oval(c,x,y-r*2,r,r*1.4,i%2 ? "#19705c" : "#31986a");
  }
  c.fillStyle = "#2b99ae";
  c.fillRect(-width,height*.86,width*3,height);
  for (const cell of w.life.population) {
    if (!onLand(cell.genes)) continue;
    const t = day - cell.birth;
    const x = cell.oldX + (cell.x-cell.oldX)*(day%.25)*4;
    const y = cell.genes.branch === "bird" ? .32+.09*Math.sin(t+cell.lineage) : cell.y;
    c.save();
    c.translate(x*width,y*height);
    c.scale(Math.cos(cell.angle)<0 ? -unit : unit,unit);
    if (cell.mutant && t < 4) {
      c.strokeStyle = "#fff99d";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0,-5,35,0,Math.PI*2);
      c.stroke();
    }
    animal(c,cell,t);
    c.restore();
  }
  c.fillStyle = "rgba(49,32,50," + w.dust*.65 + ")";
  c.fillRect(-width,-height,width*3,height*3);
  c.restore();
}
