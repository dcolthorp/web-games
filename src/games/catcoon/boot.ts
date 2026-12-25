import { markFound } from "../../shared/bigGames";
import { keepSaveFile, restoreSaveFile } from "../../shared/saveFile";

// Counts as finding it for the BIG games page.
markFound("catcoon");

// Get the save back from saves/catcoon.json before the game reads it, then
// start the game and keep the file up to date. Only at localhost; at
// 127.0.0.1 (testing) the file is never touched.
const NAME = "catcoon";
const PREFIX = "catcoon-";

void restoreSaveFile(NAME, PREFIX).then(async () => {
  await import("./main");
  keepSaveFile(NAME, PREFIX);
});
