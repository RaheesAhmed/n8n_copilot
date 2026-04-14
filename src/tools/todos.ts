import { tool } from "@langchain/core/tools";
import { z } from "zod";
import chalk from "chalk";
import { Todo } from "../types/index.js";
import { N8N_ORANGE } from "../config/index.js";

let todos: Todo[] = [];

export const writeTodos = tool(
  async ({ tasks }) => {
    todos = tasks.map((task, i) => ({
      idx: i + 1,
      task,
      status: "pending" as const,
    }));

    const header = chalk.hex(N8N_ORANGE).bold("\n  * Plan Created\n");
    const divider = chalk.gray("  " + "-".repeat(50));
    const taskLines = todos.map((t) => {
      const statusIcon = chalk.yellow("o");
      return `  ${statusIcon} ${chalk.white(t.task)}`;
    }).join("\n");
    const summary = chalk.dim(`\n  ${todos.length} steps - Ready to execute\n`);

    console.log(header + divider + "\n" + taskLines + "\n" + divider + summary);

    return `Plan created with ${todos.length} steps`;
  },
  {
    name: "write_todos",
    description:
      "Create a step-by-step plan before starting complex work. ALWAYS call this first for multi-step tasks.",
    schema: z.object({
      tasks: z.array(z.string()).describe("Ordered list of steps to execute"),
    }),
  },
);

export const readTodos = tool(
  async () => {
    if (todos.length === 0) {
      console.log(chalk.dim("\n  (no active plan)\n"));
      return "No active plan.";
    }

    const header = chalk.hex(N8N_ORANGE).bold("\n  * Current Plan\n");
    const divider = chalk.gray("  " + "-".repeat(50));
    const taskLines = todos.map((t) => {
      const statusIcon = t.status === "done"
        ? chalk.green("v")
        : t.status === "in_progress"
          ? chalk.yellow("*")
          : chalk.yellow("o");
      const taskText = t.status === "done"
        ? chalk.strikethrough.dim(t.task)
        : t.status === "in_progress"
          ? chalk.white.bold(t.task)
          : chalk.white(t.task);
      return `  ${statusIcon} ${taskText}`;
    }).join("\n");

    const pending = todos.filter(t => t.status === "pending").length;
    const inProgress = todos.filter(t => t.status === "in_progress").length;
    const done = todos.filter(t => t.status === "done").length;
    const summary = chalk.dim(`\n  ${done} done - ${inProgress} in progress - ${pending} pending\n`);

    console.log(header + divider + "\n" + taskLines + "\n" + divider + summary);

    return `Plan: ${done}/${todos.length} complete`;
  },
  {
    name: "read_todos",
    description: "Read the current plan / todo list",
    schema: z.object({}),
  },
);

export const updateTodo = tool(
  async ({ idx, status }) => {
    const todo = todos.find((t) => t.idx === idx);
    if (!todo) return `Step ${idx} not found (total: ${todos.length})`;

    todo.status = status;

    const statusIcon = status === "done"
      ? chalk.green("v")
      : status === "in_progress"
        ? chalk.yellow("*")
        : chalk.yellow("o");
    const statusLabel = status === "done" ? "complete" : status === "in_progress" ? "in progress" : "pending";

    console.log(chalk.dim(`\n  ${statusIcon} Step ${idx} ${statusLabel}: "${todo.task}"\n`));

    return `Step ${idx} -> ${status}: "${todo.task}"`;
  },
  {
    name: "update_todo",
    description: "Update the status of a plan step",
    schema: z.object({
      idx: z.number().int().describe("Step number (1-based)"),
      status: z.enum(["pending", "in_progress", "done"]),
    }),
  },
);

export function getTodos() {
  return todos;
}
