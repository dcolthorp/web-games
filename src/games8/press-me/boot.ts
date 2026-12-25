import { keepSaveFile, restoreSaveFile } from "../../shared/saveFile";

// Get the save back from saves/press-me.json before the game reads it,
// then start the game and keep the file up to date.
const NAME = "press-me";
const PREFIX = "press-me:";

void restoreSaveFile(NAME, PREFIX).then(async () => {
  await import("./main");
  keepSaveFile(NAME, PREFIX);
});
