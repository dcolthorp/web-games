import { keepSaveFile, restoreSaveFile } from "../../shared/saveFile";

// Get the save back from saves/guess-the-code.json before the game reads it.
const NAME = "guess-the-code";
const PREFIX = "guess-the-code-";

void restoreSaveFile(NAME, PREFIX).then(async () => {
  await import("./main");
  keepSaveFile(NAME, PREFIX);
});
