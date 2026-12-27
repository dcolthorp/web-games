import { keepSaveFile, restoreSaveFile } from "../../shared/saveFile";

// Get the stars back from saves/text-game.json before the game reads them.
const NAME = "text-game";
const PREFIX = "text-game-";

void restoreSaveFile(NAME, PREFIX).then(async () => {
  await import("./main");
  keepSaveFile(NAME, PREFIX);
});
