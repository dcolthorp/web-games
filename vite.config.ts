import { defineConfig } from "vite";
import { resolve } from "path";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "fs";

export default defineConfig({
  plugins: [
    {
      name: "dom-gallery-everywhere",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          // Keep the observation-only simulator free of shared game controls and saves.
          if (html.includes('data-simulation-only')) return html;
          return html.replace(
            "</body>",
            [
              // Settings first, so its sound volume is in place before any game makes a noise.
              '  <script type="module" src="/shared/settings.ts"></script>',
              '  <script type="module" src="/shared/domGallery.ts"></script>',
              // The way into the lost games: type the word on any page.
              '  <script type="module" src="/shared/lostDoor.ts"></script>',
              // Credits on every page, with every name scribbled out.
              '  <script type="module" src="/shared/credits.ts"></script>',
              // The message board button, just above the credits.
              '  <script type="module" src="/shared/messageBoard.ts"></script>',
              // Whichever hub dev.1 supercharged turns blue, with extras.
              '  <script type="module" src="/shared/supercharged.ts"></script>',
              // Penelope's cracked screen from My Cozy Sewing; Drawing Switch heals it.
              '  <script type="module" src="/shared/crackedScreen.ts"></script>',
              "  </body>",
            ].join("\n")
          );
        },
      },
    },
    {
      // Drawing Switch: pass drawing messages between everybody in a room.
      name: "draw-switch-rooms",
      configureServer(server) {
        server.ws.on("draw-switch:message", (data: unknown) => {
          server.ws.send("draw-switch:message", data);
        });
      },
    },
    {
      // The message board: posts are kept in message-board.json, and every
      // new post is sent straight to everybody who has a page open. Only
      // Oscar posts, so only the computer running the server can; everybody
      // joining over the network can just read.
      name: "message-board",
      configureServer(server) {
        const file = resolve(__dirname, "message-board.json");
        const load = (): unknown[] => {
          try {
            const posts = JSON.parse(readFileSync(file, "utf8"));
            return Array.isArray(posts) ? posts : [];
          } catch {
            return [];
          }
        };
        server.middlewares.use("/api/message-board", (req, res) => {
          const address = req.socket.remoteAddress ?? "";
          const canPost = address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
          if (req.method === "POST") {
            if (!canPost) {
              res.statusCode = 403;
              res.end();
              return;
            }
            let body = "";
            req.on("data", (chunk) => {
              body += chunk;
            });
            req.on("end", () => {
              let text = "";
              let author = "Oscar";
              try {
                const parsed = JSON.parse(body);
                text = typeof parsed?.text === "string" ? parsed.text.trim().slice(0, 500) : "";
                if (parsed?.author === "Penelope") author = "Penelope";
              } catch {
                // Not JSON, so there's nothing to post.
              }
              if (!text) {
                res.statusCode = 400;
                res.end();
                return;
              }
              const post = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, author, text, postedAt: Date.now() };
              const posts = [...load(), post];
              writeFileSync(file, JSON.stringify(posts, null, 2) + "\n");
              server.ws.send("message-board:post", post);
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify(post));
            });
            return;
          }
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ posts: load(), canPost }));
        });
      },
    },
    {
      // Game saves kept in files under saves/, so restarting the app (which
      // wipes the Browser pane's storage) can't erase them. Only this computer
      // can read or write them; everybody joining over the network keeps
      // saving in their own browser.
      name: "save-files",
      configureServer(server) {
        const dir = resolve(__dirname, "saves");
        server.middlewares.use("/api/save/", (req, res) => {
          const name = (req.url ?? "").replace(/^\//, "").split("?")[0] ?? "";
          const address = req.socket.remoteAddress ?? "";
          const isThisComputer = address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
          if (!/^[a-z0-9-]+$/.test(name) || !isThisComputer) {
            res.statusCode = 403;
            res.end();
            return;
          }
          const file = resolve(dir, `${name}.json`);
          if (req.method === "POST") {
            let body = "";
            req.on("data", (chunk) => {
              body += chunk;
            });
            req.on("end", () => {
              try {
                JSON.parse(body);
              } catch {
                res.statusCode = 400;
                res.end();
                return;
              }
              mkdirSync(dir, { recursive: true });
              // Write to a temporary file first, so a save can't be left half-written.
              writeFileSync(`${file}.tmp`, body);
              renameSync(`${file}.tmp`, file);
              res.end();
            });
            return;
          }
          res.setHeader("Content-Type", "application/json");
          res.end(existsSync(file) ? readFileSync(file, "utf8") : "null");
        });
      },
    },
    {
      // Oscar's Untitled Maze Game: mazes people publish from the Maze Builder.
      // A new maze goes into "review"; once somebody beats it, it moves to
      // "view" where everyone can play it. Kept in published-mazes.json.
      // Pages opened at 127.0.0.1 (Claude's test copies) use a separate test
      // file, so testing never touches the real mazes.
      name: "maze-gallery",
      configureServer(server) {
        type Entry = {
          id: string;
          name: string;
          author: string;
          status: "review" | "view";
          maze: unknown;
          publishedAt: number;
          beatenAt?: number;
          beatenBy?: string;
        };
        const fileFor = (host: string) =>
          resolve(__dirname, host.startsWith("127.0.0.1") ? "published-mazes.test.json" : "published-mazes.json");
        const load = (file: string): Entry[] => {
          try {
            const list = JSON.parse(readFileSync(file, "utf8"));
            return Array.isArray(list) ? list : [];
          } catch {
            return [];
          }
        };
        const store = (file: string, list: Entry[]) => {
          writeFileSync(`${file}.tmp`, JSON.stringify(list, null, 2) + "\n");
          renameSync(`${file}.tmp`, file);
        };
        const cleanName = (value: unknown, fallback: string) =>
          typeof value === "string" && value.trim() ? value.trim().slice(0, 40) : fallback;
        const looksLikeMaze = (maze: any): boolean => {
          const terrain = maze?.terrain;
          if (!Array.isArray(terrain) || terrain.length < 3 || terrain.length > 41) return false;
          const width = typeof terrain[0] === "string" ? terrain[0].length : 0;
          if (width < 3 || width > 41) return false;
          if (!terrain.every((row: unknown) => typeof row === "string" && row.length === width && /^[#.]+$/.test(row))) return false;
          const point = (p: any) => Number.isInteger(p?.x) && Number.isInteger(p?.y);
          if (!point(maze.markers?.start) || !point(maze.markers?.exit)) return false;
          return Array.isArray(maze.features) && maze.features.length <= 2000;
        };
        server.middlewares.use("/api/mazes", (req, res) => {
          const file = fileFor(req.headers.host ?? "");
          const address = req.socket.remoteAddress ?? "";
          const isThisComputer = address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
          const reply = (status: number, data?: unknown) => {
            res.statusCode = status;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify(data ?? {}));
          };
          if (req.method !== "POST") {
            reply(200, { mazes: load(file), canDelete: isThisComputer });
            return;
          }
          let body = "";
          let tooBig = false;
          req.on("data", (chunk) => {
            body += chunk;
            if (body.length > 400_000) tooBig = true;
          });
          req.on("end", () => {
            if (tooBig) return reply(413);
            let data: any;
            try {
              data = JSON.parse(body);
            } catch {
              return reply(400);
            }
            const list = load(file);
            if (data?.action === "publish") {
              if (!looksLikeMaze(data.maze)) return reply(400, { error: "That maze can't be published." });
              const entry: Entry = {
                id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
                name: cleanName(data.name, "My Maze"),
                author: cleanName(data.author, "Someone"),
                status: "review",
                maze: data.maze,
                publishedAt: Date.now(),
              };
              list.push(entry);
              store(file, list);
              return reply(200, entry);
            }
            const entry = list.find((e) => e.id === data?.id);
            if (!entry) return reply(404);
            if (data.action === "beat") {
              if (entry.status === "review") {
                entry.status = "view";
                entry.beatenAt = Date.now();
                entry.beatenBy = cleanName(data.by, "Someone");
                store(file, list);
              }
              return reply(200, entry);
            }
            if (data.action === "delete") {
              if (!isThisComputer) return reply(403);
              store(file, list.filter((e) => e.id !== entry.id));
              return reply(200);
            }
            reply(400);
          });
        });
      },
    },
    {
      name: "sharks-multiplayer-rooms",
      configureServer(server) {
        server.ws.on("sharks:room-message", (data: unknown) => {
          server.ws.send("sharks:room-message", data);
        });
      },
    },
  ],
  root: "src",
  base: "./",
  server: {
    host: true,
  },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        menu: resolve(__dirname, "src/index.html"),
        bigGames: resolve(__dirname, "src/big-games/index.html"),
        bigGamesSecretRoom: resolve(__dirname, "src/big-games/secret-room/index.html"),
        gemSmasher: resolve(__dirname, "src/big-games/gem-smasher/index.html"),
        lost: resolve(__dirname, "src/lost/index.html"),
        lostSnake: resolve(__dirname, "src/lost/snake/index.html"),
        lostWallDodger: resolve(__dirname, "src/lost/wall-dodger/index.html"),
        lostGroundJumper: resolve(__dirname, "src/lost/ground-jumper/index.html"),
        lostPoliceChase: resolve(__dirname, "src/lost/police-chase/index.html"),
        lostSoftwareHack: resolve(__dirname, "src/lost/software-hack/index.html"),
        lostMermaidMath: resolve(__dirname, "src/lost/mermaid-math/index.html"),
        lostRobloxTrivia: resolve(__dirname, "src/lost/roblox-trivia/index.html"),
        penelope: resolve(__dirname, "src/penelope/index.html"),
        penelopeNested: resolve(__dirname, "src/games/penelope/index.html"),
        games2: resolve(__dirname, "src/games2/index.html"),
        games3: resolve(__dirname, "src/games3/index.html"),
        games4: resolve(__dirname, "src/games4/index.html"),
        games5: resolve(__dirname, "src/games5/index.html"),
        games6: resolve(__dirname, "src/games6/index.html"),
        games7: resolve(__dirname, "src/games7/index.html"),
        gameOfElsa: resolve(__dirname, "src/games8/game-of-elsa/index.html"),
        simulateThings: resolve(__dirname, "src/games8/simulate-things/index.html"),
        petTheCat: resolve(__dirname, "src/games8/pet-the-cat/index.html"),
        pressMe: resolve(__dirname, "src/games8/press-me/index.html"),
        shrinkRay: resolve(__dirname, "src/games8/shrink-ray/index.html"),
        games8: resolve(__dirname, "src/games8/index.html"),
        games9: resolve(__dirname, "src/games9/index.html"),
        guessTheCode: resolve(__dirname, "src/games9/guess-the-code/index.html"),
        textGame: resolve(__dirname, "src/games9/text-game/index.html"),
        makeElements: resolve(__dirname, "src/games7/make-elements/index.html"),
        destroyTheGame: resolve(__dirname, "src/games7/destroy-the-game/index.html"),
        makeFractals: resolve(__dirname, "src/games7/make-fractals/index.html"),
        endOfTheWorld: resolve(__dirname, "src/games7/end-of-the-world/index.html"),
        factQuest: resolve(__dirname, "src/games6/fact-quest/index.html"),
        gameFactory: resolve(__dirname, "src/games6/game-factory/index.html"),
        makeYourOwnMaze: resolve(__dirname, "src/games6/make-your-own-maze/index.html"),
        theSimulation: resolve(__dirname, "src/games5/the-simulation/index.html"),
        crossYourFingers: resolve(__dirname, "src/games5/cross-your-fingers/index.html"),
        drawAndSwap: resolve(__dirname, "src/games5/draw-and-swap/index.html"),
        doubleOrTakeIt: resolve(__dirname, "src/games5/double-or-take-it/index.html"),
        behindTheDoor: resolve(__dirname, "src/games5/behind-the-door/index.html"),
        zeroLogicEscapeRooms2: resolve(__dirname, "src/games4/zero-logic-escape-rooms-2/index.html"),
        telephone: resolve(__dirname, "src/games4/telephone/index.html"),
        zeroLogicEscapeRooms: resolve(__dirname, "src/games4/zero-logic-escape-rooms/index.html"),
        worldSandbox: resolve(__dirname, "src/games4/world-sandbox/index.html"),
        makeYourOwnBeatboxerThingy: resolve(
          __dirname,
          "src/games3/make-your-own-beatboxer-thingy/index.html"
        ),
        mods: resolve(__dirname, "src/mods/index.html"),
        dev: resolve(__dirname, "src/dev/index.html"),
        // dev.1's ultra secret game: on no hub, not even BIG games.
        devStudio: resolve(__dirname, "src/dev/studio/index.html"),
        corruptedGames: resolve(__dirname, "src/corrupted-games/index.html"),
        bioTech: resolve(__dirname, "src/corrupted-games/bio-tech/index.html"),
        drawingBossMania: resolve(__dirname, "src/games2/drawing-boss-mania/index.html"),
        stickmanFight: resolve(__dirname, "src/games2/stickman-fight/index.html"),
        aHardEasyGame: resolve(__dirname, "src/games/a-hard-easy-game/index.html"),
        catMath: resolve(__dirname, "src/games/cat-math/index.html"),
        catsForKitties: resolve(__dirname, "src/games/cats-for-kitties/index.html"),
        thingsILove: resolve(__dirname, "src/games/things-i-love/index.html"),
        dressUp: resolve(__dirname, "src/games/dress-up/index.html"),
        petEggs: resolve(__dirname, "src/games/pet-eggs/index.html"),
        drawSwitch: resolve(__dirname, "src/games/draw-switch/index.html"),
        mathWithOllie: resolve(__dirname, "src/games/math-with-ollie/index.html"),
        makePixels: resolve(__dirname, "src/games/make-pixels/index.html"),
        myCozySewing: resolve(__dirname, "src/games/my-cozy-sewing/index.html"),
        catcoon: resolve(__dirname, "src/games/catcoon/index.html"),
        oscarsUntitledMazeGame: resolve(
          __dirname,
          "src/games/oscars-untitled-maze-game/index.html"
        ),
        aKidsLife: resolve(__dirname, "src/games/a-kids-life/index.html"),
        tamagotchiMonster: resolve(__dirname, "src/games/tamagotchi-monster/index.html"),
        theSettingsGame: resolve(__dirname, "src/games/the-settings-game/index.html"),
        teleportingPingPong: resolve(__dirname, "src/games4/teleporting-ping-pong/index.html"),
        feedYourFire: resolve(__dirname, "src/games2/feed-your-fire/index.html"),
        sharksInTheWater: resolve(__dirname, "src/games3/sharks-in-the-water/index.html"),
        zeroPlayerGame: resolve(__dirname, "src/games3/zero-player-game/index.html"),
        gameTime: resolve(__dirname, "src/games3/game-time/index.html"),
        clairsGame: resolve(__dirname, "src/games3/clairs-game/index.html"),
        holdensGame: resolve(__dirname, "src/games3/holdens-game/index.html"),
        holdensGameActual: resolve(__dirname, "src/games3/holdens-game/game.html"),
        holdensShop: resolve(__dirname, "src/games3/holdens-game/shop.html"),
        holdensWorld0: resolve(__dirname, "src/games3/holdens-game/world-0.html"),
        holdensWorldMinus1: resolve(__dirname, "src/games3/holdens-game/world--1.html"),
        holdensWorld1: resolve(__dirname, "src/games3/holdens-game/world-1.html"),
        holdensWorld2: resolve(__dirname, "src/games3/holdens-game/world-2.html"),
        holdensWorld3: resolve(__dirname, "src/games3/holdens-game/world-3.html"),
        holdensWorld4: resolve(__dirname, "src/games3/holdens-game/world-4.html"),
        holdensWorld5: resolve(__dirname, "src/games3/holdens-game/world-5.html"),
        holdensWorld6: resolve(__dirname, "src/games3/holdens-game/world-6.html"),
        holdensWorld7: resolve(__dirname, "src/games3/holdens-game/world-7.html"),
        holdensWorld8: resolve(__dirname, "src/games3/holdens-game/world-8.html"),
        holdensWorld9: resolve(__dirname, "src/games3/holdens-game/world-9.html"),
        holdensWorld10: resolve(__dirname, "src/games3/holdens-game/world-10.html"),
        totallyNotGeometryDash: resolve(
          __dirname,
          "src/games3/totally-not-a-geometry-dash-rip-off/index.html"
        ),
      },
    },
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
    },
  },
});
