#!/usr/bin/env tsx


import { createAgent } from "langchain";
import { MemorySaver } from "@langchain/langgraph";
import { HumanMessage } from "@langchain/core/messages";
import { v4 as uuidv4 } from "uuid";
import { config as dotenvLoad } from "dotenv";
import chalk from "chalk";
import readline from "readline";

import { createModel } from "./config/model.js";
import { N8N_ORANGE } from "./config/index.js";
import { memory } from "./memory/index.js";
import {
  writeTodos,
  readTodos,
  updateTodo,
  getTodos,
  saveMemory,
  readMemory,
  listMemory,
  setProjectContext,
  generateWorkflow,
  validateWorkflow,
  addErrorHandling,
  deployWorkflow,
  listWorkflows,
  readFile,
  writeFile,
  webSearch,
} from "./tools/index.js";
import { buildSystemPrompt } from "./prompt/builder.js";
import { showWelcome } from "./ui/welcome.js";
import { collectFeedback } from "./ui/feedback.js";
import { setupConfig } from "./ui/config.js";
import { Todo } from "./types/index.js";

dotenvLoad();

const ALL_TOOLS = [
  writeTodos,
  readTodos,
  updateTodo,
  readFile,
  writeFile,
  saveMemory,
  readMemory,
  listMemory,
  setProjectContext,
  generateWorkflow,
  validateWorkflow,
  addErrorHandling,
  deployWorkflow,
  listWorkflows,
  webSearch,
];

async function main(): Promise<void> {
  showWelcome();

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  rl.on("close", () => {
    console.log(chalk.hex(N8N_ORANGE)("\n  Goodbye!\n"));
    process.exit(0);
  });

  const modelConfig = await setupConfig(rl);
  const spinner = { text: "Initializing model...", color: "yellow" as const };
  const ora = (await import("ora")).default;
  const loadSpinner = ora(spinner).start();

  let model: ReturnType<typeof createModel>;
  try {
    model = createModel(modelConfig);
    loadSpinner.succeed(
      chalk.dim(`Model ready: ${modelConfig.provider} / ${modelConfig.model}`),
    );
  } catch (e) {
    loadSpinner.fail(`Model init failed: ${e}`);
    process.exit(1);
  }

  const checkpointer = new MemorySaver();
  const threadId = uuidv4();

  let agent = createAgent({
    model: model,
    tools: ALL_TOOLS,
    checkpointer: checkpointer,
    systemPrompt: buildSystemPrompt(),
  });

  console.log(chalk.dim(`  Session: ${threadId.slice(0, 8)}\n`));

  let lastResponse = "";
  let turnCount = 0;
  const todos: Todo[] = [];

  const prompt = (): void => {
    rl.question(
      chalk.hex(N8N_ORANGE)("  you") + chalk.dim(" > "),
      async (raw: string) => {
        const input = raw.trim();
        if (!input) {
          prompt();
          return;
        }

        if (input === "/exit" || input === "/quit") {
          rl.close();
          return;
        }

        if (input === "/clear") {
          showWelcome();
          prompt();
          return;
        }

        if (input === "/memory") {
          const idx = memory.getIndex();
          console.log(
            chalk.dim(`\n  Topics (${idx.topics.length}): `) +
              chalk.white(idx.topics.join(", ") || "none"),
          );
          console.log(
            chalk.dim("  Project context: ") +
              chalk.white(idx.projectContext || "(not set)"),
          );
          console.log(
            chalk.dim("  Feedback patterns: ") +
              chalk.white(String(idx.feedbackSummary.length)),
          );
          console.log("");
          prompt();
          return;
        }

        if (input === "/todos") {
          console.log(chalk.dim("\n  Plan:"));
          const currentTodos = getTodos();
          if (currentTodos.length === 0) {
            console.log(chalk.dim("  (no active plan)"));
          } else {
            const icon = (s: Todo["status"]) =>
              s === "done"
                ? chalk.green("v")
                : s === "in_progress"
                  ? chalk.yellow("~")
                  : chalk.dim(" ");
            currentTodos.forEach((t) =>
              console.log(
                chalk.dim(`  ${t.idx}.`) +
                  ` [${icon(t.status)}] ` +
                  chalk.white(t.task),
              ),
            );
          }
          console.log("");
          prompt();
          return;
        }

        if (input === "/model") {
          const { CONFIG_FILE } = await import("./config/index.js");
          const fs = await import("fs");
          if (fs.existsSync(CONFIG_FILE)) fs.unlinkSync(CONFIG_FILE);
          const newCfg = await setupConfig(rl);
          model = createModel(newCfg);
          agent = createAgent({
            model: model,
            tools: ALL_TOOLS,
            checkpointer: checkpointer,
            systemPrompt: buildSystemPrompt(),
          });
          console.log(chalk.dim("  Model updated\n"));
          prompt();
          return;
        }

        if (input === "/help") {
          console.log(`
${chalk.hex(N8N_ORANGE).bold("  Commands")}
  ${chalk.hex(N8N_ORANGE)("/model")}   - switch model provider / model name
  ${chalk.hex(N8N_ORANGE)("/memory")}  - view memory state
  ${chalk.hex(N8N_ORANGE)("/todos")}   - view current plan
  ${chalk.hex(N8N_ORANGE)("/clear")}   - clear screen
  ${chalk.hex(N8N_ORANGE)("/exit")}    - quit

${chalk.hex(N8N_ORANGE).bold("  Tips")}
  ${chalk.dim("-")} Describe automation in plain English - the agent plans and generates
  ${chalk.dim("-")} Mention integrations: "Slack", "Postgres", "Stripe", "Gmail"
  ${chalk.dim("-")} Ask for error handling: "with full error handling and Slack alerts"
  ${chalk.dim("-")} Ask to deploy: "deploy this to my n8n instance"
  ${chalk.dim("-")} Set context: "remember I use Postgres and Slack for everything"
  ${chalk.dim("-")} Review plans: ask "/todos" to see what the agent is doing
`);
          prompt();
          return;
        }

        turnCount++;
        if (turnCount % 5 === 1) {
          agent = createAgent({
            model: model,
            tools: ALL_TOOLS,
            checkpointer: checkpointer,
            systemPrompt: buildSystemPrompt(),
          });
        }

        try {
          const stream = agent.streamEvents(
            { messages: [new HumanMessage(input)] },
            { version: "v2", configurable: { thread_id: threadId } },
          );

          console.log("");
          let fullText = "";
          let inTool = false;
          let currentTool = "";
          let mdStream: import("streammark").MarkdownStream | null = null;
          const { N8N_THEME } = await import("./config/index.js");
          const { MarkdownStream, themes } = await import("streammark");

          process.stdout.write(chalk.hex(N8N_ORANGE)("  * "));

          const ora = (await import("ora")).default;
          let toolSpinner: ReturnType<typeof ora> | null = null;

          for await (const ev of stream as AsyncIterable<{
            event: string;
            name?: string;
            data?: {
              chunk?: { content?: unknown };
              input?: unknown;
              output?: { messages?: unknown[] };
            };
          }>) {
            if (ev.event === "on_chat_model_stream") {
              const raw = ev.data?.chunk?.content;
              const txt =
                typeof raw === "string"
                  ? raw
                  : Array.isArray(raw)
                    ? (raw as Array<{ text?: string }>)
                        .map((c) => c.text || "")
                        .join("")
                    : "";

              if (txt && !inTool) {
                if (!mdStream) {
                  mdStream = new MarkdownStream({ theme: N8N_THEME });
                }
                mdStream.write(txt);
                fullText += txt;
              }
            }

            if (ev.event === "on_tool_start") {
              if (mdStream) {
                mdStream.end();
                mdStream = null;
              }
              inTool = true;
              currentTool = ev.name || "tool";
              const inputPreview = ev.data?.input
                ? JSON.stringify(ev.data.input).slice(0, 60)
                : "";
              if (toolSpinner) {
                toolSpinner.stop();
              }
              console.log("");
              toolSpinner = ora({
                text: chalk.dim(`${currentTool}(${inputPreview}${inputPreview.length >= 60 ? "..." : ""})`),
                color: "yellow",
                spinner: "dots",
              }).start();
            }

            if (ev.event === "on_tool_end") {
              if (toolSpinner) {
                const rawOut = ev.data?.output as unknown;
                let out = "";
                if (typeof rawOut === "string") {
                  out = rawOut.slice(0, 200).replace(/\n+/g, " ");
                } else if (rawOut && typeof rawOut === "object") {
                  const obj = rawOut as Record<string, unknown>;
                  if (obj.content) {
                    out = typeof obj.content === "string"
                      ? String(obj.content).slice(0, 200)
                      : JSON.stringify(obj.content).slice(0, 200);
                  } else if (Array.isArray(obj.results) && obj.results.length > 0) {
                    const extractDomain = (url: string) => {
                      try {
                        const u = new URL(url);
                        return u.hostname.replace(/^www\./, "");
                      } catch { return url; }
                    };
                    const domains = obj.results
                      .slice(0, 3)
                      .map((r: unknown) => extractDomain((r as { url?: string }).url || ""))
                      .filter(Boolean);
                    out = domains.join(", ") || JSON.stringify(rawOut).slice(0, 200);
                  } else {
                    out = JSON.stringify(rawOut).slice(0, 200);
                  }
                }
                const fullOut = ev.data?.output
                  ? (typeof ev.data.output === "string" ? ev.data.output : JSON.stringify(ev.data.output))
                  : "";
                toolSpinner.succeed(chalk.dim(`${currentTool}: ${out}${fullOut.length > 200 ? "..." : ""}`));
                toolSpinner.stop();
                toolSpinner = null;
              }
              inTool = false;
              process.stdout.write(chalk.hex(N8N_ORANGE)("\n  * "));
            }

            if (ev.event === "on_chain_end" && ev.name === "LangGraph") {
              const msgs = ev.data?.output?.messages;
              if (Array.isArray(msgs) && msgs.length > 0 && !fullText) {
                const last = msgs[msgs.length - 1] as { content?: string };
                if (typeof last?.content === "string") fullText = last.content;
              }
            }
          }

          if (mdStream) mdStream.end();
          process.stdout.write("\n\n");

          lastResponse = fullText;
          await collectFeedback(rl, lastResponse);
        } catch (e: unknown) {
          const msg = e instanceof Error ? e.message : String(e);
          if (msg.includes("ECONNREFUSED") && modelConfig.provider === "ollama") {
            console.log(
              chalk.red("  Cannot reach Ollama. Start it with: ") +
                chalk.white("ollama serve\n"),
            );
          } else if (msg.includes("401") || msg.includes("API key")) {
            console.log(chalk.red("  Auth error. Check your API key in .env\n"));
          } else {
            console.log(chalk.red(`  ${msg}\n`));
          }
        }

        prompt();
      },
    );
  };

  prompt();
}

main().catch((err) => {
  console.error(chalk.red("Fatal:"), err);
  process.exit(1);
});
