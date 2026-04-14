import chalk from "chalk";
import readline from "readline";
import fs from "fs";
import { ModelConfig, Provider } from "../types/index.js";
import { loadModelConfig, saveModelConfig } from "../config/model.js";
import { PROVIDER_DEFAULTS, CONFIG_FILE, N8N_ORANGE } from "../config/index.js";

export async function setupConfig(rl: readline.Interface): Promise<ModelConfig> {
  if (fs.existsSync(CONFIG_FILE)) {
    const cfg = JSON.parse(
      fs.readFileSync(CONFIG_FILE, "utf-8"),
    ) as ModelConfig;
    console.log(chalk.dim(`  Using: ${cfg.provider} / ${cfg.model}\n`));
    return cfg;
  }

  console.log(chalk.hex(N8N_ORANGE).bold("\n  First-time setup\n"));

  const providerMap: Record<string, Provider> = {
    "1": "ollama",
    "2": "openai",
    "3": "anthropic",
    "4": "groq",
  };

  const ask = (q: string): Promise<string> =>
    new Promise((res) => rl.question(q, res));

  console.log(chalk.dim("  Select model provider:"));
  console.log(chalk.dim("  1 - Ollama  (local, free - needs ollama running)"));
  console.log(chalk.dim("  2 - OpenAI  (GPT-4o, o3 - needs OPENAI_API_KEY)"));
  console.log(chalk.dim("  3 - Anthropic (Claude - needs ANTHROPIC_API_KEY)"));
  console.log(
    chalk.dim("  4 - Groq    (fast open inference - needs GROQ_API_KEY)"),
  );
  const provChoice = await ask(chalk.hex(N8N_ORANGE)("  -> "));

  const provider: Provider = providerMap[provChoice.trim()] || "ollama";
  const defModel = PROVIDER_DEFAULTS[provider];
  const model =
    (await ask(chalk.dim(`  Model [${defModel}]: `))).trim() || defModel;

  let baseUrl: string | undefined;
  if (provider === "ollama") {
    baseUrl = (
      await ask(chalk.dim("  Ollama URL [http://localhost:11434]: "))
    ).trim() || "http://localhost:11434";
  }

  const cfg: ModelConfig = { provider, model, baseUrl, temperature: 0 };
  saveModelConfig(cfg);
  console.log(chalk.dim(`  Saved. Using ${provider} / ${model}\n`));
  return cfg;
}
