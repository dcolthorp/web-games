// The maze builder: paint walls and paths, place start, finish and every maze
// piece, save your mazes and play them.
import {
  GROUP_COLORS,
  MAX_SIZE,
  MIN_SIZE,
  cloneMaze,
  deleteSavedMaze,
  eraseAt,
  exitReachable,
  shortestSteps,
  findProblems,
  isWall,
  itemAt,
  newMaze,
  nextPortalPair,
  paintCell,
  placeItem,
  readSavedMazes,
  resizeMaze,
  setMarker,
  toMazeMap,
  toPlayableMazeMap,
  writeSavedMaze,
  type BuilderItem,
  type BuilderMaze,
  type BuilderProblem,
  type GroupColor,
} from "./builderModel";
import { publishMaze, readAuthorName, writeAuthorName } from "./gallery";
import { getFeatureDefinition, type ConditionId, type MazeMap } from "./model";

export const CUSTOM_MAP_ID = 900;

type ToolId =
  | "wall"
  | "path"
  | "start"
  | "exit"
  | "spin"
  | "reverse"
  | "reset"
  | "bridge"
  | "portal"
  | "switch"
  | "well"
  | "eraser";

interface ToolDef {
  id: ToolId;
  label: string;
  tip: string;
}

const TOOLS: ToolDef[] = [
  { id: "wall", label: "Wall", tip: "Click or drag to draw walls." },
  { id: "path", label: "Path", tip: "Click or drag to carve open path." },
  { id: "start", label: "Start", tip: "Where the player begins. There's only one." },
  { id: "exit", label: "Finish", tip: "Reach this square to beat the maze. There's only one." },
  { id: "spin", label: "Spin", tip: getFeatureDefinition("spin").description },
  { id: "reverse", label: "Reverse", tip: getFeatureDefinition("reverse").description },
  { id: "reset", label: "Reset", tip: "Puts the maze back the right way up and the controls back to normal." },
  {
    id: "bridge",
    label: "Bridge",
    tip: "Go over one way, under the other. Needs a crossing with walls on all four corners.",
  },
  {
    id: "portal",
    label: "Portal",
    tip: "Portals come in pairs. Put down two and they link up (same number).",
  },
  {
    id: "switch",
    label: "Switch",
    tip: "Step on it to open every well of the same color for a few seconds.",
  },
  { id: "well", label: "Well", tip: "A barrier that only opens when you step on a switch of the same color." },
  { id: "eraser", label: "Eraser", tip: "Click or drag to take maze pieces away." },
];

/** Rules for the whole maze. Add new ones here (and make them work in main.ts). */
export const CONDITIONS: {
  id: ConditionId;
  label: string;
  tip: string;
  /** For a condition with a number to pick (like how many steps). */
  number?: { start: number; min: number; max: number; unit: string };
}[] = [
  {
    id: "noRevisit",
    label: "No Going Back",
    tip: "You can't step on a square you've already stepped on.",
  },
  {
    id: "stepLimit",
    label: "Step Limit",
    tip: "You only get this many steps to reach the finish.",
    number: { start: 50, min: 1, max: 9999, unit: "steps" },
  },
];

const SIZES: { label: string; size: number }[] = [
  { label: "Tiny 9×9", size: 9 },
  { label: "Small 11×11", size: 11 },
  { label: "Medium 15×15", size: 15 },
  { label: "Big 21×21", size: 21 },
  { label: "Huge 31×31", size: 31 },
];

const COLOR_HEX: Record<GroupColor, string> = {
  red: "#e0384f",
  blue: "#2f6bff",
  green: "#21a85b",
  yellow: "#f2c21b",
};

const INK = {
  wall: "#1b2138",
  path: "#efe7c6",
  start: "#1fba73",
  exit: "#f7a408",
  spin: "#684e04",
  reset: "#cf2b54",
  reverse: "#3f58d5",
  bridge: "#8b6b3f",
  portal: "#7f39c7",
  switchRim: "#835320",
  well: "#2c3555",
  problem: "#ff2d55",
};

const STAGE_PX = 600;
const UNDO_LIMIT = 60;

export interface MazeBuilderOptions {
  storage: Storage;
  /** testing: a try-out that wasn't saved. */
  onPlay: (map: MazeMap, testing: boolean, note?: string) => void;
  onMenu: () => void;
}

export interface MazeBuilder {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
  /** Fills a container with buttons to play each saved maze. */
  renderSavedList: (container: HTMLElement) => void;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// ---- Drawing -----------------------------------------------------------------

function drawItem(c: CanvasRenderingContext2D, item: BuilderItem, px: number, py: number, s: number): void {
  const cx = px + s / 2;
  const cy = py + s / 2;
  const r = s * 0.36;
  c.save();
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineWidth = Math.max(1.5, s * 0.08);
  switch (item.kind) {
    case "spin": {
      c.strokeStyle = INK.spin;
      c.beginPath();
      c.arc(cx, cy, r, 0.3, Math.PI * 1.75);
      c.stroke();
      const backwards = item.delta < 0;
      const ax = cx + Math.cos(0.3) * r;
      const ay = cy + Math.sin(0.3) * r;
      c.fillStyle = INK.spin;
      c.beginPath();
      c.moveTo(ax + s * 0.12, ay - s * 0.02);
      c.lineTo(ax - s * 0.1, ay - s * 0.04);
      c.lineTo(ax, ay + s * 0.14);
      c.fill();
      c.font = `bold ${Math.round(s * 0.38)}px sans-serif`;
      c.fillText(backwards ? "←" : Math.abs(item.delta) === 2 ? "2" : "→", cx, cy + 1);
      break;
    }
    case "reverse":
      c.fillStyle = INK.reverse;
      c.font = `bold ${Math.round(s * 0.7)}px sans-serif`;
      c.fillText("⇄", cx, cy + 1);
      break;
    case "reset":
      c.strokeStyle = INK.reset;
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = INK.reset;
      c.font = `bold ${Math.round(s * 0.45)}px sans-serif`;
      c.fillText("R", cx, cy + 1);
      break;
    case "bridge": {
      // The deck runs the way you go OVER; you go under it the other way.
      c.fillStyle = INK.bridge;
      const over = item.underAxis === "horizontal" ? "vertical" : "horizontal";
      const w = s * 0.42;
      if (over === "vertical") {
        c.fillRect(cx - w / 2, py, w, s);
        c.strokeStyle = "#f2d9a6";
        c.lineWidth = 1;
        for (let i = 1; i < 4; i += 1) {
          c.beginPath();
          c.moveTo(cx - w / 2, py + (s * i) / 4);
          c.lineTo(cx + w / 2, py + (s * i) / 4);
          c.stroke();
        }
      } else {
        c.fillRect(px, cy - w / 2, s, w);
        c.strokeStyle = "#f2d9a6";
        c.lineWidth = 1;
        for (let i = 1; i < 4; i += 1) {
          c.beginPath();
          c.moveTo(px + (s * i) / 4, cy - w / 2);
          c.lineTo(px + (s * i) / 4, cy + w / 2);
          c.stroke();
        }
      }
      break;
    }
    case "portal":
      c.strokeStyle = INK.portal;
      c.fillStyle = "rgba(127, 57, 199, 0.18)";
      c.beginPath();
      c.ellipse(cx, cy, r, r * 1.1, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = INK.portal;
      c.font = `bold ${Math.round(s * 0.42)}px sans-serif`;
      c.fillText(String(item.pair), cx, cy + 1);
      break;
    case "switch":
      c.fillStyle = INK.switchRim;
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = COLOR_HEX[item.color];
      c.beginPath();
      c.arc(cx, cy - s * 0.04, r * 0.7, 0, Math.PI * 2);
      c.fill();
      break;
    case "well":
      c.fillStyle = INK.well;
      c.fillRect(px + 2, py + 2, s - 4, s - 4);
      c.strokeStyle = COLOR_HEX[item.color];
      c.lineWidth = Math.max(2, s * 0.14);
      c.strokeRect(px + s * 0.12, py + s * 0.12, s * 0.76, s * 0.76);
      break;
  }
  c.restore();
}

function drawMaze(
  c: CanvasRenderingContext2D,
  maze: BuilderMaze,
  s: number,
  problems: BuilderProblem[],
  hover: { x: number; y: number } | null
): void {
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const px = x * s;
      const py = y * s;
      let fill = isWall(maze, x, y) ? INK.wall : INK.path;
      if (maze.start.x === x && maze.start.y === y) fill = INK.start;
      if (maze.exit.x === x && maze.exit.y === y) fill = INK.exit;
      c.fillStyle = fill;
      c.fillRect(px, py, s, s);
      if (fill !== INK.wall) {
        c.strokeStyle = "rgba(23, 32, 61, 0.1)";
        c.lineWidth = 1;
        c.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
      }
    }
  }
  c.save();
  c.fillStyle = "#ffffff";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = `bold ${Math.round(s * 0.5)}px sans-serif`;
  c.fillText("S", maze.start.x * s + s / 2, maze.start.y * s + s / 2 + 1);
  c.fillText("F", maze.exit.x * s + s / 2, maze.exit.y * s + s / 2 + 1);
  c.restore();

  for (const item of maze.items) drawItem(c, item, item.x * s, item.y * s, s);

  c.save();
  c.strokeStyle = INK.problem;
  c.lineWidth = Math.max(2, s * 0.1);
  c.setLineDash([4, 3]);
  for (const problem of problems) {
    if (problem.x === undefined || problem.y === undefined) continue;
    c.strokeRect(problem.x * s + 1.5, problem.y * s + 1.5, s - 3, s - 3);
  }
  c.restore();

  if (hover) {
    c.save();
    c.strokeStyle = "rgba(45, 87, 255, 0.9)";
    c.lineWidth = 2;
    c.strokeRect(hover.x * s + 1, hover.y * s + 1, s - 2, s - 2);
    c.restore();
  }
}

function drawToolIcon(canvas: HTMLCanvasElement, tool: ToolId, color: GroupColor): void {
  const c = canvas.getContext("2d");
  if (!c) return;
  const s = canvas.width;
  c.clearRect(0, 0, s, s);
  c.fillStyle = INK.path;
  c.fillRect(0, 0, s, s);
  switch (tool) {
    case "wall":
      c.fillStyle = INK.wall;
      c.fillRect(0, 0, s, s);
      break;
    case "path":
      break;
    case "start":
    case "exit":
      c.fillStyle = tool === "start" ? INK.start : INK.exit;
      c.fillRect(0, 0, s, s);
      c.fillStyle = "#fff";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `bold ${Math.round(s * 0.5)}px sans-serif`;
      c.fillText(tool === "start" ? "S" : "F", s / 2, s / 2 + 1);
      break;
    case "eraser":
      c.fillStyle = "#ff9fb4";
      c.save();
      c.translate(s / 2, s / 2);
      c.rotate(-0.6);
      c.fillRect(-s * 0.32, -s * 0.16, s * 0.64, s * 0.32);
      c.fillStyle = "#fff";
      c.fillRect(-s * 0.32, -s * 0.16, s * 0.2, s * 0.32);
      c.restore();
      break;
    case "spin":
      drawItem(c, { kind: "spin", x: 0, y: 0, delta: 1 }, 0, 0, s);
      break;
    case "reverse":
    case "reset":
      drawItem(c, { kind: tool, x: 0, y: 0 }, 0, 0, s);
      break;
    case "bridge":
      drawItem(c, { kind: "bridge", x: 0, y: 0, underAxis: "horizontal" }, 0, 0, s);
      break;
    case "portal":
      drawItem(c, { kind: "portal", x: 0, y: 0, pair: 1 }, 0, 0, s);
      break;
    case "switch":
      drawItem(c, { kind: "switch", x: 0, y: 0, color, seconds: 10 }, 0, 0, s);
      break;
    case "well":
      drawItem(c, { kind: "well", x: 0, y: 0, color }, 0, 0, s);
      break;
  }
}

// ---- The builder -------------------------------------------------------------

export function createMazeBuilder(options: MazeBuilderOptions): MazeBuilder {
  const { storage } = options;

  let maze: BuilderMaze = newMaze(15, 15);
  let tool: ToolId = "wall";
  let spinDelta = 1;
  let bridgeUnder: "horizontal" | "vertical" = "horizontal";
  let groupColor: GroupColor = "red";
  let switchSeconds = 10;
  let undoStack: BuilderMaze[] = [];
  let dirty = false;

  // Work in progress is saved all the time, so a page reload (or the game
  // getting updated while you build) never loses it. It starts with
  // "oumg-builder-" so it goes into the save file too.
  const DRAFT_KEY = "oumg-builder-draft";
  try {
    const raw = storage.getItem(DRAFT_KEY);
    const draft = raw ? (JSON.parse(raw) as { maze?: BuilderMaze; dirty?: boolean }) : null;
    if (draft?.maze && Array.isArray(draft.maze.cells) && Array.isArray(draft.maze.items)) {
      maze = draft.maze;
      dirty = draft.dirty === true;
    }
  } catch {
    // A broken draft: start fresh.
  }
  let lastDraft = "";
  const saveDraft = () => {
    const json = JSON.stringify({ maze, dirty });
    if (json === lastDraft) return;
    try {
      storage.setItem(DRAFT_KEY, json);
      lastDraft = json;
    } catch {
      // Storage full or blocked: try again next time.
    }
  };
  window.setInterval(saveDraft, 1000);
  window.addEventListener("pagehide", saveDraft);
  let painting = false;
  let strokeChanged = false;
  let hover: { x: number; y: number } | null = null;
  let problems: BuilderProblem[] = [];
  let cellPx = 32;

  // -- Screen --
  const overlay = el("div", "builder-overlay is-hidden");
  overlay.setAttribute("aria-hidden", "true");
  const card = el("div", "builder-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", "Maze builder");
  overlay.append(card);

  const top = el("header", "builder-top");
  const title = el("p", "builder-kicker", "Maze Builder");
  const nameInput = el("input", "builder-name");
  nameInput.type = "text";
  nameInput.maxLength = 40;
  nameInput.setAttribute("aria-label", "Maze name");
  const sizeSelect = el("select", "builder-size");
  sizeSelect.setAttribute("aria-label", "Maze size");
  for (const option of SIZES) {
    const node = el("option", "", option.label);
    node.value = String(option.size);
    sizeSelect.append(node);
  }
  const newBtn = el("button", "builder-btn", "New");
  const undoBtn = el("button", "builder-btn", "Undo");
  const saveBtn = el("button", "builder-btn", "Save");
  const playBtn = el("button", "builder-btn builder-btn-play", "▶ Play It");
  const testBtn = el("button", "builder-btn builder-btn-test", "Test");
  testBtn.title = "Try the maze right now without saving it.";
  const menuBtn = el("button", "builder-btn", "Menu");
  const publishBtn = el("button", "builder-btn builder-btn-publish", "Publish");
  publishBtn.title = "Share this maze. It goes to Review, and once somebody beats it, it moves to View.";
  for (const b of [newBtn, undoBtn, saveBtn, testBtn, playBtn, menuBtn, publishBtn]) b.type = "button";
  const topButtons = el("div", "builder-top-buttons");
  topButtons.append(newBtn, undoBtn, saveBtn, testBtn, playBtn, menuBtn, publishBtn);
  top.append(title, nameInput, sizeSelect);

  const body = el("div", "builder-body");
  const toolList = el("div", "builder-tools");
  toolList.setAttribute("role", "toolbar");
  toolList.setAttribute("aria-label", "Builder tools");
  const toolButtons = new Map<ToolId, { button: HTMLButtonElement; icon: HTMLCanvasElement }>();
  for (const def of TOOLS) {
    const button = el("button", "builder-tool");
    button.type = "button";
    button.title = def.tip;
    const icon = el("canvas", "builder-tool-icon");
    icon.width = 28;
    icon.height = 28;
    button.append(icon, el("span", "builder-tool-label", def.label));
    button.addEventListener("click", () => selectTool(def.id));
    toolList.append(button);
    toolButtons.set(def.id, { button, icon });
  }

  const stage = el("div", "builder-stage");
  const canvas = el("canvas", "builder-canvas");
  canvas.setAttribute("aria-label", "Maze you are building");
  stage.append(canvas);
  const ctxOrNull = canvas.getContext("2d");
  if (!ctxOrNull) throw new Error("Could not create builder drawing context");
  const ctx: CanvasRenderingContext2D = ctxOrNull;

  const side = el("aside", "builder-side");
  const toolTitle = el("p", "builder-tool-title");
  const toolTip = el("p", "builder-tip");
  const toolOptions = el("div", "builder-options");
  const status = el("p", "builder-status");
  status.setAttribute("aria-live", "polite");
  const conditionsTitle = el("p", "builder-section-title", "Conditions");
  const conditionList = el("div", "builder-conditions");
  const problemsTitle = el("p", "builder-section-title", "Problems");
  const problemList = el("ul", "builder-problems");
  const savedTitle = el("p", "builder-section-title", "My Mazes");
  const savedList = el("div", "builder-saved");
  side.append(topButtons, toolTitle, toolTip, toolOptions, status, conditionsTitle, conditionList, problemsTitle, problemList, savedTitle, savedList);

  body.append(toolList, stage, side);
  card.append(top, body);
  document.body.append(overlay);

  // -- Helpers --
  function setStatus(text: string): void {
    status.textContent = text;
  }

  function pushUndo(): void {
    undoStack.push(cloneMaze(maze));
    if (undoStack.length > UNDO_LIMIT) undoStack.shift();
    undoBtn.disabled = false;
  }

  function undo(): void {
    const previous = undoStack.pop();
    if (!previous) return;
    maze = previous;
    dirty = true;
    undoBtn.disabled = undoStack.length === 0;
    syncInputs();
    refresh();
    setStatus("Undone.");
  }

  function renderConditions(): void {
    conditionList.innerHTML = "";
    for (const condition of CONDITIONS) {
      const label = el("label", "builder-condition");
      label.title = condition.tip;
      const box = el("input", "builder-condition-box");
      box.type = "checkbox";
      const current = maze.conditions?.[condition.id];
      const numberSpec = condition.number;
      const numberInput = el("input", "builder-condition-number");
      if (numberSpec) {
        numberInput.type = "number";
        numberInput.min = String(numberSpec.min);
        numberInput.max = String(numberSpec.max);
        numberInput.step = "1";
        numberInput.value = String(typeof current === "number" && current > 0 ? current : numberSpec.start);
        numberInput.setAttribute("aria-label", `${condition.label} (${numberSpec.unit})`);
      }
      const readNumber = (): number => {
        if (!numberSpec) return 0;
        const n = Math.round(Number(numberInput.value));
        const clamped = Number.isFinite(n) ? Math.max(numberSpec.min, Math.min(numberSpec.max, n)) : numberSpec.start;
        numberInput.value = String(clamped);
        return clamped;
      };
      box.checked = numberSpec ? typeof current === "number" && current > 0 : current === true;
      const apply = () => {
        pushUndo();
        const value = numberSpec ? (box.checked ? readNumber() : undefined) : box.checked;
        maze.conditions = { ...maze.conditions, [condition.id]: value };
        dirty = true;
        refresh();
        const what = numberSpec && box.checked ? `${readNumber()} ${numberSpec.unit}` : "";
        setStatus(
          box.checked
            ? `${condition.label} is on${what ? ` (${what})` : ""}: ${condition.tip}`
            : `${condition.label} is off.`
        );
      };
      box.addEventListener("change", apply);
      if (numberSpec) {
        numberInput.addEventListener("change", () => {
          if (box.checked) apply();
          else readNumber();
        });
      }
      const text = el("span", "builder-condition-text");
      text.append(
        el("strong", "", condition.label),
        el("span", "builder-condition-tip", condition.tip)
      );
      if (numberSpec) {
        const row = el("span", "builder-condition-number-row");
        row.append(numberInput, el("span", "builder-condition-tip", numberSpec.unit));
        text.append(row);
      }
      label.append(box, text);
      conditionList.append(label);
    }
  }

  function syncInputs(): void {
    renderConditions();
    nameInput.value = maze.name;
    const sizeOption = SIZES.find((s) => s.size === maze.cols);
    if (!sizeOption) {
      const node = el("option", "", `${maze.cols}×${maze.rows}`);
      node.value = String(maze.cols);
      sizeSelect.append(node);
    }
    sizeSelect.value = String(maze.cols);
  }

  function layout(): void {
    const biggest = Math.max(maze.cols, maze.rows);
    cellPx = Math.max(12, Math.min(40, Math.floor(STAGE_PX / biggest)));
    canvas.width = maze.cols * cellPx;
    canvas.height = maze.rows * cellPx;
  }

  function refresh(): void {
    queueMicrotask(saveDraft);
    problems = findProblems(maze);
    layout();
    drawMaze(ctx, maze, cellPx, problems, hover);
    renderProblems();
  }

  function redrawOnly(): void {
    drawMaze(ctx, maze, cellPx, problems, hover);
  }

  function renderProblems(): void {
    problemList.innerHTML = "";
    const all = [...problems];
    if (all.length === 0 && !exitReachable(maze)) {
      all.push({ message: "Heads up: there's no open path from Start to Finish yet." });
    }
    const limit = maze.conditions?.stepLimit ?? 0;
    const fewest = limit > 0 ? shortestSteps(maze) : null;
    if (all.length === 0 && fewest !== null && fewest > limit) {
      all.push({
        message: `Heads up: the Step Limit is ${limit}, but the shortest way to the Finish takes ${fewest} steps.`,
      });
    }
    if (all.length === 0) {
      problemList.append(el("li", "builder-problem-ok", "No problems. Ready to play!"));
      return;
    }
    for (const problem of all) {
      problemList.append(el("li", "builder-problem", problem.message));
    }
  }

  function renderToolOptions(): void {
    const def = TOOLS.find((t) => t.id === tool)!;
    toolTitle.textContent = def.label;
    toolTip.textContent = def.tip;
    toolOptions.innerHTML = "";

    const choiceRow = (
      label: string,
      choices: { label: string; value: string; color?: string }[],
      current: string,
      pick: (value: string) => void
    ) => {
      const row = el("div", "builder-option-row");
      row.append(el("span", "builder-option-label", label));
      const group = el("div", "builder-choice-group");
      for (const choice of choices) {
        const b = el("button", "builder-choice", choice.label);
        b.type = "button";
        if (choice.color) {
          b.style.setProperty("--choice-color", choice.color);
          b.classList.add("builder-choice-color");
        }
        b.classList.toggle("is-selected", choice.value === current);
        b.addEventListener("click", () => {
          pick(choice.value);
          renderToolOptions();
        });
        group.append(b);
      }
      row.append(group);
      toolOptions.append(row);
    };

    if (tool === "spin") {
      choiceRow(
        "Turns the maze",
        [
          { label: "→ ¼ right", value: "1" },
          { label: "← ¼ left", value: "-1" },
          { label: "2 half", value: "2" },
        ],
        String(spinDelta),
        (v) => (spinDelta = Number(v))
      );
    } else if (tool === "bridge") {
      choiceRow(
        "Go under it going",
        [
          { label: "↔ sideways", value: "horizontal" },
          { label: "↕ up/down", value: "vertical" },
        ],
        bridgeUnder,
        (v) => (bridgeUnder = v === "vertical" ? "vertical" : "horizontal")
      );
    } else if (tool === "switch" || tool === "well") {
      choiceRow(
        "Color",
        GROUP_COLORS.map((c) => ({ label: c, value: c, color: COLOR_HEX[c] })),
        groupColor,
        (v) => {
          groupColor = v as GroupColor;
          drawAllToolIcons();
        }
      );
      if (tool === "switch") {
        choiceRow(
          "Wells stay open",
          [3, 5, 10, 20].map((n) => ({ label: `${n}s`, value: String(n) })),
          String(switchSeconds),
          (v) => (switchSeconds = Number(v))
        );
      }
    } else if (tool === "portal") {
      toolOptions.append(
        el("p", "builder-option-label", `Next portal will be #${nextPortalPair(maze)}.`)
      );
    }

    const fillLabel = FILL_LABELS[tool];
    if (fillLabel) {
      const fill = el("button", "builder-choice builder-fill", `Fill every empty square with ${fillLabel}`);
      fill.type = "button";
      fill.title = "Puts this piece on every open square that doesn't have a piece yet. Undo takes it back.";
      fill.addEventListener("click", fillEmpty);
      toolOptions.append(fill);
    }
  }

  /** Which tools can fill the whole maze (portals and bridges can't: they need special spots). */
  const FILL_LABELS: Partial<Record<ToolId, string>> = {
    spin: "spins",
    reverse: "reverses",
    reset: "resets",
    switch: "switches",
    well: "wells",
  };

  function makeItem(x: number, y: number): BuilderItem | null {
    switch (tool) {
      case "spin":
        return { kind: "spin", x, y, delta: spinDelta };
      case "reverse":
      case "reset":
        return { kind: tool, x, y };
      case "switch":
        return { kind: "switch", x, y, color: groupColor, seconds: switchSeconds };
      case "well":
        return { kind: "well", x, y, color: groupColor };
      default:
        return null;
    }
  }

  function fillEmpty(): void {
    pushUndo();
    let count = 0;
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        if (isWall(maze, x, y) || itemAt(maze, x, y)) continue;
        const item = makeItem(x, y);
        if (item && placeItem(maze, item)) count += 1;
      }
    }
    if (count === 0) {
      undoStack.pop();
      undoBtn.disabled = undoStack.length === 0;
      setStatus("There are no empty squares to fill.");
      return;
    }
    dirty = true;
    refresh();
    setStatus(`Filled ${count} squares with ${FILL_LABELS[tool]}. Press Undo to take them back.`);
  }

  function drawAllToolIcons(): void {
    for (const [id, { icon }] of toolButtons) drawToolIcon(icon, id, groupColor);
  }

  function selectTool(id: ToolId): void {
    tool = id;
    for (const [toolId, { button }] of toolButtons) {
      button.classList.toggle("is-selected", toolId === id);
      button.setAttribute("aria-pressed", String(toolId === id));
    }
    renderToolOptions();
  }

  function cellFromEvent(event: PointerEvent): { x: number; y: number } | null {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * maze.cols);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * maze.rows);
    if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
    return { x, y };
  }

  const DRAG_TOOLS: ToolId[] = ["wall", "path", "eraser"];
  let lastPaint: { x: number; y: number } | null = null;

  /** Paints every square on the way from one square to the next, so fast drags leave no gaps. */
  function paintLine(from: { x: number; y: number }, to: { x: number; y: number }): boolean {
    const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
    let changed = false;
    for (let i = 1; i <= steps; i += 1) {
      const x = Math.round(from.x + ((to.x - from.x) * i) / steps);
      const y = Math.round(from.y + ((to.y - from.y) * i) / steps);
      if (applyTool(x, y)) changed = true;
    }
    return changed;
  }

  /** Does the tool's job on one cell. Returns true if the maze changed. */
  function applyTool(x: number, y: number): boolean {
    const onMarker =
      (maze.start.x === x && maze.start.y === y) || (maze.exit.x === x && maze.exit.y === y);
    switch (tool) {
      case "wall":
        return paintCell(maze, x, y, true);
      case "path":
        return paintCell(maze, x, y, false);
      case "eraser":
        return eraseAt(maze, x, y);
      case "start":
      case "exit": {
        const ok = setMarker(maze, tool, x, y);
        if (!ok) setStatus("Start and Finish need their own squares.");
        return ok;
      }
      default: {
        if (onMarker) {
          setStatus("Maze pieces can't go on Start or Finish.");
          return false;
        }
        const existing = itemAt(maze, x, y);
        let item: BuilderItem;
        switch (tool) {
          case "spin":
            item = { kind: "spin", x, y, delta: spinDelta };
            break;
          case "reverse":
          case "reset":
            item = { kind: tool, x, y };
            break;
          case "bridge":
            item = { kind: "bridge", x, y, underAxis: bridgeUnder };
            break;
          case "portal":
            if (existing?.kind === "portal") return false;
            item = { kind: "portal", x, y, pair: nextPortalPair(maze) };
            break;
          case "switch":
            item = { kind: "switch", x, y, color: groupColor, seconds: switchSeconds };
            break;
          case "well":
            item = { kind: "well", x, y, color: groupColor };
            break;
        }
        if (existing && JSON.stringify(existing) === JSON.stringify(item)) return false;
        return placeItem(maze, item);
      }
    }
  }

  // -- Canvas input --
  canvas.addEventListener("pointerdown", (event) => {
    const cell = cellFromEvent(event);
    if (!cell) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    pushUndo();
    strokeChanged = applyTool(cell.x, cell.y);
    lastPaint = cell;
    painting = DRAG_TOOLS.includes(tool);
    if (!strokeChanged && !painting) undoStack.pop();
    if (strokeChanged) {
      dirty = true;
      refresh();
      if (tool === "portal") renderToolOptions();
    }
  });

  canvas.addEventListener("pointermove", (event) => {
    const cell = cellFromEvent(event);
    const moved = cell?.x !== hover?.x || cell?.y !== hover?.y;
    hover = cell;
    const from = lastPaint;
    if (painting && cell) lastPaint = cell;
    if (painting && cell && paintLine(from ?? cell, cell)) {
      strokeChanged = true;
      dirty = true;
      redrawOnly();
    } else if (moved) {
      redrawOnly();
    }
  });

  const endStroke = () => {
    if (!painting) return;
    painting = false;
    if (!strokeChanged) undoStack.pop();
    undoBtn.disabled = undoStack.length === 0;
    refresh();
  };
  canvas.addEventListener("pointerup", endStroke);
  canvas.addEventListener("pointercancel", endStroke);
  canvas.addEventListener("pointerleave", () => {
    hover = null;
    redrawOnly();
  });

  // -- Top bar --
  nameInput.addEventListener("input", () => {
    maze.name = nameInput.value;
    dirty = true;
  });

  sizeSelect.addEventListener("change", () => {
    const size = Math.max(MIN_SIZE, Math.min(MAX_SIZE, Number(sizeSelect.value)));
    if (size === maze.cols && size === maze.rows) return;
    pushUndo();
    maze = resizeMaze(maze, size, size);
    dirty = true;
    refresh();
    setStatus(`Maze is now ${size}×${size}.`);
  });

  newBtn.addEventListener("click", () => {
    if (dirty && !window.confirm("Start a new maze? Changes you haven't saved will be lost.")) return;
    const size = Number(sizeSelect.value) || 15;
    maze = newMaze(size, size);
    undoStack = [];
    undoBtn.disabled = true;
    dirty = false;
    syncInputs();
    refresh();
    renderToolOptions();
    setStatus("Fresh maze. Start drawing!");
  });

  undoBtn.addEventListener("click", undo);

  function save(): void {
    if (!maze.name.trim()) maze.name = "My Maze";
    writeSavedMaze(storage, maze);
    dirty = false;
    syncInputs();
    renderSaved();
    setStatus(`Saved "${maze.name}".`);
  }
  saveBtn.addEventListener("click", save);

  playBtn.addEventListener("click", () => {
    if (problems.length > 0) {
      setStatus("Fix the problems (red dashed squares) before you play.");
      return;
    }
    save();
    options.onPlay(toMazeMap(maze, CUSTOM_MAP_ID), false);
  });

  testBtn.addEventListener("click", () => {
    // Test works even with problems: broken pieces just get left out.
    const { map, leftOut } = toPlayableMazeMap(maze, CUSTOM_MAP_ID);
    const note =
      leftOut === 0
        ? ""
        : `${leftOut} broken piece${leftOut === 1 ? " was" : "s were"} left out.`;
    setStatus(`Testing! Your changes aren't saved yet. ${note}`.trim());
    options.onPlay(map, true, note);
  });

  let publishing = false;
  publishBtn.addEventListener("click", () => {
    if (publishing) return;
    if (problems.length > 0) {
      setStatus("Fix the problems (red dashed squares) before you publish.");
      return;
    }
    const name = window.prompt("Who made this maze? (Your name goes on it.)", readAuthorName(storage));
    if (name === null) return;
    if (!name.trim()) {
      setStatus("Type your name to publish.");
      return;
    }
    writeAuthorName(storage, name);
    save();
    publishing = true;
    publishBtn.disabled = true;
    setStatus("Publishing…");
    publishMaze(toMazeMap(maze, CUSTOM_MAP_ID), name.trim())
      .then(() => {
        setStatus(`Published "${maze.name}"! It's in Review now. Once somebody beats it, it moves to View.`);
      })
      .catch(() => {
        setStatus("Couldn't publish. The maze server isn't answering.");
      })
      .finally(() => {
        publishing = false;
        publishBtn.disabled = false;
      });
  });

  menuBtn.addEventListener("click", () => {
    if (dirty && !window.confirm("Go back to the menu? Changes you haven't saved will be lost.")) return;
    close();
    options.onMenu();
  });

  window.addEventListener("keydown", (event) => {
    if (!isOpen()) return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z" && event.target !== nameInput) {
      event.preventDefault();
      undo();
    }
  });

  // -- Saved mazes --
  function loadMaze(saved: BuilderMaze): void {
    if (dirty && saved.id !== maze.id && !window.confirm("Open this maze? Changes you haven't saved will be lost.")) {
      return;
    }
    maze = cloneMaze(saved);
    undoStack = [];
    undoBtn.disabled = true;
    dirty = false;
    syncInputs();
    refresh();
    renderToolOptions();
    setStatus(`Opened "${maze.name}".`);
  }

  function renderSaved(): void {
    savedList.innerHTML = "";
    const list = readSavedMazes(storage);
    if (list.length === 0) {
      savedList.append(el("p", "builder-empty", "Nothing saved yet."));
      return;
    }
    for (const saved of list) {
      const row = el("div", "builder-saved-row");
      if (saved.id === maze.id) row.classList.add("is-current");
      const open = el("button", "builder-saved-open", saved.name || "My Maze");
      open.type = "button";
      open.title = `Open ${saved.name}`;
      open.addEventListener("click", () => loadMaze(saved));
      const del = el("button", "builder-saved-delete", "✕");
      del.type = "button";
      del.title = `Delete ${saved.name}`;
      del.setAttribute("aria-label", `Delete ${saved.name}`);
      del.addEventListener("click", () => {
        if (!window.confirm(`Delete "${saved.name}" forever?`)) return;
        deleteSavedMaze(storage, saved.id);
        if (saved.id === maze.id) dirty = true;
        renderSaved();
      });
      row.append(open, del);
      savedList.append(row);
    }
  }

  // -- Public --
  function isOpen(): boolean {
    return !overlay.classList.contains("is-hidden");
  }

  function open(): void {
    overlay.classList.remove("is-hidden");
    overlay.setAttribute("aria-hidden", "false");
    syncInputs();
    drawAllToolIcons();
    selectTool(tool);
    renderSaved();
    refresh();
    undoBtn.disabled = undoStack.length === 0;
    if (!status.textContent) setStatus("Pick a tool, then click the maze.");
  }

  function close(): void {
    overlay.classList.add("is-hidden");
    overlay.setAttribute("aria-hidden", "true");
    painting = false;
  }

  function renderSavedList(container: HTMLElement): void {
    container.innerHTML = "";
    const list = readSavedMazes(storage);
    container.append(el("p", "create-panel-kicker", "My Mazes"));
    if (list.length === 0) {
      container.append(el("p", "create-panel-description", "No saved mazes yet. Make one with Create!"));
      return;
    }
    const grid = el("div", "create-feature-list");
    for (const saved of list) {
      const b = el("button", "create-feature-btn");
      b.type = "button";
      b.append(
        el("span", "create-feature-label", saved.name || "My Maze"),
        el("span", "create-feature-meta", `${saved.cols}×${saved.rows} • ${saved.items.length} pieces`)
      );
      b.addEventListener("click", () => {
        const bad = findProblems(saved);
        if (bad.length > 0) {
          maze = cloneMaze(saved);
          undoStack = [];
          dirty = false;
          open();
          setStatus("This maze has problems to fix before it can be played.");
          return;
        }
        maze = cloneMaze(saved);
        undoStack = [];
        dirty = false;
        options.onPlay(toMazeMap(saved, CUSTOM_MAP_ID), false);
      });
      grid.append(b);
    }
    container.append(grid);
  }

  return { open, close, isOpen, renderSavedList };
}
