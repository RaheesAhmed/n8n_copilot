import chalk from "chalk";
import ora from "ora";
import { MarkdownStream, themes } from "streammark";
import { N8N_ORANGE, N8N_THEME } from "../config/index.js";

export async function runWithStreaming(
  agent: ReturnType<typeof import("langchain").createAgent>,
  input: string,
  threadId: string,
): Promise<string> {
  console.log("");
  let fullText = "";
  let inTool = false;
  let currentTool = "";
  let toolSpinner: ReturnType<typeof ora> | null = null;
  let mdStream: MarkdownStream | null = null;

  process.stdout.write(chalk.hex(N8N_ORANGE)("  * "));

  const stream = agent.streamEvents(
    { messages: [new (await import("@langchain/core/messages")).HumanMessage(input)] },
    { version: "v2", configurable: { thread_id: threadId } },
  );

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
          out = rawOut.slice(0, 150).replace(/\n+/g, " ");
        } else if (rawOut && typeof rawOut === "object") {
          const obj = rawOut as Record<string, unknown>;
          if (obj.content) {
            out = typeof obj.content === "string"
              ? String(obj.content).slice(0, 150)
              : JSON.stringify(obj.content).slice(0, 150);
          } else {
            out = JSON.stringify(rawOut).slice(0, 150);
          }
        } else {
          out = String(rawOut).slice(0, 150);
        }

        const fullOut = ev.data?.output
          ? (typeof ev.data.output === "string" ? ev.data.output : JSON.stringify(ev.data.output))
          : "";

        toolSpinner.succeed(chalk.dim(`${currentTool}: ${out}${fullOut.length > 150 ? "..." : ""}`));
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

  if (mdStream) {
    mdStream.end();
  }

  if (toolSpinner) {
    toolSpinner.stop();
  }

  process.stdout.write("\n\n");
  return fullText;
}
