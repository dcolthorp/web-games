// Oscar's secret (2026-11-28): when yay! is on (you made an extra called
// "yay!" in Dress Up Doll), Drawing Switch doesn't just heal your screen. It
// also unlocks a secret game on Games 7 and BIG games: End of the World.

export const EOTW_UNLOCKED_KEY = "end-of-the-world-unlocked";
const DRESS_UP_DESIGNS_KEY = "dress-up-designs";

/** Is yay! on? (Is there an extra called "yay!" in Dress Up Doll?) */
export function yayIsOn(): boolean {
  try {
    const designs = JSON.parse(localStorage.getItem(DRESS_UP_DESIGNS_KEY) ?? "[]") as { kind?: string; name?: string }[];
    return Array.isArray(designs) && designs.some((d) => d.kind === "extra" && d.name?.trim().toLowerCase() === "yay!");
  } catch {
    return false;
  }
}

export function endOfTheWorldUnlocked(): boolean {
  try {
    return localStorage.getItem(EOTW_UNLOCKED_KEY) === "true";
  } catch {
    return false;
  }
}

/** Drawing Switch calls this when it opens. */
export function unlockEndOfTheWorld(): void {
  if (!yayIsOn() || endOfTheWorldUnlocked()) return;
  try {
    localStorage.setItem(EOTW_UNLOCKED_KEY, "true");
  } catch {
    return;
  }
  // Wait until the "healed your screen" note (if there is one) has gone.
  const healing = (() => {
    try {
      return localStorage.getItem("cracked-screen") !== null;
    } catch {
      return false;
    }
  })();
  window.setTimeout(() => {
    const note = document.createElement("div");
    note.innerHTML = "☄️ yay! is on... ☄️<br>Drawing Switch unlocked a secret game:<br><b>END OF THE WORLD</b><br><small>Find it on Games 7</small>";
    note.style.cssText =
      "position:fixed;left:50%;top:42%;transform:translate(-50%,-50%);z-index:2147483647;padding:22px 34px;border-radius:18px;background:#1a0b0b;color:#ffb347;border:4px solid #ff5a1f;font:800 22px/1.5 'Trebuchet MS',sans-serif;text-align:center;box-shadow:0 0 40px rgba(255,90,31,.7);pointer-events:none;transition:opacity 1s;";
    document.body.appendChild(note);
    window.setTimeout(() => (note.style.opacity = "0"), 5000);
    window.setTimeout(() => note.remove(), 6100);
  }, healing ? 4200 : 1000);
}
