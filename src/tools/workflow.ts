import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { N8nWorkflow } from "../types/index.js";
import { createModel, loadModelConfig } from "../config/model.js";
import { memory } from "../memory/index.js";
import { N8N_GENERATION_EXPERT } from "../prompt/static.js";

export const generateWorkflow = tool(
  async ({
    description,
    workflowName,
    trigger,
    integrations,
    addErrors,
    notifyVia,
  }) => {
    const cfg = loadModelConfig();
    const genModel = createModel(cfg);
    const feedbackCtx = memory.getFeedbackContext();
    const projectCtx = memory.getIndex().projectContext;

    const prompt = [
      `Generate an n8n workflow for: "${description}"`,
      `Workflow name: "${workflowName || description.slice(0, 50)}"`,
      `Trigger: ${trigger || "manual"}`,
      integrations?.length ? `Integrations: ${integrations.join(", ")}` : "",
      addErrors !== false
        ? `Error handling: YES - add continueOnFail, IF error checks, ${notifyVia || "no"} notifications`
        : "Error handling: minimal",
      projectCtx ? `Project context: ${projectCtx}` : "",
      feedbackCtx,
    ]
      .filter(Boolean)
      .join("\n");

    const resp = await genModel.invoke([
      { role: "system", content: N8N_GENERATION_EXPERT },
      { role: "user", content: prompt },
    ]);

    let raw = typeof resp.content === "string" ? resp.content : "";
    raw = raw
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();

    try {
      const wf = JSON.parse(raw) as N8nWorkflow;
      memory.saveTopic(
        `wf_${(workflowName || description).slice(0, 40).replace(/\W+/g, "_")}`,
        JSON.stringify(wf, null, 2),
      );
      return JSON.stringify({
        success: true,
        workflow: wf,
        nodeCount: wf.nodes?.length || 0,
        message: `Generated "${wf.name}" - ${wf.nodes?.length} nodes`,
      });
    } catch {
      return JSON.stringify({
        success: false,
        error: "Generated invalid JSON. Check model output or retry.",
        preview: raw.slice(0, 400),
      });
    }
  },
  {
    name: "generate_workflow",
    description:
      "Generate an optimized n8n workflow JSON for the described automation. Always validate after generating.",
    schema: z.object({
      description: z
        .string()
        .describe("Plain-English description of what the workflow should do"),
      workflowName: z.string().optional().describe("Name for the workflow"),
      trigger: z
        .enum(["manual", "webhook", "schedule", "email", "form", "chat"])
        .optional(),
      integrations: z
        .array(z.string())
        .optional()
        .describe("Services involved: ['Slack', 'Postgres', 'Gmail']"),
      addErrors: z
        .boolean()
        .optional()
        .default(true)
        .describe("Add production error handling"),
      notifyVia: z
        .enum(["slack", "email", "none"])
        .optional()
        .default("slack")
        .describe("Error notification method"),
    }),
  },
);

export const validateWorkflow = tool(
  async ({ workflowJson }) => {
    let wf: N8nWorkflow;
    try {
      wf =
        typeof workflowJson === "string"
          ? JSON.parse(workflowJson)
          : (workflowJson as unknown as N8nWorkflow);
    } catch {
      return JSON.stringify({
        valid: false,
        errors: ["Invalid JSON"],
        warnings: [],
      });
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!wf.name) errors.push("Missing 'name'");
    if (!wf.nodes?.length) errors.push("Missing or empty 'nodes' array");
    if (!wf.connections) errors.push("Missing 'connections' object");
    if (!wf.settings?.executionOrder)
      warnings.push("Missing settings.executionOrder - should be 'v1'");

    const nodeNames = new Set<string>();

    for (const [i, node] of (wf.nodes || []).entries()) {
      const label = `Node[${i}] "${node.name}"`;

      if (!node.id) errors.push(`${label}: missing 'id'`);
      if (!node.name) errors.push(`Node[${i}]: missing 'name'`);
      if (!node.type) errors.push(`${label}: missing 'type'`);
      if (!node.typeVersion) warnings.push(`${label}: missing typeVersion`);
      if (!node.position) warnings.push(`${label}: missing position`);

      if (nodeNames.has(node.name))
        errors.push(`Duplicate node name: "${node.name}"`);
      nodeNames.add(node.name);

      const isExternal =
        node.type.includes("httpRequest") ||
        node.type.includes("slack") ||
        node.type.includes("gmail") ||
        node.type.includes("postgres") ||
        node.type.includes("mysql") ||
        node.type.includes("mongoDb") ||
        node.type.includes("redis") ||
        node.type.includes("openAi") ||
        node.type.includes("stripe");

      if (isExternal && !node.continueOnFail) {
        warnings.push(`${label}: external call without continueOnFail`);
      }
    }

    for (const [fromNode, conns] of Object.entries(wf.connections || {})) {
      if (!nodeNames.has(fromNode))
        errors.push(`Connection from non-existent node: "${fromNode}"`);
      for (const outputArr of conns.main || []) {
        for (const conn of outputArr || []) {
          if (!nodeNames.has(conn.node))
            errors.push(`Connection to non-existent node: "${conn.node}"`);
        }
      }
    }

    const valid = errors.length === 0;
    return JSON.stringify({
      valid,
      errors,
      warnings,
      summary: `${valid ? "OK" : "FAIL"} ${errors.length} errors - ${warnings.length} warnings - ${wf.nodes?.length || 0} nodes`,
    });
  },
  {
    name: "validate_workflow",
    description:
      "Validate n8n workflow JSON - checks structure, node IDs, connections, and best practices. ALWAYS call after generate_workflow.",
    schema: z.object({
      workflowJson: z
        .union([z.string(), z.record(z.string(), z.unknown())])
        .describe("Workflow JSON to validate"),
    }),
  },
);

export const addErrorHandling = tool(
  async ({ workflowJson, notifyVia }) => {
    let wf: N8nWorkflow;
    try {
      wf =
        typeof workflowJson === "string"
          ? JSON.parse(workflowJson)
          : (workflowJson as unknown as N8nWorkflow);
    } catch {
      return JSON.stringify({ success: false, error: "Invalid JSON" });
    }

    let patched = 0;
    const maxX = Math.max(...wf.nodes.map((n) => n.position[0]), 250);
    const midY = Math.round(
      wf.nodes.reduce((s, n) => s + n.position[1], 0) / wf.nodes.length,
    );

    for (const node of wf.nodes) {
      const isExternal =
        node.type.includes("httpRequest") ||
        node.type.includes("slack") ||
        node.type.includes("gmail") ||
        node.type.includes("postgres") ||
        node.type.includes("mysql") ||
        node.type.includes("mongoDb") ||
        node.type.includes("redis") ||
        node.type.includes("openAi") ||
        node.type.includes("stripe");

      if (isExternal && !node.continueOnFail) {
        node.continueOnFail = true;
        patched++;
      }
    }

    const notifyId = uuidv4();
    const notifyName =
      notifyVia === "slack" ? "Notify Error -> Slack" : "Notify Error -> Email";

    if (notifyVia === "slack") {
      wf.nodes.push({
        id: notifyId,
        name: notifyName,
        type: "n8n-nodes-base.slack",
        typeVersion: 2,
        position: [maxX + 300, midY + 150],
        parameters: {
          operation: "message",
          channel: "={{ $env.SLACK_ERROR_CHANNEL || '#alerts' }}",
          text: "={{ '*n8n Error* in `' + $workflow.name + '`\\n```' + JSON.stringify($json.error || $json) + '```' }}",
        },
        notes:
          "Auto-added error handler - configure SLACK_ERROR_CHANNEL env var",
      });
    } else if (notifyVia === "email") {
      wf.nodes.push({
        id: notifyId,
        name: notifyName,
        type: "n8n-nodes-base.emailSend",
        typeVersion: 2,
        position: [maxX + 300, midY + 150],
        parameters: {
          toEmail: "={{ $env.ERROR_EMAIL }}",
          subject: "={{ 'n8n Workflow Error: ' + $workflow.name }}",
          text: "={{ 'Error details:\\n' + JSON.stringify($json, null, 2) }}",
        },
        notes: "Auto-added error handler - configure ERROR_EMAIL env var",
      });
    }

    const errTriggerId = uuidv4();
    const errTriggerName = "Global Error Trigger";
    wf.nodes.unshift({
      id: errTriggerId,
      name: errTriggerName,
      type: "n8n-nodes-base.errorTrigger",
      typeVersion: 1,
      position: [250, midY + 150],
      parameters: {},
      notes: "Catches errors from this workflow - connect to notification node",
      disabled: true,
    });

    if (notifyVia !== "none") {
      wf.connections[errTriggerName] = {
        main: [[{ node: notifyName, type: "main", index: 0 }]],
      };
    }

    return JSON.stringify({
      success: true,
      workflow: wf,
      modifications: `Added continueOnFail to ${patched} nodes - Added Error Trigger - Added ${notifyName}`,
    });
  },
  {
    name: "add_error_handling",
    description:
      "Enhance an n8n workflow with production-grade error handling: continueOnFail, Error Trigger, and notification nodes",
    schema: z.object({
      workflowJson: z
        .union([z.string(), z.record(z.string(), z.unknown())])
        .describe("Workflow JSON to enhance"),
      notifyVia: z.enum(["slack", "email", "none"]).default("slack"),
    }),
  },
);
