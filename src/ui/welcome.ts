import chalk from "chalk";
import { N8N_ORANGE } from "../config/index.js";

export function showWelcome(): void {
  console.clear();
  console.log("");

  console.log(
    chalk.hex(N8N_ORANGE).bold("  * n8nCopilot") +
      chalk.gray(" - Claude AI Agent for n8n Workflows"),
  );
  console.log("");

  console.log(chalk.gray("  Quick Commands"));
  console.log("");
  console.log(
    `  ${chalk.hex(N8N_ORANGE)("/model")}   Switch model provider - ${chalk.hex(N8N_ORANGE)("/memory")}   View memory state`,
  );
  console.log(
    `  ${chalk.hex(N8N_ORANGE)("/todos")}   See plan progress   - ${chalk.hex(N8N_ORANGE)("/help")}    Full command list`,
  );

  console.log("");
  console.log(chalk.gray("  Start with a prompt:"));
  console.log("");

  const examples = [
    `"Webhook -> Postgres -> Slack alerts with error handling"`,
    `"Sync Notion to Google Sheets hourly with auto-backup"`,
    `"Email classifier: read inbox, tag & route to Jira or Slack"`,
    `"Daily sales report: PostgreSQL -> format -> email team"`,
  ];

  const example =
    examples[Math.floor(Math.random() * examples.length)];
  console.log(
    chalk.hex(N8N_ORANGE)("  > ") + chalk.italic.white(example),
  );

  console.log("");
  console.log(
    chalk.dim(
      `  Ask the agent anything - it will plan, generate, validate & deploy.`,
    ),
  );
  console.log("");
}
