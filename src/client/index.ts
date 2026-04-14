import { N8nWorkflow } from "../types/index.js";
import { N8N_API_URL, N8N_API_KEY } from "../config/index.js";

export class N8nClient {
  constructor(
    private url = N8N_API_URL,
    private key = N8N_API_KEY,
  ) {
    this.url = url.replace(/\/$/, "");
  }

  private get headers() {
    return {
      "Content-Type": "application/json",
      ...(this.key && { "X-N8N-API-KEY": this.key }),
    };
  }

  async deployWorkflow(wf: N8nWorkflow): Promise<{ id: string; url: string }> {
    const res = await fetch(`${this.url}/api/v1/workflows`, {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify(wf),
    });
    if (!res.ok) throw new Error(`n8n ${res.status}: ${await res.text()}`);
    const d = (await res.json()) as { id: string };
    return { id: d.id, url: `${this.url}/workflow/${d.id}` };
  }

  async listWorkflows(): Promise<
    Array<{ id: string; name: string; active: boolean }>
  > {
    const res = await fetch(`${this.url}/api/v1/workflows`, {
      headers: this.headers,
    });
    if (!res.ok) throw new Error(`n8n ${res.status}`);
    const d = (await res.json()) as {
      data: Array<{ id: string; name: string; active: boolean }>;
    };
    return d.data || [];
  }

  async getWorkflow(id: string): Promise<N8nWorkflow> {
    const res = await fetch(`${this.url}/api/v1/workflows/${id}`, {
      headers: this.headers,
    });
    if (!res.ok) throw new Error(`n8n ${res.status}`);
    return res.json() as Promise<N8nWorkflow>;
  }

  async activateWorkflow(id: string): Promise<void> {
    await fetch(`${this.url}/api/v1/workflows/${id}/activate`, {
      method: "POST",
      headers: this.headers,
    });
  }
}

export const n8nClient = new N8nClient();
