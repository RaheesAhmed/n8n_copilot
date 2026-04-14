import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { memory } from "../memory/index.js";

export const saveMemory = tool(
  async ({ topic, content }) => {
    memory.saveTopic(topic, content);
    return `Saved to memory: "${topic}"`;
  },
  {
    name: "save_memory",
    description:
      "Persist important information to long-term memory (project context, workflow patterns, user preferences)",
    schema: z.object({
      topic: z
        .string()
        .describe("Short topic key, e.g. 'user_stack', 'slack_channels'"),
      content: z.string().describe("Full content to store under this topic"),
    }),
  },
);

export const readMemory = tool(
  async ({ topic }) => {
    const content = memory.getTopic(topic);
    if (content) return content;
    const matches = memory.searchTopics(topic);
    const idx = memory.getIndex();
    return matches.length > 0
      ? `Topic "${topic}" not found. Similar: ${matches.join(", ")}`
      : `No memory for "${topic}". Available topics: ${idx.topics.join(", ") || "none yet"}`;
  },
  {
    name: "read_memory",
    description: "Read stored long-term memory by topic name",
    schema: z.object({ topic: z.string().describe("Topic to retrieve") }),
  },
);

export const listMemory = tool(
  async () => {
    const idx = memory.getIndex();
    return [
      `Topics (${idx.topics.length}): ${idx.topics.join(", ") || "none"}`,
      `Project context: ${idx.projectContext || "(not set)"}`,
      `Feedback patterns: ${idx.feedbackSummary.length} stored`,
    ].join("\n");
  },
  {
    name: "list_memory",
    description: "List all topics in long-term memory and project context",
    schema: z.object({}),
  },
);

export const setProjectContext = tool(
  async ({ context }) => {
    memory.setProjectContext(context);
    return `Project context saved.`;
  },
  {
    name: "set_project_context",
    description:
      "Save the user's project context (stack, integrations, preferences) for better workflow generation",
    schema: z.object({
      context: z
        .string()
        .describe("Project description, user's stack, key preferences"),
    }),
  },
);
