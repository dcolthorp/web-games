// Published mazes, shared through the dev server (see "maze-gallery" in
// vite.config.ts). Publish puts a maze in Review; once somebody beats it, it
// moves to View, where everyone can play it.
import type { MazeMap } from "./model";

export interface GalleryEntry {
  id: string;
  name: string;
  author: string;
  status: "review" | "view";
  maze: MazeMap;
  publishedAt: number;
  beatenAt?: number;
  beatenBy?: string;
}

export interface GalleryList {
  mazes: GalleryEntry[];
  canDelete: boolean;
}

const AUTHOR_KEY = "oumg-builder-author";

export function readAuthorName(storage: Storage): string {
  return storage.getItem(AUTHOR_KEY) ?? "";
}

export function writeAuthorName(storage: Storage, name: string): void {
  storage.setItem(AUTHOR_KEY, name.trim().slice(0, 40));
}

async function post(body: unknown): Promise<Response> {
  return fetch("/api/mazes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function fetchGallery(): Promise<GalleryList> {
  const res = await fetch("/api/mazes");
  if (!res.ok) throw new Error(`mazes: ${res.status}`);
  const data = (await res.json()) as Partial<GalleryList>;
  return { mazes: Array.isArray(data.mazes) ? data.mazes : [], canDelete: data.canDelete === true };
}

export async function publishMaze(map: MazeMap, author: string): Promise<GalleryEntry> {
  const res = await post({ action: "publish", name: map.name, author, maze: map });
  if (!res.ok) throw new Error(`publish: ${res.status}`);
  return (await res.json()) as GalleryEntry;
}

export async function reportBeat(id: string, by: string): Promise<GalleryEntry> {
  const res = await post({ action: "beat", id, by });
  if (!res.ok) throw new Error(`beat: ${res.status}`);
  return (await res.json()) as GalleryEntry;
}

export async function deleteGalleryMaze(id: string): Promise<void> {
  const res = await post({ action: "delete", id });
  if (!res.ok) throw new Error(`delete: ${res.status}`);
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

export type ViewTab = "view" | "review" | "mine";

export interface ViewPanelOptions {
  container: HTMLElement;
  tab: ViewTab;
  onPlay: (entry: GalleryEntry) => void;
  renderMine: (container: HTMLElement) => void;
}

/** The View panel on the start menu: tabs for View, Review and My Mazes. */
export function renderViewPanel(options: ViewPanelOptions): void {
  const { container } = options;
  container.innerHTML = "";
  const tabs = el("div", "gallery-tabs");
  tabs.setAttribute("role", "tablist");
  const body = el("div", "gallery-body");
  const TABS: { id: ViewTab; label: string }[] = [
    { id: "view", label: "View" },
    { id: "review", label: "Review" },
    { id: "mine", label: "My Mazes" },
  ];
  for (const tab of TABS) {
    const b = el("button", "gallery-tab", tab.label);
    b.type = "button";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", String(tab.id === options.tab));
    b.classList.toggle("is-selected", tab.id === options.tab);
    b.addEventListener("click", () => renderViewPanel({ ...options, tab: tab.id }));
    tabs.append(b);
  }
  container.append(tabs, body);

  if (options.tab === "mine") {
    options.renderMine(body);
    return;
  }

  const reviewing = options.tab === "review";
  body.append(
    el(
      "p",
      "create-panel-description gallery-hint",
      reviewing
        ? "New mazes wait here. Beat one and it moves to View for everyone!"
        : "Mazes other people made. Pick one to play it."
    )
  );
  const loading = el("p", "create-panel-description", "Loading mazes…");
  body.append(loading);

  fetchGallery()
    .then(({ mazes, canDelete }) => {
      loading.remove();
      const list = mazes
        .filter((m) => m.status === (reviewing ? "review" : "view"))
        .sort((a, b) => (b.beatenAt ?? b.publishedAt) - (a.beatenAt ?? a.publishedAt));
      if (list.length === 0) {
        body.append(
          el(
            "p",
            "create-panel-description",
            reviewing
              ? "Nothing in Review right now. Make a maze and press Publish!"
              : "No mazes here yet. Mazes show up once somebody beats them in Review."
          )
        );
        return;
      }
      const grid = el("div", "create-feature-list");
      for (const entry of list) {
        const card = el("div", "gallery-card");
        const play = el("button", "create-feature-btn gallery-play");
        play.type = "button";
        const pieces = Array.isArray(entry.maze.features) ? entry.maze.features.length : 0;
        const rows = Array.isArray(entry.maze.terrain) ? entry.maze.terrain.length : 0;
        const cols = rows > 0 ? (entry.maze.terrain[0] ?? "").length : 0;
        const bits = [`by ${entry.author}`, `${cols}×${rows}`, `${pieces} pieces`];
        if (entry.maze.conditions?.noRevisit) bits.push("No Going Back");
        const limit = entry.maze.conditions?.stepLimit ?? 0;
        if (limit > 0) bits.push(`${limit} step limit`);
        play.append(
          el("span", "create-feature-label", entry.name),
          el("span", "create-feature-meta", bits.join(" • "))
        );
        if (!reviewing && entry.beatenBy) {
          play.append(el("span", "create-feature-meta gallery-beaten", `First beaten by ${entry.beatenBy}`));
        }
        play.addEventListener("click", () => options.onPlay(entry));
        card.append(play);
        if (canDelete) {
          const del = el("button", "builder-saved-delete gallery-delete", "✕");
          del.type = "button";
          del.title = `Delete ${entry.name}`;
          del.setAttribute("aria-label", `Delete ${entry.name}`);
          del.addEventListener("click", () => {
            if (!window.confirm(`Delete "${entry.name}" by ${entry.author} for everyone?`)) return;
            deleteGalleryMaze(entry.id)
              .then(() => renderViewPanel(options))
              .catch(() => window.alert("Couldn't delete that maze."));
          });
          card.append(del);
        }
        grid.append(card);
      }
      body.append(grid);
    })
    .catch(() => {
      loading.textContent = "Can't reach the maze server right now.";
    });
}
