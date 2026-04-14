import path from "path";
import { themes } from "streammark";

export const N8N_ORANGE = "#FF6D00";

export const N8N_THEME = {
  ...themes.dark,
  h1: { color: N8N_ORANGE, bold: true },
  h2: { color: N8N_ORANGE, bold: true },
  h3: { color: "#FFA83D", bold: true },
  strong: { color: "#FFD700", bold: true },
  em: { color: "#87CEEB", italic: true },
  code: { color: "#00FF00", bg: "#1a1a1a" },
  codeBlock: { color: "#00FF00", bg: "#1a1a1a" },
  link: { color: "#FF6D00", underline: true },
  blockquote: { color: "#888888", italic: true },
  hr: { color: N8N_ORANGE },
  table: {
    border: { color: N8N_ORANGE },
    header: { color: "#FFD700", bold: true, bg: "#2a2a2a" },
  },
  list: { color: "#87CEEB", bullet: "»" },
};

export const N8N_API_URL = process.env.N8N_API_URL || "http://localhost:5678";
export const N8N_API_KEY = process.env.N8N_API_KEY || "";

export const COPILOT_DIR = path.join(process.cwd(), ".n8ncopilot");
export const MEMORY_DIR = path.join(COPILOT_DIR, "memory");
export const CONFIG_FILE = path.join(COPILOT_DIR, "config.json");
export const TOPICS_DIR = path.join(MEMORY_DIR, "topics");

export const PROVIDER_DEFAULTS: Record<string, string> = {
  ollama: "qwen2.5:14b",
  openai: "gpt-4o",
  anthropic: "claude-sonnet-4-5-20251022",
  groq: "llama-3.3-70b-versatile",
};
