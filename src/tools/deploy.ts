import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { N8nWorkflow } from "../types/index.js";
import { n8nClient } from "../client/index.js";
import { N8N_API_KEY } from "../config/index.js";

export const deployWorkflow = tool(
  async ({ workflowJson, activate }) => {
    if (!N8N_API_KEY) {
      return [
        "N8N_API_KEY not set - cannot deploy via API.",
        "Set N8N_API_KEY in .env and restart, OR",
        "Copy the workflow JSON and import manually: n8n UI -> Settings -> Import Workflow",
      ].join("\n");
    }
    try {
      const wf =
        typeof workflowJson === "string"
          ? (JSON.parse(workflowJson) as unknown as N8nWorkflow)
          : (workflowJson as unknown as N8nWorkflow);
      const result = await n8nClient.deployWorkflow(wf);
      if (activate) await n8nClient.activateWorkflow(result.id);
      return JSON.stringify({
        success: true,
        id: result.id,
        url: result.url,
        status: activate ? "Active" : "Saved (not active)",
        message: `Deployed! Open: ${result.url}`,
      });
    } catch (e) {
      return JSON.stringify({ success: false, error: String(e) });
    }
  },
  {
    name: "deploy_workflow",
    description:
      "Deploy a workflow directly to your n8n instance via API. Only call when user explicitly requests deployment.",
    schema: z.object({
      workflowJson: z
        .union([z.string(), z.record(z.string(), z.unknown())])
        .describe("Workflow JSON to deploy"),
      activate: z
        .boolean()
        .optional()
        .default(false)
        .describe("Activate after deploying?"),
    }),
  },
);

export const listWorkflows = tool(
  async () => {
    if (!N8N_API_KEY)
      return "N8N_API_KEY not set - cannot connect to n8n instance.";
    try {
      const wfs = await n8nClient.listWorkflows();
      if (!wfs.length) return "No workflows found in your n8n instance.";
      return wfs
        .map((w) => `  ${w.active ? "active" : "inactive"} ${w.name}  (ID: ${w.id})`)
        .join("\n");
    } catch (e) {
      return `Error connecting to n8n: ${e}`;
    }
  },
  {
    name: "list_workflows",
    description: "List all workflows in the connected n8n instance",
    schema: z.object({}),
  },
);
