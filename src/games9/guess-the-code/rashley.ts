import { fillOf } from "./shop";

// Mustache Rashley: the old miner who locked up all his gold and forgot the
// code. Nothing he says is ever a real clue.

const LINES = {
  hello: [
    "Howdy! I'm Mustache Rashley. That's my gold in there. I forgot the code.",
    "Oh good, you're back! I still don't remember it.",
    "Have we met? I'm Mustache Rashley. Probably.",
  ],
  boss: ["Mornin', FOREman! The rock's all yours.", "FOREman's here! Everybody look busy!"],
  free: [
    "FREEman! You don't even work here anymore!",
    "You're a FREEman now. Can I come with you?",
  ],
  wrong: [
    "Nope! I think there was a 7 in it... or was that my phone number?",
    "Hmm. That's my shoe size.",
    "Was it my birthday? When's my birthday?",
    "I wrote it down! Then I lost the paper. Then I lost the pencil.",
    "Don't look at me. I picked it with my eyes closed.",
    "So close! Or so far. I can't tell.",
    "That's how many mustache hairs I've got!",
    "I'd remember if I wasn't so forgetful.",
    "Did you try asking the rock nicely?",
    "What were we doing again?",
  ],
  close: ["One more! ONE MORE! My mustache is tingling!", "Ooooh, I can smell the gold!"],
  won: [
    "THAT'S IT! I knew it the whole time!",
    "My gold! I mean... your gold. A deal's a deal.",
    "Yeehaw! Now I'm gonna go lock up another one.",
  ],
  next: ["I locked up more gold. Guess what I forgot.", "New rock, new code. Already forgot it."],
  finder: ["Whoa! That thing's smarter than me!", "Hey, I remember that one! Now I do, anyway."],
  dud: ["That one's a dud! I never liked that number.", "Nope, not that one! I'm almost sure."],
  cat: ["That's Pebbles. Pebbles knows the code, but won't tell.", "Pebbles likes you!", "Purrrr. That was Pebbles, not me."],
  bread: ["Who put my sandwich in front of the bunker?", "I'm not hungry. Okay, I'm a LITTLE hungry.", "Don't eat the rock. I tried. Twice."],
  bite: [
    "Did you just BITE the rock?!",
    "Save me a corner!",
    "You've got butter on your face.",
    "That's one way to do it.",
    "Mmm. Needs jam.",
    "My ma told me never to play with my rocks.",
  ],
  ate: ["You ATE it?! The WHOLE thing?!", "Forty years I've been guessing codes, and you just... ate it.", "I was gonna have that for lunch!"],
  sniff: ["How come PEBBLES remembers it?!", "Good kitty! Smarter than me, too."],
  poke: ["Hey! Watch the mustache!", "That tickles!", "I'm thinking! It takes a while.", "Rashley's the name. Forgetting's the game."],
};
export type Mood = keyof typeof LINES;

let last = "";
/** Something to say, and never the same thing twice in a row. */
export function pickLine(mood: Mood): string {
  const choices = LINES[mood].filter((line) => line !== last);
  last = choices[Math.floor(Math.random() * choices.length)]!;
  return last;
}

/** Where he stands, by his boots. */
export const SPOT = { x: 108, y: 430 };
export const isRashley = (x: number, y: number) => Math.abs(x - SPOT.x) < 62 && y > SPOT.y - 188 && y < SPOT.y;

/** `talking` wiggles the mustache. `cheering` throws his arms up and hops. */
export function drawRashley(ctx: CanvasRenderingContext2D, now: number, talking: boolean, cheering: boolean, calm: boolean, hat: string, mustache: string[]): void {
  const fill = (path: string, color: string | CanvasGradient) => {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  };
  const line = (path: string, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(path));
  };
  const dot = (x: number, y: number, r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const hop = cheering && !calm ? Math.abs(Math.sin(now / 170)) * 12 : 0;
  const breath = calm ? 0 : Math.sin(now / 700) * 1.5;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.translate(SPOT.x, SPOT.y);
  ctx.fillStyle = "#0d140f66";
  ctx.beginPath();
  ctx.ellipse(0, -2, 48 - hop, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, -hop);

  // His pickaxe leans on the ground until there's something to cheer about.
  if (!cheering) {
    line("M50 -4L50 -92", "#8a5a30", 7);
    fill("M22 -84Q50 -108 78 -84Q50 -96 22 -84Z", "#b9bec8");
  }
  // Boots and legs.
  line("M-14 -44L-15 -14M14 -44L15 -14", "#3f5f8f", 19);
  fill("M-34 0V-8Q-34 -17 -23 -17H-5V0ZM34 0V-8Q34 -17 23 -17H5V0Z", "#4a2f1e");

  ctx.translate(0, breath);
  const arms = cheering ? "M-26 -80L-46 -112L-42 -142M26 -80L46 -112L42 -142" : "M-26 -80L-42 -60L-32 -42M26 -80L40 -72L50 -62";
  line(arms, "#b8402f", 15);
  for (const [x, y] of cheering ? [[-42, -146], [42, -146]] : [[-30, -40], [50, -60]]) dot(x!, y!, 9, "#e8b48c");
  // Red shirt, blue overalls.
  fill("M-32 -46Q-36 -92 0 -94Q36 -92 32 -46Q30 -34 0 -34Q-30 -34 -32 -46Z", "#b8402f");
  fill("M-31 -52Q-20 -56 -19 -74H19Q20 -56 31 -52Q31 -34 0 -34Q-31 -34 -31 -52Z", "#3f5f8f");
  line("M-17 -74L-20 -90M17 -74L20 -90", "#3f5f8f", 7);
  dot(-16, -71, 3.5, "#ffcd48");
  dot(16, -71, 3.5, "#ffcd48");
  line("M-9 -60H9V-50Q0 -44 -9 -50Z", "#2f4a73", 2.5);

  // Head, looking over at the rock.
  dot(-31, -118, 7, "#dba27a");
  dot(31, -118, 7, "#dba27a");
  fill("M-31 -124Q-31 -152 0 -152Q31 -152 31 -124Q31 -90 0 -90Q-31 -90 -31 -124Z", "#e8b48c");
  const blink = !calm && now % 3800 < 130;
  if (blink) line("M-15 -124H-5M9 -124H19", "#3a2620", 3);
  else {
    for (const x of [-10, 14]) {
      dot(x, -124, 6.5, "#ffffff");
      dot(x + 2.5, -123, 3.2, "#2a1b17");
    }
  }
  const brow = cheering ? -5 : 0;
  line(`M-18 ${-134 + brow}Q-10 ${-139 + brow} -4 ${-134 + brow}M8 ${-134 + brow}Q14 ${-139 + brow} 22 ${-134 + brow}`, "#eee6da", 5);
  dot(3, -114, 7.5, "#d9946e");
  if (talking || cheering) fill("M-8 -100Q2 -84 12 -100Z", "#5a1f1c");

  // The mustache. It's most of him.
  const wiggle = calm ? 0 : talking ? Math.sin(now / 70) * 4 : Math.sin(now / 900);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(2, -108);
    ctx.scale(side, 1);
    ctx.rotate((wiggle * Math.PI) / 180);
    fill("M0 -3Q16 -12 30 0Q42 8 52 -8Q56 14 36 18Q16 22 0 7Z", fillOf(ctx, mustache, 0, 50));
    line("M8 1Q22 4 32 9M14 -3Q26 0 38 7", "#4a30204d", 2);
    ctx.restore();
  }

  if (hat === "party") {
    fill("M-21 -143L4 -190L27 -143Q3 -135 -21 -143Z", "#ff5fa2");
    line("M-12 -160L15 -172M-17 -149L23 -158", "#ffe45e", 5);
    dot(4, -191, 7, "#6fe3ff");
  } else if (hat === "cowboy") {
    fill("M-24 -142Q-25 -180 -9 -178Q2 -170 13 -178Q29 -180 27 -142Z", "#8a5a30");
    line("M-23 -146Q2 -139 26 -146", "#f0c25a", 6);
    fill("M-54 -152Q-46 -138 -24 -141Q2 -135 27 -141Q48 -138 57 -152Q54 -128 26 -131Q2 -127 -24 -131Q-50 -128 -54 -152Z", "#6f4524");
  } else if (hat === "crown") {
    fill("M-28 -138L-33 -178L-14 -160L2 -186L18 -160L37 -178L32 -138Q2 -130 -28 -138Z", "#ffcd48");
    line("M-27 -142Q2 -134 31 -142", "#c98a12", 4);
    dot(2, -153, 5, "#ff4d6d");
    dot(-17, -152, 4, "#4db4ff");
    dot(21, -152, 4, "#39d67c");
  } else {
    // Miner's helmet with a lamp.
    fill("M-32 -138Q-32 -172 0 -172Q32 -172 32 -138Z", "#e0a52a");
    fill("M-38 -138Q0 -148 40 -138Q42 -132 36 -132Q0 -141 -34 -132Q-40 -132 -38 -138Z", "#b97f14");
    dot(4, -156, 9, "#5b5560");
    ctx.shadowColor = "#fff3b0";
    ctx.shadowBlur = 16;
    dot(4, -156, 6, "#fff6cc");
  }
  ctx.restore();
}

const CAT = { x: 212, y: 442 };
export const isPebbles = (x: number, y: number) => Math.abs(x - CAT.x) < 32 && y > CAT.y - 68 && y < CAT.y + 4;

/** Pebbles, a round gray cat who sits by the rock. `happy` floats a heart up. */
export function drawPebbles(ctx: CanvasRenderingContext2D, now: number, happy: number, calm: boolean): void {
  const fill = (path: string, color: string) => {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  };
  const line = (path: string, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(path));
  };
  ctx.save();
  ctx.translate(CAT.x, CAT.y);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const swish = calm ? 0 : Math.sin(now / 500) * 6;
  line(`M16 -6Q36 -4 ${32 + swish / 2} -20Q${28 + swish} -30 ${34 + swish} -36`, "#77747f", 8);
  fill("M-20 0Q-24 -30 0 -32Q24 -30 20 0Z", "#8d8a96");
  fill("M-9 0Q-11 -20 0 -21Q11 -20 9 0Z", "#d9d6de");
  fill("M-20 -40L-19 -63L-6 -54Q0 -56 6 -54L19 -63L20 -40Q20 -23 0 -23Q-20 -23 -20 -40Z", "#8d8a96");
  fill("M-16 -52L-15.5 -58L-10 -54ZM16 -52L15.5 -58L10 -54Z", "#f2a7b8");
  line("M-4 -53V-48M0 -54V-47M4 -53V-48", "#6a6772", 2.5);
  // Happy cats close their eyes.
  if (happy > 0 || (!calm && now % 4300 < 160)) line("M-12 -39Q-8 -43 -4 -39M4 -39Q8 -43 12 -39", "#2a2630", 2.5);
  else for (const x of [-8, 8]) {
    ctx.beginPath();
    ctx.ellipse(x, -40, 3.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#2a2630";
    ctx.fill();
  }
  fill("M-2.5 -35H2.5L0 -32Z", "#f2a7b8");
  line("M0 -32Q-3 -28 -6 -31M0 -32Q3 -28 6 -31", "#2a2630", 1.8);
  if (happy > 0) {
    ctx.globalAlpha = Math.min(1, happy * 2);
    ctx.translate(0, -76 - (calm ? 0 : (1 - happy) * 18));
    fill("M0 9Q-14 -1 -8 -8Q-3 -12 0 -5Q3 -12 8 -8Q14 -1 0 9Z", "#ff6b8b");
  }
  ctx.restore();
}
