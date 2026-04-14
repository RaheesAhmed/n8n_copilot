import fs from "fs";
import { ChatOpenAI } from "@langchain/openai";
import { ChatAnthropic } from "@langchain/anthropic";
import { ChatOllama } from "@langchain/ollama";
import { ChatGroq } from "@langchain/groq";
import { ModelConfig, Provider } from "../types/index.js";
import { CONFIG_FILE, COPILOT_DIR, PROVIDER_DEFAULTS } from "./index.js";

export function createModel(cfg: ModelConfig) {
  const temp = cfg.temperature ?? 0;
  switch (cfg.provider) {
    case "openai":
      return new ChatOpenAI({
        model: cfg.model,
        temperature: temp,
        streaming: true,
        apiKey: process.env.OPENAI_API_KEY,
      });
    case "anthropic":
      return new ChatAnthropic({
        model: cfg.model,
        temperature: temp,
        streaming: true,
        apiKey: process.env.ANTHROPIC_API_KEY,
      });
    case "ollama":
      return new ChatOllama({
        baseUrl: cfg.baseUrl || process.env.OLLAMA_BASE_URL || "http://localhost:11434",
        model: cfg.model,
        temperature: temp,
      });
    case "groq":
      return new ChatGroq({
        model: cfg.model,
        temperature: temp,
        streaming: true,
        apiKey: process.env.GROQ_API_KEY,
      });
  }
}

export function loadModelConfig(): ModelConfig {
  if (fs.existsSync(CONFIG_FILE)) {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf-8")) as ModelConfig;
  }
  return {
    provider: "ollama",
    model: PROVIDER_DEFAULTS.ollama,
    temperature: 0,
  };
}

export function saveModelConfig(cfg: ModelConfig): void {
  fs.mkdirSync(COPILOT_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2));
}
