import { drawLand } from "./habitats";
import { drawOcean } from "./ocean";
import { World, clamp } from "./world";

const tau = Math.PI * 2;
const size = 256;
const radius = size / 2;

// Wrap each octave around the sphere so a full rotation has no seam.
function texture(stretch: number) {
  const map = new Float32Array(size * size * 2);
  for (let scale = 64; scale >= 1; scale /= 2) {
    const cols = size * 2 / scale;
    const rows = size * stretch / scale;
    const grid = Float32Array.from({ length: cols * (rows + 1) }, () => Math.random() - .5);
    for (let y = 0; y < size; y++) {
      const v = y * stretch / scale;
      const row = Math.floor(v) * cols;
      const fy = v % 1;
      for (let x = 0; x < size * 2; x++) {
        const u = x / scale;
        const a = row + Math.floor(u);
        const b = row + (Math.floor(u) + 1) % cols;
        const fx = u % 1;
        const top = grid[a]! * (1 - fx) + grid[b]! * fx;
        const bottom = grid[a + cols]! * (1 - fx) + grid[b + cols]! * fx;
        map[y * size * 2 + x]! += (top * (1 - fy) + bottom * fy) * Math.sqrt(scale / 64);
      }
    }
  }
  return map;
}

export function createView(canvas: HTMLCanvasElement, world: World) {
  const ctx = canvas.getContext("2d")!;
  const land = texture(1);
  const weather = texture(3);
  const globe = document.createElement("canvas");
  globe.width = globe.height = size;
  const surface = globe.getContext("2d")!;
  const pixels = surface.createImageData(size, size);
  const points: { i: number; row: number; lon: number; latitude: number; light: number; rim: number }[] = [];
  for (let i = 0; i < size * size; i++) {
    const x = (i % size + .5) / radius - 1;
    const y = (Math.floor(i / size) + .5) / radius - 1;
    if (x*x + y*y >= 1) continue;
    const z = Math.sqrt(1 - x*x - y*y);
    const row = Math.floor((.5 + Math.asin(y) / Math.PI) * size) * size * 2;
    const lon = Math.floor((.5 + Math.atan2(x, z) / tau) * size * 2);
    const light = clamp(.38 + .76 * (-x * .64 - y * .42 + z * .64), .14, 1.14);
    points.push({ i: i * 4, row, lon, latitude: Math.abs(y), light, rim: (1 - z) ** 3 });
  }
  const stars = Array.from({ length: 210 }, () => [Math.random(), Math.random()] as const);

  function paint(day: number) {
    const turn = Math.floor(day * 5);
    const drift = Math.floor(day * 8);
    const coast = (world.water - .8) * .46 + .035;
    const clouds = .51 - world.vapor * 1.32 - world.dust * .33;
    for (const {i, row, lon, latitude, light, rim} of points) {
      const h = land[row + ((lon + turn) % 512)]! - coast;
      const vapor = weather[row + ((lon + drift) % 512)]!;
      let rgb = h < -.29 ? 0x154bbb : h < -.095 ? 0x1679d8 : h < 0 ? 0x36c9dd
        : h < .034 ? 0xf9df92 : h > .56 ? 0xe6e3cf : h > .43 ? 0x937868
        : h > world.plants * .9 ? 0xd99a57 : h > .25 ? 0x179668 : h > .12 ? 0x36c675 : 0x96dc69;
      if (latitude + h * .13 > 1 - world.ice) rgb = 0xd8faff;
      if (vapor > clouds) rgb = world.dust > .3 ? 0xe9bd9d : 0xf1fbff;
      const shade = Math.round(light * 12) / 12;
      pixels.data[i] = (rgb >> 16) * shade + 70 * rim + world.heat * .85;
      pixels.data[i+1] = ((rgb >> 8) & 255) * shade + 174 * rim;
      pixels.data[i+2] = (rgb & 255) * shade + 235 * rim + 33 * (1 - shade);
      pixels.data[i+3] = 255;
    }
    surface.putImageData(pixels, 0, 0);
  }

  function circle(x: number, y: number, r: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
  }

  return (fraction: number, zoom: number, focusX: number, focusY: number, habitat: "planet" | "ocean" | "land") => {
    const day = world.day + fraction;
    const w = Math.round(canvas.clientWidth * 1.5);
    const h = Math.round(canvas.clientHeight * 1.5);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.clearRect(0, 0, w, h);
    if (habitat !== "planet") {
      const render = habitat === "land" ? drawLand : drawOcean;
      render(ctx, world, day, zoom, focusX, focusY);
      return;
    }
    stars.forEach(([x, y], i) => {
      if (Math.abs(x - .5) < .31 && (y < .18 || y > .85)) return;
      ctx.globalAlpha = .58 + .35 * Math.sin(i + day);
      if (i % 17 === 0) {
        ctx.fillStyle = i % 2 ? "#7ffade" : "#ffe5ab";
        ctx.font = "28px serif";
        ctx.fillText("✦", x*w, y*h);
      } else circle(x*w, y*h, i%3 === 0 ? 1.9 : 1, "#dde3ff");
    });
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(w / 2, h * .52);
    const r = Math.min(h * .335, w * .32);
    const orbit = Math.min(w * .435, r * 1.95);
    const angle = day * .16 + .5;
    ctx.scale(zoom, zoom);
    ctx.translate(-focusX * r, -focusY * r);
    ctx.rotate(-.24);
    ctx.strokeStyle = "#969bee66";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, orbit, r * .47, 0, 0, tau);
    ctx.stroke();
    const moon = () => {
      const x = Math.cos(angle) * orbit;
      const y = Math.sin(angle) * r * .47;
      circle(x, y, r * .12, "#8583ab");
      circle(x-r*.02, y-r*.02, r*.103, "#f6e4ca");
      circle(x-r*.05, y-r*.04, r*.032, "#bdadac");
      circle(x+r*.025, y+r*.02, r*.022, "#bdadac");
    };
    if (Math.sin(angle) < 0) moon();
    const glow = ctx.createRadialGradient(0,0,r*.95,0,0,r*1.32);
    glow.addColorStop(0, world.heat > 5 ? "#ff884f" : "#5acffe");
    glow.addColorStop(.24, "#436eff50");
    glow.addColorStop(1, "#23347900");
    ctx.fillStyle = glow;
    ctx.fillRect(-r*1.4,-r*1.4,r*2.8,r*2.8);
    paint(day);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(globe, -r, -r, r*2, r*2);
    ctx.beginPath();
    ctx.ellipse(0, 0, orbit, r * .47, 0, 0, Math.PI);
    ctx.stroke();
    if (Math.sin(angle) >= 0) moon();
    const t = (world.elapsed + fraction) / 8;
    if (t < 1) {
      ctx.scale(r, r);
      ctx.globalAlpha = 1 - t;
      if (world.event === "Solar flare" || world.event === "Dust storm") {
        ctx.strokeStyle = world.event === "Solar flare" ? "#ffad58" : "#eabe98";
        ctx.lineWidth = .045;
        for (let i = 0; i < 10; i++) {
          ctx.beginPath();
          ctx.arc(0,0,1.04+i*.025, t*9+i, t*9+i+2);
          ctx.stroke();
        }
      } else {
        const impact = world.event === "Meteor impact";
        const fire = world.event === "Wildfire";
        const fall = Math.max(0, 1 - t * 6);
        if (impact && fall) {
          for (let i = 0; i < 24; i++) {
            circle(-.3-fall-i*.021,-.4-fall-i*.021,.09-i*.003,i < 5 ? "#fff8bb" : "#ff673e");
          }
        } else {
          const age = impact ? t - 1/6 : t;
          for (let i = 0; i < 90; i++) {
            const a = i * 2.4;
            const v = .3 + (i%13)/13;
            const x = -.3 + Math.cos(a)*age*v*(fire ? 1.3 : .64);
            const y = -.4 + (impact ? Math.sin(a)*age*v : fire ? Math.sin(a)*age*.42 : -age*v*2 + 1.7*age*age);
            circle(x,y,.025+i%4*.009,["#ff6035","#ffb535","#fff2ad"][i%3]!);
          }
        }
      }
    }
    ctx.restore();
  };
}
