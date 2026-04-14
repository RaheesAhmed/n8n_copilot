import fs from "fs";
import { MemoryIndex, FeedbackEntry } from "../types/index.js";
import { MEMORY_DIR, TOPICS_DIR } from "../config/index.js";

export class N8nMemory {
  constructor() {
    fs.mkdirSync(TOPICS_DIR, { recursive: true });
    if (!this.indexPath_exists()) this.writeIndex(this.emptyIndex());
    if (!fs.existsSync(this.feedbackPath())) {
      fs.writeFileSync(
        this.feedbackPath(),
        JSON.stringify([] as FeedbackEntry[], null, 2),
      );
    }
  }

  private indexPath = () => path.join(MEMORY_DIR, "index.json");
  private feedbackPath = () => path.join(MEMORY_DIR, "feedback.json");
  private topicPath = (t: string) =>
    path.join(TOPICS_DIR, `${t.replace(/\W+/g, "_")}.json`);
  private indexPath_exists = () => fs.existsSync(this.indexPath());
  private emptyIndex = (): MemoryIndex => ({
    topics: [],
    projectContext: "",
    feedbackSummary: [],
    lastUpdated: new Date().toISOString(),
  });

  getIndex(): MemoryIndex {
    return JSON.parse(
      fs.readFileSync(this.indexPath(), "utf-8"),
    ) as MemoryIndex;
  }

  private writeIndex(idx: MemoryIndex): void {
    fs.writeFileSync(this.indexPath(), JSON.stringify(idx, null, 2));
  }

  saveTopic(topic: string, content: string): void {
    const topicFile = { topic, content, updated: new Date().toISOString() };
    fs.writeFileSync(this.topicPath(topic), JSON.stringify(topicFile, null, 2));
    const idx = this.getIndex();
    if (!idx.topics.includes(topic)) idx.topics.push(topic);
    idx.lastUpdated = new Date().toISOString();
    this.writeIndex(idx);
  }

  getTopic(topic: string): string | null {
    const p = this.topicPath(topic);
    if (!fs.existsSync(p)) return null;
    return (JSON.parse(fs.readFileSync(p, "utf-8")) as { content: string })
      .content;
  }

  searchTopics(query: string): string[] {
    return this.getIndex().topics.filter((t) =>
      t.toLowerCase().includes(query.toLowerCase()),
    );
  }

  setProjectContext(ctx: string): void {
    const idx = this.getIndex();
    idx.projectContext = ctx;
    idx.lastUpdated = new Date().toISOString();
    this.writeIndex(idx);
  }

  saveFeedback(snippet: string, liked: boolean, note?: string): void {
    const entries: FeedbackEntry[] = JSON.parse(
      fs.readFileSync(this.feedbackPath(), "utf-8"),
    );
    entries.push({
      snippet: snippet.slice(0, 120),
      liked,
      note,
      timestamp: new Date().toISOString(),
    });
    fs.writeFileSync(this.feedbackPath(), JSON.stringify(entries, null, 2));

    const idx = this.getIndex();
    const hint = `${liked ? "ok" : "X"} ${snippet.slice(0, 80)}`;
    if (!idx.feedbackSummary.includes(hint)) {
      idx.feedbackSummary.push(hint);
      if (idx.feedbackSummary.length > 20)
        idx.feedbackSummary = idx.feedbackSummary.slice(-20);
      this.writeIndex(idx);
    }
  }

  getFeedbackContext(): string {
    const idx = this.getIndex();
    if (idx.feedbackSummary.length === 0) return "";
    return `\nUser feedback patterns (hints only - verify before acting):\n${idx.feedbackSummary.join("\n")}`;
  }
}

import path from "path";
export const memory = new N8nMemory();
