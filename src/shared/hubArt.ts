import tabby from "../games8/pet-the-cat/tabby.png";

// Small SVG parts in local coordinates, shared by the individual game scenes.
function repeat(count: number, draw: (i: number) => string): string {
  return Array.from({ length: count }, (_, i) => draw(i)).join("");
}

function at(x: number, y: number, art: string, scale = 1): string {
  return `<g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`;
}

function move(name: string, art: string, delay = 0): string {
  return `<g class="cool-${name}" style="animation-delay:-${delay}s">${art}</g>`;
}

function path(d: string, fill: string, stroke = "none", width = 3): string {
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
}

const ink = "#17213b";
const gold = "#ffcd48";
const mint = "#5fffd2";
const pink = "#ff517e";
const ice = "#eaffff";
const line = (d: string, color = ice, width = 3) => path(d, "none", color, width);
const dot = (x: number, y: number, r: number, color: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const box = (x: number, y: number, w: number, h: number, color: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${color}"/>`;
const label = (x: number, y: number, text: string, color = ice, size = 20) =>
  `<text x="${x}" y="${y}" fill="${color}" text-anchor="middle" font-size="${size}" font-family="monospace" font-weight="bold">${text}</text>`;

function stick(color: string, phase: number): string {
  return dot(0, -17, 6, color) + line("M0 -10V5", color, 4)
    + at(0, -5, move("stride", line("M-12 -7L-7 2L0 0L8 4L13 -2", color, 4), phase))
    + at(0, 5, move("stride", line("M-13 9L-6 8L0 0L8 4L11 12", color, 4), phase + .22));
}

function fighter(color: string): string {
  return dot(0, -16, 7, color) + line("M0 -9L-3 5L-14 15M-3 5L8 6L12 15M0 -6L-10 0L-9 -9", color, 4)
    + at(0, -6, move("punch", line("M0 0L10 4L22 0", color, 4) + dot(23, 0, 4, color)));
}

function shark(): string {
  return path("M-35 0Q-12 -17 30 0L43 -11L41 13L29 5Q-10 22 -35 0", "#779bbb")
    + path("M-12 -6L0 -21L6 -5M-2 5L13 17L11 4", "#527193")
    + path("M-34 1Q-13 7 25 5Q-12 20 -34 1", ice) + dot(-22, -2, 2, ink);
}

const gear = move("spin", repeat(8, i =>
  `<g transform="rotate(${i * 45})">${box(-4, -21, 8, 12, gold)}</g>`)
  + dot(0, 0, 16, gold) + dot(0, 0, 8, ink) + box(-3, -3, 6, 6, ice));

const gem = path("M-18 -4L-10 -13H10L18 -4L0 15Z", "#25caff", ice, 2)
  + line("M-18 -4H18M-8 -4L0 15L8 -4L0 -13Z", ice, 1.5);

const cat = path("M-21 5V-21L-9 -13Q0 -17 9 -13L21 -21V5Q21 20 0 20T-21 5", gold)
  + dot(-9, 0, 3, ink) + dot(9, 0, 3, ink) + line("M-5 8Q0 14 5 8", ink);
const heart = path("M0 18C-50 -17 -9 -24 0 -9C9 -24 50 -17 0 18", pink);

const bigArt: Record<string, [string, string]> = {
  "simulate-things": ["#100f2a",
    dot(38, 20, 2, gold) + dot(195, 60, 2, pink) + dot(176, 21, 9, gold)
    + move("bob", dot(120, 40, 34, "#488bff") + path("M90 26L110 10L125 14L119 24L106 29L104 44L94 41ZM129 38L150 29L153 43L140 48L130 67L122 53Z", "#54e4a8")
      + line("M88 38C27 82 201 39 151 30", "#fff0bc"))],
  "text-game": ["#10131f",
    label(200, 26, "sun", gold, 18) + label(120, 76, "grass grass grass grass", "#58c77a", 14)
    + move("bob", label(60, 26, "O", "#fff", 26) + `<g transform="translate(60 39) rotate(90)">${label(0, 9, "=", "#fff", 28)}</g>` + label(60, 62, "| |", "#fff", 14))
    + move("slide", label(130, 44, "hi!! :)", "#8dffb0", 20))],
  "guess-the-code": ["#1b2341",
    dot(24, 16, 7, "#ffefc2") + dot(66, 12, 1.5, ice) + dot(214, 20, 1.5, ice) + dot(190, 9, 1.5, ice)
    + repeat(3, i => path(`M${176 + i * 18} 68l3 -11h10l3 11Z`, gold)) + repeat(2, i => path(`M${185 + i * 18} 56l3 -11h10l3 11Z`, gold))
    + path("M58 74L52 42L70 14L108 4L146 10L168 36L164 74Z", "#77747b") + path("M70 14L108 4L146 10L128 16L112 10L94 18Z", "#5f8246")
    + `<rect x="68" y="24" width="84" height="42" rx="5" fill="#29262e"/>`
    + ["#ff3b3b", "#ffd52e", "#39f07c", "#ff3b3b"].map((c, i) => dot(81 + i * 19.5, 35, 6, c) + label(81 + i * 19.5, 60, "4709"[i]!, "#ffe9b0", 16)).join("")
    + box(0, 70, 240, 10, "#3f5a37")],
  "press-me": ["#fff",
    dot(206, 18, 11, gold) + repeat(8, i => `<g transform="translate(206 18) rotate(${i * 45})">${box(-2, -19, 4, 5, gold)}</g>`)
    + `<rect x="91" y="17" width="58" height="56" rx="14" fill="#a8122f"/>`
    + at(120, 40, move("pulse", `<rect x="-29" y="-29" width="58" height="56" rx="14" fill="#e8264a" stroke="${ink}" stroke-width="2.5"/>`
      + label(0, 4, "PRESS", "#fff", 13) + line("M-22 -22L-14 -12L-17 -4", ink, 2)))
    + move("slide", at(46, 34, path("M-20 -5H8Q18 0 8 5H-20Z", "#dfe3ea", ink, 2) + path("M8 -5Q18 0 8 5Z", pink, ink, 2)
      + path("M-20 -5L-26 -10V10L-20 5Z", pink, ink, 2) + path("M-26 -3L-36 0L-26 3Z", gold)))],
  "pet-the-cat": ["#fff",
    `<image href="${tabby}" x="49" width="142" height="80"/>`
    + at(29, 39, move("pulse", heart), .72)
    + move("bob", label(199, 48, "z", "#735099") + label(217, 32, "Z", "#735099", 24))],
  "shrink-ray": ["#1d1636",
    box(0, 64, 240, 16, "#3a3d55")
    + line("M70 36L158 40", "#4fd8ff", 6) + line("M70 36L158 40", ice, 2)
    + at(42, 36, path("M-26 -9H18Q24 0 18 9H-26Z", "#cfd6e6", ink, 2)
      + box(-18, -12, 5, 24, "#4fd8ff") + box(-8, -12, 5, 24, "#4fd8ff")
      + path("M18 -9L30 -16V16L18 9Z", "#8d96ad", ink, 2) + dot(33, 0, 5, "#4fd8ff")
      + path("M-14 9L-6 9L-2 28L-12 28Z", "#3d3a52", ink, 2))
    + at(184, 64, move("pulse", path("M-26 0Q-30 -34 0 -36Q30 -34 26 0Z", "#a9a5b6", ice, 2)
      + path("M-14 -22Q-6 -30 4 -28", "#e6e2ee", "#e6e2ee", 3)), 1.4)
    + label(214, 22, "✦", "#ff5fb4", 18)],
  "game-of-elsa": ["#292059", at(120, 41, move("hop", cat)) + label(54, 34, "★", gold, 24) + label(183, 54, "★", pink, 30)],
  "pocket-panic": ["#047257",
    dot(203, 40, 25, gold) + dot(203, 40, 21, ink) + dot(114, 15, 11, pink) + dot(114, 65, 11, pink)
    + at(39, 40, move("swap", dot(0, 0, 17, "#10121e") + dot(0, 0, 11, ice) + label(0, 6, "8", ink, 16)))],
  "cat-math": ["#5f327d", at(48, 40, move("bob", cat)) + label(150, 50, "3 + 4 = 7", ice, 23)],
  "cats-for-kitties": ["#32416f", repeat(4, i => at(30 + i * 60, 55, move("hop", cat, i * .23)))
    + box(0, 60, 240, 20, pink)],
  "dress-up": ["#55305e", repeat(3, i => at(47 + i * 73, 40, move("dance",
    path("M-12 -25Q0 -10 12 -25L23 -13L14 -6L10 -10L9 0L24 25Q0 31 -24 25L-9 0L-10 -10L-14 -6L-23 -13Z",
      [mint, pink, gold][i]!) + line("M-8 0H8", ice), i * .33)))],
  "pet-eggs": ["#303955", repeat(3, i => at(53 + i * 67, 41, move("bob",
    path("M-21 5C-21 -40 21 -40 21 5C21 34 -21 34 -21 5", ice)
    + path("M-20 0L-7 9L3 -1L12 8L20 0Q21 25 0 25T-20 0", [gold, pink, mint][i]!), i * .7)))],
  "math-with-ollie": ["#436ba4", dot(44, 20, 13, gold) + box(0, 63, 240, 17, mint)
    + repeat(3, i => at(61 + i * 58, 42, box(-16, -6, 32, 28, ice)
      + path("M-23 -6L0 -25L23 -6Z", pink) + move("bob", label(0, 15, String(i + 1), ink, 17), i)))],
  "draw-switch": ["#fff1d7", move("route", line("M10 44Q40 -12 69 41T128 37T189 40T233 32", "#7752cd", 5))
    + move("slide", path("M93 59L107 30L144 7L155 21L118 49Z", gold, ink))],
  "things-i-love": ["#57254a", repeat(3, i => at(49 + i * 71, 37, move("hop", heart, i * .25)
    + box(-24, 10, 48, 25, gold) + box(-4, 10, 8, 25, ice)))],
  "clairs-game": ["#211147", dot(60, 36, 26, pink) + line("M19 55L101 17", gold, 6)
    + move("bob", dot(155, 42, 18, mint) + dot(194, 22, 7, ice))],
  "behind-the-door": ["#361e2a", repeat(5, i => at(27 + 46 * i, 39, box(-18, -29, 36, 62, "#100d24")
    + move("flip", box(-16, -27, 32, 60, "#b95c45") + dot(10, 3, 3, gold), i * .5)))],
  "zero-logic-escape-rooms-2": ["#161938", repeat(3, i => move("route",
    line(`M5 ${14 + i * 26} C91 0 146 80 235 ${65 - i * 25}`, [pink, gold, mint][i]!, 5)))],
  "gem-smasher": ["#291545", repeat(4, i => at(33 + i * 58, 41, move("pulse", gem, i * .32)))],
  "holdens-game": ["#261534", repeat(11, i => move("bob", dot(15 + i * 21, 40 + 15 * Math.sin(i), 9,
    `hsl(${30 * i} 85% 65%)`), i * .4))],
  "corrupted-games": ["#140626", repeat(6, i => move("slide", box(29 + i * 13, 9 + i * 11, 114, 6,
    i % 2 ? mint : pink), i * .7)) + label(120, 50, "ERROR", ice, 29)],
  "penelopes-old-page": ["#643351", box(32, 12, 176, 56, ice) + box(32, 12, 176, 10, pink)
    + at(120, 45, move("pulse", heart))],
  snake: ["#193044", move("slide", repeat(13, i => dot(41 + i * 12, 40 + 17 * Math.sin(i / 2), 9,
    `hsl(${i * 26} 90% 65%)`)) + dot(188, 33, 3, ink)) + dot(220, 23, 8, pink)],
  "wall-dodger": ["#202443", move("slide", box(32, 0, 25, 80, pink))
    + move("slide", box(183, 0, 25, 80, mint), 1.3) + move("bob", dot(120, 40, 13, gold))],
  "ground-jumper": ["#244168", repeat(3, i => box(16 + 80 * i, 60, 48, 8, mint))
    + move("jump", dot(0, 0, 11, gold))],
  "police-chase": ["#121637", dot(193, 22, 14, ice) + repeat(5, i => box(i * 50, 56 + i % 2 * 5, 48, 25, "#494471"))
    + move("slide", at(73, 40, stick("#49abff", 0)) + at(154, 40, move("hop", stick(gold, .1))))],
  "software-hack": ["#09222a", label(96, 48, "> 101101", mint, 28) + move("pulse", box(180, 27, 15, 24, mint))],
  "mermaid-math": ["#116885", repeat(8, i => move("bob", dot(22 + i * 28, 41 + 16 * Math.sin(i), 10, ice)
    + dot(19 + i * 28, 38 + 16 * Math.sin(i), 4, "#ffbedd"), i * .6))],
  "roblox-trivia": ["#283854", repeat(3, i => at(49 + i * 72, 40, move("dance",
    box(-21, -21, 42, 42, [mint, gold, pink][i]!) + label(0, 10, "?", ink, 30), i * .32)))],
};

export const hubArt: Record<string, [string, string]> = {
  ...bigArt,
  "make-your-own-beatboxer-thingy": ["#341052",
    repeat(24, i => move("beat", box(i * 10 + 1, 12 + i % 4 * 6, 7, 59 - i % 4 * 6,
      i % 3 === 0 ? pink : "#904aff"), i * .37))
    + repeat(3, i => at(58 + i * 62, 43, move("dance",
      box(-21, -17, 42, 35, [gold, mint, pink][i]!)
      + line("M-22 0V-9Q-22 -28 0 -28T22 -9V0", ice, 5)
      + box(-27, -6, 10, 18, ink) + box(17, -6, 10, 18, ink)
      + dot(-8, -4, 3, ink) + dot(8, -4, 3, ink)
      + (i === 1 ? dot(0, 7, 6, ink) : line("M-6 5Q0 13 6 5", ink)), i * .24)))],
  "sharks-in-the-water": ["#047e9c",
    box(0, 0, 240, 25, "#8ae5ff") + dot(194, 17, 12, gold)
    + move("swell", repeat(10, i => line(`M${i * 29 - 20} 25q7 -6 15 0t15 0`, ice)))
    + at(120, 26, move("bob", line("M-27 0H27", "#713a23", 10)
      + line("M-25 -2H25M0 -4V-23", "#ffb052", 4) + path("M2 -23L24 -10H2Z", pink)))
    + move("swim", at(53, 50, shark(), .86))
    + move("swell", at(188, 58, `<g transform="scale(-1 1)">${shark()}</g>`, .95))
    + repeat(5, i => move("bob", dot(95 + i * 10, 47 + i % 3 * 9, i % 3 + 1, "#90ecff"), i * .6))],
  "zero-player-game": ["#152c39",
    repeat(12, i => repeat(4, j => box(i * 20, j * 20, 18, 18, "#244552")))
    + line("M10 40H230", ink, 21) + move("belt", repeat(15, i => line(`M${i * 20 - 24} 34l-6 12`, mint)))
    + at(51, 29, gear) + at(190, 53, gear)
    + move("slide", box(104, 25, 32, 30, pink) + path("M113 29L130 40L113 51Z", ice))],
  "game-time": ["transparent",
    line("M0 64Q90 61 240 65", ink, 2)
    + move("run", repeat(7, i => at(i * 44 - 14, 47, move("hop", stick(i === 3 ? "#ac2035" : ink, i * .11), i * .26))))
    + path("M145 5L153 37L160 29L169 43L176 38L166 24L178 21Z", "#fffaf0", ink)],
  "drawing-boss-mania": ["#401845",
    move("route", line("M8 55L37 19L49 62L71 25L82 51L121 31", mint, 4))
    + move("bob", path("M104 46L117 22L145 4L155 18L128 38Z", gold, ink)
      + path("M104 46L111 33L118 40Z", ice))
    + move("dance", path("M161 64L156 15L176 26L195 9L210 26L231 14L226 64Z", pink)
      + line("M172 35L186 42M217 35L203 42M184 54H205", ink, 5))],
  "stickman-fight": ["#271a37",
    path("M0 63H240V80H0Z", "#743f65") + at(76, 40, fighter(mint), 1.4)
    + at(164, 40, `<g transform="scale(-1 1)">${fighter(pink)}</g>`, 1.4)
    + move("pulse", path("M120 10L124 25L136 16L130 32L137 42L125 40L120 55L115 40L103 46L110 32L104 17L116 25Z", gold))],
  "the-settings-game": ["#142245",
    repeat(3, i => at(32, 17 + i * 23, line("M0 0H176", "#627499", 7)
      + move("slide", dot(45 + i * 42, 0, 11, [mint, gold, pink][i]!) + dot(45 + i * 42, 0, 4, ink), i * .8)))],
  "feed-your-fire": ["#330e22",
    repeat(12, i => move("spark", dot(40 + i * 15, 55, 2 + i % 3, `hsl(${i * 30} 90% 66%)`), i * .31))
    + move("beat", path("M94 71Q68 48 95 21L101 37Q120 24 113 2Q138 9 139 38L152 19Q174 68 141 72Z", "#ff591d"))
    + path("M107 73Q86 58 117 31L126 44L137 37Q158 73 132 73Z", gold)
    + dot(112, 55, 3, ink) + dot(130, 55, 3, ink) + line("M117 61q4 6 8 0", ink)],
  telephone: ["#461934",
    repeat(2, i => at(35 + 170 * i, 41, move("dance",
      path("M-15 -24H4V-11H-3Q-4 4 10 11L16 4L27 16L15 28Q-20 16 -15 -24", i ? mint : pink), i * .5)))
    + repeat(13, i => move("beat", box(72 + i * 8, 27 - i % 3 * 6, 4, 27 + i % 3 * 12, ice), i * .13))],
  "zero-logic-escape-rooms": ["#311f45",
    repeat(3, i => at(56 + i * 64, 41, box(-23, -32, 46, 66, "#9162ba")
      + box(-19, -28, 38, 62, ink) + dot(12, 5, 3, gold)
      + move("bob", label(0, 5, "?", ice, 26), i * .8)))
    + move("slide", line("M90 60H137V67M126 60V66", gold, 5) + dot(89, 60, 10, gold) + dot(89, 60, 5, ink))],
  "teleporting-ping-pong": ["#141632",
    line("M120 0V80", "#596595", 2)
    + repeat(2, i => at(28 + i * 184, 40, move("bob", box(-5, -22, 10, 44, i ? pink : mint), i * 1.2)))
    + repeat(2, i => `<ellipse cx="${86 + 68 * i}" cy="40" rx="8" ry="27" fill="#34194b" stroke="${i ? pink : mint}" stroke-width="4"/>`)
    + move("pong", dot(0, 0, 6, ice))],
  "world-sandbox": ["#75d8f7",
    dot(199, 19, 14, gold) + move("slide", line("M51 13H86M64 8H76", ice, 9))
    + path("M0 60L62 12L105 58L146 26L218 80H0Z", "#45688d")
    + path("M38 31L62 12L82 33L65 26L57 33L52 27Z", ice)
    + path("M0 52Q55 35 107 65T240 42V80H0Z", "#308150")
    + repeat(4, i => at(114 + i * 32, 66 - i % 2 * 9, box(-3, -5, 6, 13, ink) + path("M-13 0L0 -26L13 0Z", mint)))],
  "the-simulation": ["#03160d",
    repeat(12, i => move("rain", repeat(8, j => label(i * 21 + 5, j * 16 - 40, String((i + j * j) % 2), "#20a460", 13)), i * .33))
    + path("M57 40Q120 -18 183 40Q120 98 57 40Z", ink, mint)
    + move("slide", dot(120, 40, 20, mint) + dot(120, 40, 11, ink) + dot(126, 34, 4, ice))],
  "draw-and-swap": ["#f9eac8",
    move("swap", path("M24 62L49 13L76 62Z", "none", pink, 5))
    + move("return", dot(190, 40, 23, "#2894de") + dot(190, 40, 18, "#f9eac8"))
    + line("M96 27H143L132 16M143 53H96L107 64", ink, 5)],
  "cross-your-fingers": ["#226e96",
    path("M24 45L124 23L218 44L129 77Z", "#935343")
    + path("M24 40L124 16L218 39L129 63Z", "#92e551")
    + repeat(3, i => at(66 + i * 19, 37 - i * 4, path("M-9 0L0 -22L9 0Z", "#127452")))
    + move("flip", dot(148, 28, 21, gold) + dot(148, 28, 18, "#10111e") + label(148, 35, "?", gold))],
  "double-or-take-it": ["#34205a",
    at(40, 39, move("pulse", gem), 1.5) + label(105, 48, "×2", gold, 29)
    + at(160, 27, move("bob", gem)) + at(198, 52, move("bob", gem, 1.4))],
  "fact-quest": ["#15463e",
    repeat(5, i => at(36 + i * 42, 40, move("bob", box(-18, -21, 36, 42, i === 4 ? gold : ice)
      + label(0, 8, ["6", "×", "7", "=", "42"][i]!, ink, 24), i * .45)))],
  "dads-fact-quest": ["#2e2453",
    label(65, 49, "12 ÷ 3", ice, 26) + repeat(4, i => repeat(3, j =>
      move("hop", dot(142 + i * 24, 24 + j * 19, 7, [gold, pink, mint][j]!), i * .3)))],
  "game-factory": ["#222f46",
    line("M15 62H225", "#607191", 20) + move("belt", repeat(14, i => dot(i * 20 - 30, 62, 6, ink)))
    + move("belt", repeat(4, i => at(i * 60 - 5, 12,
      path("M0 8H7V0H14V8H28V0H35V8H42V33H34V40H27V33H15V40H8V33H0Z", [mint, pink, gold, ice][i]!)
      + box(8, 16, 6, 8, ink) + box(28, 16, 6, 8, ink))))],
  "make-your-own-maze": ["#1e1946",
    repeat(6, i => box(21 + i * 38, i % 2 ? 48 : 0, 10, 32, i % 2 ? mint : pink))
    + move("zig", dot(0, 0, 8, gold))],
  "make-elements": ["#193353",
    repeat(3, i => at(57 + i * 63, 39,
      path("M-8 -28V-8L-24 19Q-28 29 -16 29H16Q28 29 24 19L8 -8V-28M-13 -28H13", "none", ice)
      + path("M-11 3H11L21 22H-21Z", [pink, mint, gold][i]!)
      + move("spark", dot(0, 12, 4, ice), i * .45)))],
  "destroy-the-game": ["#fee6b1",
    path("M0 55H63V80H0ZM175 55H240V80H175Z", ink)
    + repeat(6, i => at(64 + i * 18, 78, path("M0 0L9 -22L18 0Z", pink, ink)))
    + move("jump", box(-12, -12, 24, 24, ink) + box(-6, -6, 5, 7, ice) + box(4, -6, 5, 7, ice))],
  "make-fractals": ["#261453",
    repeat(3, i => at(42 + i * 78, 40, move("spin", triangle(i + 1)), .86))],
  "end-of-the-world": ["#49192c",
    move("fall", path("M90 7L213 -21L112 36Z", "#ff6934") + dot(102, 22, 17, gold) + dot(100, 23, 12, "#983844"))
    + repeat(16, i => box(i * 15, 52 + (i * 7) % 22, 14, 30, ink))],
  "bio-tech": ["#091e2d",
    repeat(19, i => {
      const h = Math.sin(i * Math.PI / 6) * 25;
      return move("bob", line(`M${12 + i * 12} ${40 - h}v${2 * h}`, "#497099")
        + dot(12 + i * 12, 40 - h, 5, mint) + dot(12 + i * 12, 40 + h, 5, pink), i * .19);
    })],
};

function triangle(depth: number): string {
  if (!depth) return path("M0 -39L34 20H-34Z", mint);
  const child = triangle(depth - 1);
  return at(0, -19.5, child, .5) + at(-17, 10, child, .5) + at(17, 10, child, .5);
}
