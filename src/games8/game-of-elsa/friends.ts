import facesUrl from "./friends.svg";

export const faces = new Image();
faces.src = facesUrl;

export const kids = [
  { name: "Mike", skin: "#ffd2b8", frame: 0, jacket: "#ced8e0", shirt: "#214b94", collar: "#fff6dc" },
  { name: "Dustin", skin: "#f6bf93", frame: 1, jacket: "#12666e", shirt: "#1b7780", collar: "#42a6a8" },
  { name: "Lucas", skin: "#95553c", frame: 2, jacket: "#bd4937", shirt: "#19675e", collar: "#d8ad80" },
] as const;

type Friend = typeof kids[number];

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

// Both poses share the same jacket and face, centered on the chin.
export function drawFriend(ctx: CanvasRenderingContext2D, kid: Friend, riding = false) {
  ctx.save();
  const { name } = kid;
  ctx.fillStyle = kid.jacket;
  ctx.fillRect(-13, -3, 26, 23);
  ctx.fillStyle = kid.shirt;
  ctx.fillRect(-6, 0, 12, 20);
  if (name !== "Dustin") {
    ctx.fillStyle = "#fff4d8";
    for (const y of [6, 14]) ctx.fillRect(-6, y, 12, 3);
    ctx.fillStyle = "#ffb344";
    ctx.fillRect(-6, 11, 12, 2);
  }
  ctx.fillStyle = kid.collar;
  ctx.fill(new Path2D(name === "Dustin"
    ? "M-15 3Q-15 -6 -8 -4L0 5L9 -4Q16 -5 15 3L0 11Z"
    : "M-14 2L-9 -5L0 0L-7 7Z M14 2L9 -5L0 0L7 7Z"));
  if (faces.naturalWidth) {
    const size = riding ? 42 : 48;
    ctx.drawImage(faces, kid.frame * 200, 0, 200, 200, -size / 2, -size * .78, size, size);
  }
  ctx.restore();
}

// The porch sits just above the end of the path, outside the walkable tiles.
export function drawFriends(ctx: CanvasRenderingContext2D, exit: number, arrived: boolean) {
  ctx.save();
  ctx.translate((exit % 13 - 1) * 70 + 35, Math.floor(exit / 13) * 70);
  ctx.fillStyle = "#472c3c";
  ctx.fillRect(-105, -140, 210, 140);
  for (let y = -136; y < 0; y += 12) {
    ctx.fillStyle = "#704449";
    ctx.fillRect(-105, y, 210, 10);
  }
  ctx.fillStyle = "#221c32";
  ctx.fillRect(-105, -140, 210, 35);
  ctx.fillStyle = "#ffde96";
  ctx.font = "bold 17px monospace";
  ctx.fillText(arrived ? "You made it!" : "Over here!", 0, -121);
  for (const [i, kid] of kids.entries()) {
    ctx.save();
    ctx.translate((i - 1) * 65, -9);
    ctx.lineCap = "round";
    ctx.lineWidth = 9;
    for (const side of [-1, 1]) {
      ctx.strokeStyle = "#222b4a";
      ctx.beginPath();
      ctx.moveTo(side * 6, -29);
      ctx.lineTo(side * 8, -2);
      ctx.stroke();
      ctx.fillStyle = "#fff2d6";
      ctx.fillRect(side * 9 - 6, -3, 12, 6);
      const hand = side === 1 || arrived ? -57 : -28;
      ctx.strokeStyle = kid.jacket;
      ctx.beginPath();
      ctx.moveTo(side * 8, -44);
      ctx.lineTo(side * 25, hand);
      ctx.stroke();
      dot(ctx, side * 26, hand, 5, kid.skin);
    }
    ctx.translate(0, -46);
    ctx.scale(1, 1.12);
    drawFriend(ctx, kid);
    ctx.restore();
  }
  ctx.restore();
}
