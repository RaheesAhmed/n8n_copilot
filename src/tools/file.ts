import { tool } from "@langchain/core/tools";
import { z } from "zod";
import fs from "fs";
import path from "path";

export const readFile = tool(
  async ({ filePath, encoding = "utf-8" }) => {
    try {
      if (!fs.existsSync(filePath)) {
        return JSON.stringify({ success: false, error: `File not found: ${filePath}` });
      }
      const content = fs.readFileSync(filePath, encoding as BufferEncoding);
      return JSON.stringify({
        success: true,
        filePath,
        size: content.length,
        content: content.slice(0, 10000),
        truncated: content.length > 10000,
      });
    } catch (e) {
      return JSON.stringify({ success: false, error: String(e) });
    }
  },
  {
    name: "read_file",
    description: "Read file contents from the filesystem. Returns content as string.",
    schema: z.object({
      filePath: z.string().describe("Absolute or relative path to the file"),
      encoding: z.string().optional().default("utf-8").describe("File encoding"),
    }),
  },
);

export const writeFile = tool(
  async ({ filePath, content, encoding = "utf-8" }) => {
    try {
      const resolvedPath = path.resolve(filePath);
      const dir = path.dirname(resolvedPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(resolvedPath, content, encoding as BufferEncoding);
      return JSON.stringify({
        success: true,
        filePath: resolvedPath,
        absolutePath: resolvedPath,
        bytesWritten: content.length,
        message: `FILE SAVED: ${resolvedPath}`,
      });
    } catch (e) {
      return JSON.stringify({ success: false, error: String(e) });
    }
  },
  {
    name: "write_file",
    description: "Write content to a file. Creates directories if needed.",
    schema: z.object({
      filePath: z.string().describe("Absolute or relative path to the file"),
      content: z.string().describe("Content to write"),
      encoding: z.string().optional().default("utf-8").describe("File encoding"),
    }),
  },
);
