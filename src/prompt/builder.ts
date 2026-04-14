import { STATIC_SYSTEM } from "./static.js";
import { memory } from "../memory/index.js";

export function buildSystemPrompt(): string {
  const idx = memory.getIndex();
  const fbCtx = memory.getFeedbackContext();
  return (
    STATIC_SYSTEM +
    `
## Live Session Context
Memory topics: ${idx.topics.length > 0 ? idx.topics.join(", ") : "(none - call list_memory if needed)"}
Project context: ${idx.projectContext || "(not set)"}
${fbCtx}
Time: ${new Date().toLocaleString()}
`
  );
}
