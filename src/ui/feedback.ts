import chalk from "chalk";
import readline from "readline";
import { memory } from "../memory/index.js";
import { N8N_ORANGE } from "../config/index.js";

export async function collectFeedback(
  rl: readline.Interface,
  response: string,
): Promise<void> {
  if (!response.includes("workflow") && !response.includes("nodes")) return;

  return new Promise((resolve) => {
    process.stdout.write(
      chalk.dim("  Rate this response: ") +
        chalk.hex(N8N_ORANGE)("[y]") +
        chalk.dim(" helpful - ") +
        chalk.gray("[n]") +
        chalk.dim(" not helpful - ") +
        chalk.dim("[s]") +
        chalk.dim(" skip\n") +
        chalk.dim("  -> "),
    );

    rl.once("line", async (fb: string) => {
      fb = fb.trim().toLowerCase();
      if (fb === "y" || fb === "yes") {
        memory.saveFeedback(response.slice(0, 100), true);
        console.log(chalk.dim("  Saved - reinforcing this pattern\n"));
      } else if (fb === "n" || fb === "no") {
        process.stdout.write(chalk.dim("  What was wrong? (brief): "));
        rl.once("line", (note: string) => {
          memory.saveFeedback(response.slice(0, 100), false, note.trim());
          console.log(chalk.dim("  Saved - will avoid this pattern\n"));
          resolve();
        });
        return;
      }
      resolve();
    });
  });
}
